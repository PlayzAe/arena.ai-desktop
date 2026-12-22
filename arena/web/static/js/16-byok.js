  /* ---------------------------------------------------------------------- */
  /* Your own AI providers (v1.7.0)                                          */
  /* API keys and endpoints the user adds. Their models join the Direct      */
  /* picker; their chats never go to Arena and work while signed out.        */
  /* ---------------------------------------------------------------------- */
  const BYOK_PREFIX = 'byok:';
  const BYOK_TOOL_LABELS = {
    verified: 'Can edit files (checked)', yes: 'Can edit files', likely: 'Tools: likely',
    unknown: 'Tools: unknown', no: 'Chat only', failed: 'Chat only (no tools)'
  };

  function isByokId(id) { return String(id ?? '').startsWith(BYOK_PREFIX); }
  // Own-key mode and Arena mode never mix: each shows and sends only its own models and chats.
  function ownMode() { return !state.demo && state.byok?.onboarding === 'own'; }
  function formatContext(tokens) {
    const n = Number(tokens);
    if (!n) return '';
    return n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1000)}K`;
  }

  async function setUseMode(choice) {
    await API.request('/api/onboarding', { method: 'POST', body: { choice } });
    await loadByok();
    updateAccountUI();
    await Promise.allSettled([loadModels(state.modality, { quiet: true }), loadChats({ silent: true })]);
    renderUsageBar();
    updateComposerState();
  }

  async function loadByok({ quiet = true } = {}) {
    if (state.demo) return null;
    try {
      state.byok = await API.request('/api/providers');
    } catch (error) {
      if (!quiet) toast(errorMessage(error), 'error', 'AI providers');
      state.byok = state.byok || { presets: [], providers: [], models: [], onboarding: 'arena' };
    }
    return state.byok;
  }

  function byokPickerModels(mode = state.mode, modality = state.modality) {
    // Your models answer in Text, Code and Web Search, in every mode that lets you pick.
    if (!ownMode() || !(mode === 'direct' || twoModels(mode)) || !['text', 'code', 'search'].includes(modality)) return [];
    return (state.byok?.models || []).map((m) => normalizeModel({
      id: m.uid,
      name: m.name,
      org: m.org || '',
      capabilities: [m.provider_name || 'Your API key', BYOK_TOOL_LABELS[m.tools] || BYOK_TOOL_LABELS.unknown,
        ...(m.context ? [`${formatContext(m.context)} context`] : []), ...(m.vision ? ['Vision'] : [])],
      byok: true
    })).filter(Boolean);
  }

  /* First start: Arena account or your own key ---------------------------- */
  async function maybeShowOnboarding() {
    if (state.demo || navigator.webdriver) return;
    const data = state.byok || await loadByok();
    if (!data || data.onboarding) return;
    const choose = async (choice) => {
      try {
        await API.request('/api/onboarding', { method: 'POST', body: { choice } });
        state.byok.onboarding = choice;
      } catch (error) { toast(errorMessage(error), 'error'); }
    };
    const card = (icon, title, text, onPick) => {
      const button = el('button', { class: 'onboard-choice', type: 'button' },
        el('span', { class: 'onboard-icon' }, iconEl(icon)),
        el('span', { class: 'onboard-copy' }, el('strong', { text: title }), el('span', { text })));
      button.addEventListener('click', onPick);
      return button;
    };
    let mounted = null;
    const content = el('div', { class: 'onboard-choices' },
      card('login', 'Continue with Arena.ai', 'Sign in to your arena.ai account: Battle, Side by Side, Direct, Agent and Code, with Arena\'s daily balance.', async () => {
        await choose('arena');
        mounted?.close();
        if (!state.authenticated) void startLogin();
      }),
      card('plug', 'Use my own API key', 'Connect OpenAI, Gemini, OpenRouter, Grok, Qwen, Claude, a local Ollama or any OpenAI-compatible endpoint. No Arena account needed.', async () => {
        mounted?.close();
        try { await setUseMode('own'); } catch (error) { toast(errorMessage(error), 'error'); }
        openSettings('providers');
      }));
    mounted = mountModal({
      title: 'How do you want to use Arena Desktop?',
      subtitle: 'You can use both. Change this any time in Settings → AI providers.',
      content,
      actions: [{ label: 'Decide later', variant: 'quiet' }]
    });
  }

  /* Settings → AI providers ---------------------------------------------- */
  function renderProvidersPanel(refreshPanel) {
    const wrap = el('div', { class: 'byok-panel' });
    const data = state.byok;
    if (!data) {
      wrap.appendChild(el('p', { class: 'a-settings__lede', text: 'Loading…' }));
      loadByok({ quiet: false }).then(() => { if (state.settingsTab === 'providers') refreshPanel(); });
      return wrap;
    }
    // Which account answers. The two never mix.
    const own = data.onboarding === 'own';
    const use = el('div', { class: 'a-group', role: 'radiogroup', 'aria-label': 'Answers come from' });
    [['arena', 'arena.ai account', 'Battle, Side by Side, Direct, Agent and Code on arena.ai. Your own keys are off.'],
      ['own', 'My own API keys & Local Models (Ollama)', 'Battle, Side by Side, Direct and Merge with your keys or offline local models on this PC. Nothing goes to arena.ai.']].forEach(([choice, title, desc]) => {
      const radio = el('input', { class: 'a-radio', type: 'radio', name: 'use-mode', value: choice, checked: (choice === 'own') === own });
      radio.addEventListener('change', async () => {
        try { await setUseMode(choice); refreshPanel(); toast(choice === 'own' ? 'Using your own API keys. arena.ai is off.' : 'Using arena.ai. Your own keys are off.', 'success'); }
        catch (error) { toast(errorMessage(error), 'error'); }
      });
      use.appendChild(el('label', { class: 'a-radio-row' }, radio, el('span', { class: 'a-setting__text' }, el('b', { text: title }), el('small', { text: desc }))));
    });
    wrap.append(el('p', { class: 'a-group__label', text: 'Answers come from' }), use);

    // Local Offline Models — Direct Hugging Face (.gguf) without Ollama + optional Ollama detection
    if (!state.demo) {
      const localCard = el('div', { class: 'a-group local-models-card' },
        el('div', { class: 'a-setting' },
          el('span', { class: 'a-setting__text' },
            el('b', { text: 'Scanning this PC for offline AI models…' }),
            el('small', { text: 'Checking downloaded Hugging Face .gguf files and Ollama.' }))));
      wrap.append(el('p', { class: 'a-group__label', text: 'Offline AI on this PC (No Ollama · No Internet Needed)' }), localCard);

      const pollLocalJob = (statusEl, barFill, barWrap) => {
        const tick = async () => {
          if (!localCard.isConnected) return;
          try {
            const job = await API.getLocalModelJob();
            if (!job) return;
            if (job.active) {
              barWrap.hidden = false;
              const mbDone = job.done_bytes ? `${(job.done_bytes / 1048576).toFixed(0)} MB` : '';
              const mbTot = job.total_bytes ? ` / ${(job.total_bytes / 1048576).toFixed(0)} MB` : '';
              statusEl.textContent = `${job.label || 'Setting up…'}${mbDone ? ` (${mbDone}${mbTot} · ${job.pct}%)` : ''}`;
              barFill.style.width = `${Math.max(4, job.pct || 0)}%`;
              window.setTimeout(tick, 600);
            } else if (job.phase === 'done') {
              barWrap.hidden = true;
              statusEl.textContent = job.label || 'Offline model is ready!';
              await loadByok({ quiet: true });
              updateAccountUI();
              await loadModels(state.modality, { quiet: true, force: true });
              toast(job.label || 'Offline model is ready to chat!', 'success', 'Offline AI');
              refreshPanel();
            } else if (job.phase === 'error') {
              barWrap.hidden = true;
              statusEl.textContent = `Setup issue: ${job.error || 'Unknown error'}`;
              toast(job.error || 'Offline model setup failed.', 'error', 'Offline AI');
            }
          } catch { /* ignore transient poll error */ }
        };
        window.setTimeout(tick, 400);
      };

      void API.getLocalModels?.().then((info) => {
        if (!localCard.isConnected || !info) return;
        clear(localCard);

        const jobStatus = el('p', { class: 'modal-note', style: { margin: '6px 0 0' }, text: '' });
        const barFill = el('span', { class: 'update-bar-fill' });
        const barWrap = el('div', { class: 'update-bar', hidden: true, style: { marginTop: '6px' } }, barFill);

        // Header: Pick any .gguf file already downloaded from Hugging Face
        const pickBtn = el('button', { class: 'a-btn a-btn--primary a-btn--sm', type: 'button' },
          el('span', { text: 'Choose .gguf file on PC' }));
        pickBtn.addEventListener('click', async () => {
          pickBtn.disabled = true;
          try {
            const picked = await API.pickGgufFile();
            if (picked?.ok && picked.path) {
              const res = await API.runGgufModel(picked.path, true);
              if (!res?.ok) throw new Error(res?.error || 'Could not load model.');
              pollLocalJob(jobStatus, barFill, barWrap);
            }
          } catch (err) {
            toast(errorMessage(err), 'error', 'Offline AI');
          } finally {
            pickBtn.disabled = false;
          }
        });

        const activeNote = info.llama_running && info.llama_active_model
          ? `Running offline now: ${info.llama_active_model} (no internet or Ollama required).`
          : 'Works for any student (Arts, Law, Business, CS). Pick any .gguf model from Hugging Face or download one matched to your PC below — Arena Desktop sets everything up automatically.';
        localCard.appendChild(el('div', { class: 'a-setting' },
          el('span', { class: 'a-setting__text' },
            el('b', { text: info.llama_running ? `Offline AI active · ${info.llama_active_model || 'GGUF'}` : 'Run Hugging Face models directly (no Ollama needed)' }),
            el('small', { text: activeNote }),
            jobStatus,
            barWrap),
          el('div', { class: 'a-row' }, pickBtn)));

        // Detected PC Hardware specs banner (CPU + RAM + Laptop/Desktop GPU & Shared Memory)
        if (info.hardware) {
          const hw = info.hardware;
          const memPill = hw.has_discrete_gpu
            ? `${hw.ram_total_gb} GB RAM · ${hw.best_vram_gb} GB VRAM`
            : hw.has_shared_gpu
              ? `${hw.ram_total_gb} GB RAM · ~${hw.shared_vram_gb} GB Shared GPU`
              : `${hw.ram_total_gb} GB RAM · CPU`;
          localCard.appendChild(el('div', { class: 'a-setting hw-spec-row' },
            el('span', { class: 'a-setting__text' },
              el('b', { text: `Detected PC: ${hw.tier_label || 'Scanned'}` }),
              el('small', { text: hw.summary || `${hw.cpu_name} · ${hw.ram_total_gb} GB RAM` })),
            el('span', { class: 'byok-state is-ok', text: memPill })));
        }

        // Live Hugging Face GGUF Model Search (auto-scored against THIS PC's hardware)
        const hfSearchIn = el('input', {
          class: 'a-input', type: 'search',
          placeholder: 'Search Hugging Face GGUF models (e.g. phi-3.5, qwen coder, llama uncensored)…',
          'aria-label': 'Search Hugging Face GGUF models'
        });
        const hfSearchBtn = el('button', { class: 'a-btn a-btn--sm a-btn--primary', type: 'button' }, el('span', { text: 'Search' }));
        const hfResultsBox = el('div', { class: 'hf-search-results' });
        const runHfSearch = async () => {
          const q = hfSearchIn.value.trim();
          if (!q) { clear(hfResultsBox); return; }
          hfSearchBtn.disabled = true;
          hfResultsBox.replaceChildren(el('p', { class: 'modal-note', text: `Searching Hugging Face for "${q}" and checking hardware fit…` }));
          try {
            const res = await API.searchLocalModels(q, 8);
            const items = Array.isArray(res?.results) ? res.results : [];
            clear(hfResultsBox);
            if (!items.length) {
              hfResultsBox.appendChild(el('p', { class: 'modal-note', text: 'No matching GGUF models found. Try another keyword.' }));
              return;
            }
            const FIT_MAP = { recommended: 'is-ok', compatible: '', tight: 'is-wait', too_heavy: 'is-err' };
            items.forEach((m) => {
              const traits = (m.traits || []).length ? ` · ${m.traits.join(' · ')}` : '';
              const sz = m.size_mb >= 1024 ? `${(m.size_mb / 1024).toFixed(1)} GB` : `${m.size_mb} MB`;
              const dlBtn = m.url
                ? el('button', {
                    class: `a-btn a-btn--sm${m.fit === 'too_heavy' ? '' : ' a-btn--primary'}`,
                    type: 'button',
                    onclick: async (ev) => {
                      const button = ev.currentTarget; // gone from the event after the first await
                      button.disabled = true;
                      try {
                        const r = await API.downloadLocalModel({ url: m.url, switch_to_own: true });
                        if (!r?.ok) throw new Error(r?.error || 'Download failed.');
                        pollLocalJob(jobStatus, barFill, barWrap);
                      } catch (err) {
                        toast(errorMessage(err), 'error', 'Offline AI');
                        button.disabled = false;
                      }
                    }
                  }, el('span', { text: `Download (~${sz})` }))
                : el('a', { class: 'a-btn a-btn--sm', href: m.page_url, target: '_blank', rel: 'noopener noreferrer' }, el('span', { text: 'View on HF' }));
              hfResultsBox.appendChild(el('div', { class: 'a-setting byok-model-row hf-result-row' },
                el('span', { class: 'a-setting__text' },
                  el('b', { text: `${m.name} (${m.params})${traits}` }),
                  el('small', { text: `${m.reason || ''}${m.speed ? ` · Est. ${m.speed}` : ''}${m.filename ? ` · ${m.filename}` : ''}` })),
                el('div', { class: 'a-row' },
                  el('span', { class: `byok-state ${FIT_MAP[m.fit] || ''}`, text: m.fit_label || m.fit || '' }),
                  dlBtn)));
            });
          } catch (err) {
            hfResultsBox.replaceChildren(el('p', { class: 'modal-note', text: errorMessage(err) }));
          } finally {
            hfSearchBtn.disabled = false;
          }
        };
        hfSearchBtn.addEventListener('click', () => { void runHfSearch(); });
        hfSearchIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void runHfSearch(); } });
        localCard.appendChild(el('div', { class: 'a-setting hf-search-wrap' },
          el('div', { class: 'hf-search-bar' }, hfSearchIn, hfSearchBtn),
          hfResultsBox));

        // Detected local .gguf files already on this computer (Downloads, models folder, LM Studio)
        const ggufs = Array.isArray(info.gguf_models) ? info.gguf_models : [];
        ggufs.forEach((g) => {
          const isActive = info.llama_running && info.llama_active_model === g.id;
          const runBtn = el('button', { class: `a-btn a-btn--sm${isActive ? '' : ' a-btn--primary'}`, type: 'button' },
            el('span', { text: isActive ? 'Running' : 'Load & Chat' }));
          runBtn.disabled = isActive;
          runBtn.addEventListener('click', async () => {
            runBtn.disabled = true;
            try {
              const res = await API.runGgufModel(g.path, true);
              if (!res?.ok) throw new Error(res?.error || 'Could not start model.');
              pollLocalJob(jobStatus, barFill, barWrap);
            } catch (err) {
              toast(errorMessage(err), 'error', 'Offline AI');
              runBtn.disabled = false;
            }
          });
          localCard.appendChild(el('div', { class: 'a-setting byok-model-row' },
            el('span', { class: 'a-setting__text' },
              el('b', { text: g.name }),
              el('small', { text: `Found on PC${g.size_gb ? ` · ${g.size_gb} GB` : ''} · ${g.path}` })),
            el('div', { class: 'a-row' }, runBtn)));
        });

        // Hardware-scored Hugging Face catalog (Recommended first)
        const FIT_CLS = { recommended: 'is-ok', compatible: '', tight: 'is-wait', too_heavy: 'is-err' };
        (info.catalog || []).forEach((item) => {
          const fit = item.fit || 'compatible';
          const btn = el('button', { class: `a-btn a-btn--sm${item.downloaded ? ' a-btn--primary' : ''}`, type: 'button' },
            el('span', { text: item.downloaded ? 'Run Offline' : `Download (${item.size_mb >= 1000 ? `${(item.size_mb / 1024).toFixed(1)} GB` : `${item.size_mb} MB`})` }));
          btn.addEventListener('click', async () => {
            btn.disabled = true;
            try {
              const res = await API.downloadLocalModel({ catalog_id: item.id, switch_to_own: true });
              if (!res?.ok) throw new Error(res?.error || 'Could not start download.');
              pollLocalJob(jobStatus, barFill, barWrap);
            } catch (err) {
              toast(errorMessage(err), 'error', 'Offline AI');
              btn.disabled = false;
            }
          });
          const fitBadge = el('span', {
            class: `byok-state ${FIT_CLS[fit] || ''}`,
            title: item.reason || '',
            text: item.fit_label || fit
          });
          localCard.appendChild(el('div', { class: `a-setting byok-model-row${fit === 'too_heavy' ? ' is-heavy-model' : ''}` },
            el('span', { class: 'a-setting__text' },
              el('b', { text: item.name }),
              el('small', { text: `${item.audience}${item.reason ? ` — ${item.reason}` : ''}` })),
            el('div', { class: 'a-row' }, fitBadge, btn)));
        });

        // Optional: also show existing Ollama models if already installed on this PC
        const ollamaModels = Array.isArray(info.models) ? info.models : [];
        if (info.ollama_installed && ollamaModels.length) {
          const names = ollamaModels.map((m) => m.name + (m.size_gb ? ` (${m.size_gb} GB)` : '')).join(', ');
          const oBtn = el('button', { class: 'a-btn a-btn--sm', type: 'button' },
            el('span', { text: info.ollama_running && info.ollama_configured ? 'Use Ollama Models' : 'Connect Ollama' }));
          oBtn.addEventListener('click', async () => {
            oBtn.disabled = true;
            oBtn.firstChild.textContent = 'Connecting…';
            try {
              const res = await API.activateLocalModels(true);
              if (!res?.ok) throw new Error(res?.error || 'Could not connect Ollama.');
              await loadByok({ quiet: true });
              updateAccountUI();
              await loadModels(state.modality, { quiet: true, force: true });
              toast(`Ollama connected (${(res.models || []).length} models).`, 'success', 'Local Models');
              refreshPanel();
            } catch (err) {
              toast(errorMessage(err), 'error', 'Ollama');
              oBtn.disabled = false;
              oBtn.firstChild.textContent = 'Connect Ollama';
            }
          });
          localCard.appendChild(el('div', { class: 'a-setting' },
            el('span', { class: 'a-setting__text' },
              el('b', { text: `Ollama also detected (${ollamaModels.length} models)` }),
              el('small', { text: names })),
            el('div', { class: 'a-row' }, oBtn)));
        }

        if (info.job?.active) pollLocalJob(jobStatus, barFill, barWrap);
      }).catch(() => {
        if (localCard.isConnected) localCard.hidden = true;
      });
    }

    const after = async (promise, ok) => {
      const result = await promise;
      if (result && result.providers) state.byok = result;
      if (result?.warning) toast(result.warning, 'warning', 'Saved, but the model list failed');
      else if (ok) toast(ok, 'success');
      refreshPanel();
      void loadModels(state.modality, { quiet: true });
      return result;
    };
    const small = (text, onClick, danger = false) => el('button', { class: `a-btn a-btn--sm${danger ? ' a-btn--danger' : ''}`, type: 'button', onclick: onClick }, el('span', { text }));
    const BYOK_AVAILABLE = { ok: ['Works', 'is-ok'], unavailable: ['Not available for this key', 'is-err'], limited: ['Rate-limited now', 'is-wait'], busy: ['Busy, try later', 'is-wait'] };
    (data.providers || []).forEach((p) => {
      const models = (p.models || []).filter((m) => m.kind === 'chat');
      const working = models.filter((m) => m.available === 'ok').length;
      const checked = models.some((m) => m.available && m.available !== 'unknown');
      const rows = [el('div', { class: 'a-setting' },
        el('span', { class: 'a-setting__text' },
          el('b', { text: p.name }),
          el('small', { class: 'mono', text: `${p.base_url}${p.key_hint ? ` · key ${p.key_hint}` : ''}` }),
          el('small', { text: checked ? `${working} of ${models.length} chat models work with this key` : `${models.length} chat models, not checked yet` })),
        el('div', { class: 'a-row' },
          small(checked ? 'Check again' : 'Check models', () => after(API.request(`/api/providers/${encodeURIComponent(p.id)}/check-models`, { method: 'POST', body: {} }),
            'Checked. Models your key cannot use are hidden from the picker.')),
          small('Refresh', () => after(API.request(`/api/providers/${encodeURIComponent(p.id)}/models`, { method: 'POST', body: {} }), 'Model list updated')),
          settingSwitch(`${p.name} on`, Boolean(p.enabled), () => after(API.request('/api/providers', { method: 'POST', body: { id: p.id, enabled: !p.enabled, refresh: false } }))),
          small('Remove', async () => {
            if (!window.confirm(`Remove ${p.name} and its saved key?`)) return;
            await after(API.request(`/api/providers/${encodeURIComponent(p.id)}/delete`, { method: 'POST', body: {} }), 'Provider removed');
          }, true)))];
      models.slice(0, 200).forEach((m) => {
        const avail = BYOK_AVAILABLE[m.available];
        const right = el('div', { class: 'a-row' },
          avail ? el('span', { class: `byok-state ${avail[1]}`, text: avail[0] }) : el('span', { class: 'byok-state', text: 'Not checked' }),
          el('span', { class: 'byok-state', text: BYOK_TOOL_LABELS[m.tools] || m.tools }));
        if (['likely', 'unknown'].includes(m.tools)) {
          right.appendChild(small('Check tools', async () => {
            const result = await API.request(`/api/providers/${encodeURIComponent(p.id)}/probe`, { method: 'POST', body: { model: m.id } });
            await after(Promise.resolve(result), result.tools ? `${m.name} can use tools and edit files.` : `${m.name} answered without calling the tool: chat only.`);
          }));
        }
        rows.push(el('div', { class: 'a-setting byok-model-row' },
          el('span', { class: 'a-setting__text' }, el('b', { class: 'mono', text: m.id }),
            el('small', { text: [m.context ? `${formatContext(m.context)} context` : '', m.vision ? 'Vision' : ''].filter(Boolean).join(' · ') || m.name })),
          right));
      });
      wrap.append(el('p', { class: 'a-group__label', text: p.enabled ? 'Provider' : 'Provider · off' }), el('div', { class: `a-group${p.enabled ? '' : ' is-off'}` }, ...rows));
    });

    // Add a provider
    const presets = data.presets || [];
    const presetSelect = el('select', { class: 'input', 'aria-label': 'Provider type' },
      ...presets.map((p) => el('option', { value: p.id, text: p.name })));
    const urlInput = el('input', { class: 'input mono', type: 'url', placeholder: 'https://…/v1', 'aria-label': 'Endpoint URL', spellcheck: 'false' });
    const keyInput = el('input', { class: 'input mono', type: 'password', placeholder: 'API key', 'aria-label': 'API key', autocomplete: 'off', spellcheck: 'false' });
    const modelsInput = el('input', { class: 'input mono', type: 'text', placeholder: 'Optional: model ids, comma-separated (for endpoints without a model list)', 'aria-label': 'Model ids', spellcheck: 'false' });
    const keyLink = el('a', { class: 'field-help', target: '_blank', rel: 'noopener' });
    const result = el('p', { class: 'modal-note', role: 'status' });
    const syncPreset = () => {
      const preset = presets.find((p) => p.id === presetSelect.value) || {};
      urlInput.value = preset.base_url || '';
      keyInput.placeholder = preset.key_optional ? 'API key (optional for local servers)' : 'API key';
      keyLink.textContent = preset.keys_url ? `Get a ${preset.name} key` : '';
      keyLink.href = preset.keys_url || '#';
      keyLink.hidden = !preset.keys_url;
      result.textContent = '';
    };
    presetSelect.addEventListener('change', syncPreset);
    syncPreset();
    const body = () => ({ preset: presetSelect.value, base_url: urlInput.value.trim(), api_key: keyInput.value.trim(), models: modelsInput.value });
    const field = (label, input) => el('label', { class: 'byok-field' }, el('span', { class: 'field-label', text: label }), input);
    const addBox = el('details', { class: 'a-group byok-add', open: !(data.providers || []).length },
      el('summary', { class: 'a-setting' }, el('span', { class: 'a-setting__text' }, el('b', { text: 'Add a provider' }),
        el('small', { text: 'OpenAI, Gemini, OpenRouter, Anthropic, DeepSeek, a local Ollama or LM Studio, or any OpenAI-compatible endpoint.' })),
        iconEl('plus')),
      el('div', { class: 'byok-add-body' }, field('Provider', presetSelect), field('Endpoint', urlInput), field('API key', keyInput), keyLink, field('Models', modelsInput)));
    wrap.appendChild(addBox);
    const addBody = addBox.querySelector('.byok-add-body');
    addBody.appendChild(el('div', { class: 'setting-actions' },
      settingsActionButton('Test', 'flask', async () => {
        result.textContent = 'Testing…';
        let r;
        try { r = await API.request('/api/providers/test', { method: 'POST', body: body() }); }
        catch (error) { r = { ok: false, error: errorMessage(error) }; }
        if (!r.ok) { result.textContent = `Failed: ${r.error}`; return; }
        if (r.base_url) urlInput.value = r.base_url;
        const names = (r.models || []).filter((m) => m.kind === 'chat').map((m) => m.name || m.id);
        const list = names.slice(0, 20).join(', ') + (names.length > 20 ? ` and ${names.length - 20} more` : '');
        result.textContent = r.list_error
          ? `Could not read the model list: ${r.list_error} Only the ids you typed will be added: ${list}.`
          : `Found ${r.chat_count} chat models (${r.tools_count} can likely edit files): ${list}. Press Save to add them.`;
      }),
      settingsActionButton('Save', 'check', async () => {
        const saved = await after(API.request('/api/providers', { method: 'POST', body: body() }), 'Provider added. Checking which models work with your key…');
        const added = (saved?.providers || []).slice(-1)[0];
        if (added?.id) void after(API.request(`/api/providers/${encodeURIComponent(added.id)}/check-models`, { method: 'POST', body: {} }), 'Model check finished: the models your key cannot use are hidden.').catch(() => null);
        keyInput.value = '';
      }, { variant: 'primary' })));
    addBody.appendChild(result);
    wrap.appendChild(el('p', { class: 'field-help', text: 'Keys are encrypted on this computer and never shown again. Usage and billing are tracked by your provider, not by Arena.' }));

    // Skills for own-key chats
    wrap.appendChild(el('h3', { class: 'modal-section-title', text: 'Skills' }));
    wrap.appendChild(el('p', { class: 'setting-desc', text: 'A skill is a SKILL.md with instructions. Start a message with /name to use it for that message; with Workspace Sync on, the model can also load skills by itself. Skills in the project\'s .arena/skills or .claude/skills folders are found too.' }));
    const skillsHost = el('div', { class: 'byok-models' }, el('p', { class: 'modal-note', text: 'Loading…' }));
    const fillSkills = (res) => {
      clear(skillsHost);
      const list = res?.skills || [];
      if (!list.length) skillsHost.appendChild(el('p', { class: 'field-help', text: 'No skills yet.' }));
      list.forEach((s) => {
        const row = el('div', { class: 'byok-model' },
          el('span', { class: 'byok-model-name mono', text: `/${s.name}`, title: s.path }),
          el('span', { class: 'byok-badge', text: s.global ? 'All projects' : 'This project' }),
          el('span', { class: 'field-help byok-model-name', text: s.description }));
        if (s.global) {
          row.appendChild(settingsActionButton('Remove', 'trash', async () => {
            fillSkills(await API.request(`/api/skills/${encodeURIComponent(s.name)}/delete`, { method: 'POST', body: {} }));
          }, { variant: 'danger' }));
        }
        skillsHost.appendChild(row);
      });
    };
    const skillInput = el('textarea', { class: 'input mono', rows: '5', spellcheck: 'false', 'aria-label': 'SKILL.md content',
      placeholder: '---\nname: release-notes\ndescription: Write release notes from a git log\n---\nInstructions for the model…' });
    const skillFile = el('input', { type: 'file', accept: '.md,text/markdown,text/plain', hidden: true });
    skillFile.addEventListener('change', async () => { if (skillFile.files[0]) skillInput.value = await skillFile.files[0].text(); });
    wrap.append(skillsHost, skillInput, skillFile, el('div', { class: 'setting-actions' },
      settingsActionButton('Open SKILL.md…', 'file', () => skillFile.click()),
      settingsActionButton('Save skill', 'check', async () => {
        fillSkills(await API.request('/api/skills', { method: 'POST', body: { content: skillInput.value } }));
        skillInput.value = '';
        toast('Skill saved. Type /its-name in a chat to use it.', 'success');
      }, { variant: 'primary' })));
    API.request('/api/skills').then(fillSkills).catch(() => fillSkills({ skills: [] }));

    // Local OpenAI-compatible endpoint (issue #17)
    wrap.appendChild(el('h3', { class: 'modal-section-title', text: 'Local OpenAI-compatible API' }));
    wrap.appendChild(el('p', { class: 'modal-note', text: 'Lets IDEs and tools that speak the OpenAI API (Continue, Cline, Open WebUI, scripts…) use your providers and, while signed in, Arena\'s Direct models through this app. Listens on this computer only. Send the header X-Session-Id to keep one Arena conversation per client chat.' }));
    const srvHost = el('div', {}, el('p', { class: 'modal-note', text: 'Loading…' }));
    wrap.appendChild(srvHost);
    const fillServer = (s) => {
      clear(srvHost);
      const toggle = el('input', { type: 'checkbox', class: 'switch-input', checked: Boolean(s.enabled), 'aria-label': 'Enable the local OpenAI-compatible API' });
      toggle.addEventListener('change', async () => {
        try { fillServer(await API.request('/api/openai-server', { method: 'POST', body: { enabled: toggle.checked } })); }
        catch (error) { toast(errorMessage(error), 'error'); toggle.checked = !toggle.checked; }
      });
      srvHost.appendChild(el('label', { class: 'setting-toggle-row' }, el('span', { text: s.running ? `Running at ${s.base_url}` : 'Off' }),
        el('span', { class: 'switch' }, toggle, el('span', { class: 'switch-track', 'aria-hidden': 'true' }))));
      if (s.error) srvHost.appendChild(el('p', { class: 'connector-error', text: s.error }));
      const masked = `${s.key.slice(0, 12)}…`;
      srvHost.appendChild(el('div', { class: 'setting-actions' },
        settingsActionButton('Copy base URL', 'copy', () => copyText(s.base_url)),
        settingsActionButton(`Copy key (${masked})`, 'copy', () => copyText(s.key)),
        settingsActionButton('New key', 'refresh', async () => {
          if (!window.confirm('Make a new key? Apps using the old key stop working.')) return;
          fillServer(await API.request('/api/openai-server', { method: 'POST', body: { rotate_key: true } }));
        })));
    };
    API.request('/api/openai-server').then(fillServer).catch((error) => { srvHost.textContent = errorMessage(error); });
    return wrap;
  }
