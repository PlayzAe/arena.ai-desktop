  /* ---------------------------------------------------------------------- */
  /* Pages: Settings and Connectors open in the main area, not as dialogs   */
  /* (the approved design). The sidebar stays; any chat or New chat closes  */
  /* the page.                                                              */
  /* ---------------------------------------------------------------------- */
  let _pageClose = null;
  function showPage(id, title, node, onClose = null) {
    const host = els.pageHost || (els.pageHost = document.getElementById('pageHost'));
    if (!host) return;
    if (_pageClose) { const prev = _pageClose; _pageClose = null; prev(); }
    host.replaceChildren(node);
    host.hidden = false;
    els.app?.setAttribute('data-page', id);
    _pageClose = onClose;
    if (els.topbarTitle) els.topbarTitle.textContent = title;
    document.querySelectorAll('.sidebar-nav [data-action]').forEach((n) => {
      const on = (id === 'settings' && n.dataset.action === 'settings') || (id === 'connectors' && n.dataset.action === 'connectors-page');
      if (on) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current');
    });
    hydrateIcons(host);
  }

  function closePage() {
    const host = els.pageHost || document.getElementById('pageHost');
    if (!host || host.hidden) return;
    host.hidden = true;
    host.replaceChildren();
    els.app?.removeAttribute('data-page');
    document.querySelectorAll('.sidebar-nav [aria-current]').forEach((n) => n.removeAttribute('aria-current'));
    if (_pageClose) { const fn = _pageClose; _pageClose = null; fn(); }
    updateTopbarTitle();
  }

  /* Plugins page: unified Claude-style Plugins catalog with All | Connectors | Skills tabs. */
  const _connPage = { query: '', category: 'All', kind: 'all', tab: 'all' };
  let _skillsList = [];
  let _skillsLoaded = false;

  async function loadSkillsList({ silent = true } = {}) {
    if (state.demo || state.serverError || !API.getSkills) return _skillsList;
    try {
      const res = await API.getSkills();
      _skillsList = Array.isArray(res?.skills) ? res.skills : [];
      _skillsLoaded = true;
      state.skills = _skillsList;
      if (els.app?.dataset.page === 'connectors') renderConnectorsPage();
      if (typeof refreshContextBreakdown === 'function') void refreshContextBreakdown();
    } catch (err) {
      if (!silent) toast(errorMessage(err), 'error', 'Skills');
    }
    return _skillsList;
  }

  function openImportSkillModal() {
    const nameIn = el('input', { class: 'a-input', type: 'text', placeholder: 'Display name (optional — reads from frontmatter)' });
    const pathIn = el('input', { class: 'a-input', type: 'text', placeholder: 'Or paste a local SKILL.md / folder path on this PC…' });
    const bodyIn = el('textarea', { class: 'a-input mono', rows: 9, placeholder: '---\nname: my-skill\ndescription: What this skill does\n---\n\n# Instructions\n...' });
    mountModal({
      title: 'Install Agent Skill (SKILL.md)',
      subtitle: 'Works with both arena.ai (auto-chunked for long skills) and local/BYOK models',
      size: 'medium',
      content: el('div', { class: 'skill-import-form' },
        el('div', { class: 'a-row', style: { marginBottom: '10px' } },
          el('button', {
            class: 'a-btn a-btn--sm a-btn--primary', type: 'button',
            onclick: async () => {
              try {
                const res = await API.pickSkillFile();
                if (res && res.ok) {
                  closeModal();
                  toast(`Installed skill "${res.skill?.name || 'Skill'}". Use /${res.skill?.slug} in chat.`, 'success', 'Skills');
                  await loadSkillsList({ silent: true });
                } else if (res && !res.cancelled) {
                  toast(res.error || 'Could not import SKILL.md.', 'error', 'Skills');
                }
              } catch (err) { toast(errorMessage(err), 'error', 'Skills'); }
            }
          }, iconEl('folder'), el('span', { text: 'Choose SKILL.md file on PC…' }))),
        el('label', { class: 'skill-field-label', text: 'Skill name (optional)' }),
        nameIn,
        el('label', { class: 'skill-field-label', text: 'Folder or SKILL.md path on PC' }),
        pathIn,
        el('label', { class: 'skill-field-label', text: 'Or paste SKILL.md markdown directly' }),
        bodyIn),
      actions: [
        { label: 'Cancel', variant: 'quiet' },
        {
          label: 'Install skill', variant: 'primary',
          onClick: async () => {
            const res = await API.importSkill({
              name: nameIn.value.trim(),
              path: pathIn.value.trim(),
              content: bodyIn.value
            });
            if (!res?.ok) throw new Error(res?.error || 'Could not install skill.');
            toast(`Installed "${res.skill?.name}". Type /${res.skill?.slug} in any chat to use it.`, 'success', 'Skills');
            await loadSkillsList({ silent: true });
          }
        }
      ]
    });
  }

  function openSkillDetailModal(skill) {
    const renameIn = el('input', { class: 'a-input', type: 'text', value: skill.title || skill.name || skill.slug });
    const pre = el('pre', { class: 'skill-preview-pre mono', text: 'Loading SKILL.md…' });
    mountModal({
      title: skill.title || skill.name || skill.slug,
      subtitle: `/${skill.slug} · ${skill.lines || 0} lines · ~${Math.round((skill.tokens_est || 0) / 100) / 10}K tokens${(skill.chars || 0) > 10000 ? ' (auto-chunked on Arena)' : ''}`,
      size: 'medium',
      content: el('div', { class: 'skill-detail-wrap' },
        el('div', { class: 'a-row', style: { gap: '8px', marginBottom: '10px' } },
          renameIn,
          el('button', {
            class: 'a-btn a-btn--sm', type: 'button',
            onclick: async () => {
              const nm = renameIn.value.trim();
              if (!nm) return;
              const r = await API.updateSkill(skill.slug, { name: nm });
              if (r?.ok) { toast('Skill renamed.', 'success', 'Skills'); await loadSkillsList({ silent: true }); }
            }
          }, el('span', { text: 'Rename' })),
          el('button', {
            class: 'a-btn a-btn--sm a-btn--primary', type: 'button',
            onclick: () => {
              closeModal();
              closePage();
              if (els.prompt) {
                els.prompt.value = `/${skill.slug} `;
                autoSizePrompt();
                updateComposerState();
                els.prompt.focus();
              }
            }
          }, el('span', { text: `Use /${skill.slug}` }))),
        pre),
      actions: [
        {
          label: 'Delete', variant: 'danger',
          onClick: async () => {
            const r = await API.deleteSkill(skill.slug);
            if (!r?.ok) throw new Error(r?.error || 'Could not delete skill.');
            toast(`Removed skill "${skill.name}".`, 'info', 'Skills');
            await loadSkillsList({ silent: true });
          }
        },
        { label: 'Close', variant: 'quiet' }
      ]
    });
    if (API.getSkill) {
      void API.getSkill(skill.slug).then((r) => {
        if (pre.isConnected) pre.textContent = (r?.skill?.content || '').slice(0, 30000) || '(Empty)';
      }).catch(() => { if (pre.isConnected) pre.textContent = 'Could not load SKILL.md preview.'; });
    }
  }

  function renderSkillsSection(page, query) {
    const q = String(query || '').trim().toLowerCase();
    const list = (_skillsList || []).filter((s) =>
      !q || `${s.name} ${s.slug} ${s.description} ${s.category}`.toLowerCase().includes(q));

    const drop = el('div', { class: 'skill-dropzone', tabindex: 0 },
      iconEl('download'),
      el('div', { class: 'skill-drop-copy' },
        el('strong', { text: 'Drop a SKILL.md file here, or click to import' }),
        el('span', { text: 'Invoke any enabled skill with /skill-name in Arena.ai, Local GGUF, or BYOK chats. Huge 10,000-line skills auto-chunk to fit context.' })),
      el('button', { class: 'a-btn a-btn--sm a-btn--primary', type: 'button', onclick: (e) => { e.stopPropagation(); openImportSkillModal(); } },
        iconEl('plus'), el('span', { text: 'Install skill' })));
    drop.addEventListener('click', () => openImportSkillModal());
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('is-drag'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('is-drag'));
    drop.addEventListener('drop', async (e) => {
      e.preventDefault();
      drop.classList.remove('is-drag');
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const res = await API.importSkill({ content: text, filename: file.name });
        if (res?.ok) {
          toast(`Installed skill "${res.skill?.name}" (/${res.skill?.slug}).`, 'success', 'Skills');
          await loadSkillsList({ silent: true });
        } else {
          toast(res?.error || 'Could not install dropped file.', 'error', 'Skills');
        }
      } catch (err) { toast(errorMessage(err), 'error', 'Skills'); }
    });
    page.appendChild(drop);

    page.appendChild(el('p', { class: 'a-group__label', text: `Skills · ${list.length}` }));
    const grid = el('div', { class: 'a-conns conn-section' });
    if (!list.length) {
      grid.appendChild(el('p', { class: 'conn-note', text: _skillsLoaded ? 'No matching skills. Click "Install skill" or drop a SKILL.md file above.' : 'Loading installed skills…' }));
    }
    list.forEach((sk) => {
      const sw = connSwitch(`Toggle ${sk.name}`, Boolean(sk.enabled), async (on) => {
        try {
          await API.updateSkill(sk.slug, { enabled: on });
          await loadSkillsList({ silent: true });
        } catch (err) { toast(errorMessage(err), 'error', 'Skills'); }
      });
      const sizeNote = `${sk.lines || 0} lines · /${sk.slug}${(sk.chars || 0) > 10000 ? ' · auto-chunked' : ''}`;
      const card = connCard(
        iconEl('spark'),
        sk.title || sk.name,
        sw,
        `${sk.description || ''}`,
        { onOpen: () => openSkillDetailModal(sk), title: `Inspect, rename or use /${sk.slug}` }
      );
      card.appendChild(el('span', { class: 'conn-tag' + (sk.enabled ? ' is-found' : ''), text: `${sk.builtin ? 'Built-in' : 'By you'} · ${sizeNote}` }));
      grid.appendChild(card);
    });
    page.appendChild(grid);
  }

  function connCard(logo, name, control, desc, { onOpen = null, title = '' } = {}) {
    const card = el('div', { class: 'a-conn', title },
      el('span', { class: 'a-conn__icon' }, logo),
      el('span', { class: 'a-conn__name', text: name }),
      control || el('span'),
      el('span', { class: 'a-conn__desc', text: desc }));
    if (onOpen) {
      card.classList.add('is-clickable');
      card.addEventListener('click', (event) => { if (!event.target.closest('button, input, label')) onOpen(); });
    }
    return card;
  }
  function connSwitch(label, checked, onChange, disabled = false) {
    const input = el('input', { class: 'a-switch', type: 'checkbox', role: 'switch', 'aria-label': label, checked, disabled });
    input.addEventListener('change', () => onChange(input.checked));
    return input;
  }
  function connButton(text, onClick, primary = false) {
    return el('button', { class: `a-btn a-btn--sm${primary ? ' a-btn--primary' : ''}`, type: 'button', onclick: onClick }, el('span', { text }));
  }
  function dsSeg(label, options, value, onPick) {
    return el('div', { class: 'a-seg', role: 'radiogroup', 'aria-label': label },
      ...options.map(([id, text]) => el('button', {
        class: 'a-seg__item', type: 'button', role: 'radio', 'aria-checked': String(id === value), text,
        onclick: () => onPick(id)
      })));
  }

  function renderConnectorsPage() {
    const page = el('div', { class: 'a-settings__page conn-page' });
    const search = el('input', { class: 'a-input', type: 'search', placeholder: 'Filter your plugins, connectors & skills…', 'aria-label': 'Filter plugins', value: _connPage.query });
    search.addEventListener('input', () => {
      _connPage.query = search.value;
      renderConnectorsPage();
      const again = document.querySelector('.conn-page .plugins-top-search input');
      again?.focus();
      again?.setSelectionRange(search.value.length, search.value.length);
    });

    page.appendChild(el('div', { class: 'page-head' },
      el('div', {},
        el('h1', { class: 'a-settings__title', text: 'Plugins' }),
        el('p', { class: 'a-settings__lede', text: 'Connectors, local MCP servers, and installable SKILL.md workflows — all in one place for Arena.ai and local/BYOK models.' })),
      el('div', { class: 'a-row' },
        el('button', { class: 'a-btn a-btn--sm', type: 'button', onclick: () => openImportSkillModal() },
          iconEl('spark'), el('span', { text: 'Install skill' })),
        el('button', { class: 'a-btn a-btn--sm', type: 'button', 'data-tip': 'Open mcp.json in your editor', onclick: () => void openConnectorConfig() },
          iconEl('file-text'), el('span', { text: 'Edit mcp.json' })),
        el('button', { class: 'a-btn a-btn--sm a-btn--primary', type: 'button', 'data-tip': 'Add a server by command, URL or JSON', onclick: () => openCliConnectorModal() },
          iconEl('plus'), el('span', { text: 'Add server' })))));

    page.appendChild(el('div', { class: 'plugins-filter-bar' },
      el('div', { class: 'a-input-icon plugins-top-search' }, iconEl('search'), search),
      dsSeg('Plugin type', [['all', 'All'], ['connectors', 'Connectors'], ['skills', 'Skills']], _connPage.tab, (id) => {
        _connPage.tab = id;
        renderConnectorsPage();
      })));

    if (_connPage.tab === 'all' || _connPage.tab === 'skills') {
      renderSkillsSection(page, _connPage.query);
    }

    if (_connPage.tab === 'all' || _connPage.tab === 'connectors') {
      if (!ownMode()) {
        const arena = arenaConnectorsList();
        page.appendChild(el('p', { class: 'a-group__label', text: `Arena connectors · ${arena.length}` }));
        const grid = el('div', { class: 'a-conns conn-section' });
        if (!state.authenticated) grid.appendChild(el('p', { class: 'conn-note', text: 'Sign in to arena.ai to use Gmail, Drive, GitHub and the other Arena connectors.' }));
        arena.forEach((item) => {
          const connected = Boolean(item.connected || item.auth_status === 'connected');
          const control = state.arenaConnectorBusy.has(item.slug) ? el('span', { class: 'mini-spinner' })
            : connected ? connSwitch(`Use ${item.name} in Agent Mode`, !state.arenaConnectorsOff.has(item.slug), (on) => setArenaConnectorEnabled(item, on))
              : connButton('Connect', () => void connectArenaConnectorFlow(item));
          grid.appendChild(connCard(connectorLogoNode(item), item.name, control,
            item.description || (connected ? 'Connected to your arena.ai account' : 'Not connected')));
        });
        page.appendChild(grid);
      }

      const servers = connectorServersList();
      page.appendChild(el('p', { class: 'a-group__label', text: 'Local MCP servers · On this computer' }));
      const mine = el('div', { class: 'a-conns conn-section' });
      if (!servers.length) mine.appendChild(el('p', { class: 'conn-note', text: 'No MCP servers yet. Add one from the catalogue below.' }));
      servers.forEach((server) => {
        const name = String(server.name || server.id || '');
        const tools = Array.isArray(server.tools) ? server.tools.length : 0;
        const connected = Boolean(server.running || server.status === 'connected');
        const failed = server.status === 'error' || Boolean(server.error);
        const desc = !server.enabled ? 'Off' : failed ? `Failed: ${String(server.error || 'could not start').slice(0, 90)}`
          : connected ? `Connected · ${tools} tool${tools === 1 ? '' : 's'}` : 'Starts when a chat needs it';
        const control = state.connectorBusy.has(name) ? el('span', { class: 'mini-spinner' })
          : connSwitch(`Turn ${name} ${server.enabled ? 'off' : 'on'}`, Boolean(server.enabled),
            (on) => void runConnectorAction(name, () => API.setConnectorEnabled(name, on)));
        const card = connCard(connectorLogoNode(server), server.title || name, control, desc, { onOpen: () => openConnectorDetails(server), title: `Open ${name}` });
        if (failed) card.classList.add('is-error');
        mine.appendChild(card);
      });
      page.appendChild(mine);

      const all = connectorPresetsList();
      const cats = ['All', ...new Set(all.map((p) => p.category || 'Developer'))];
      const q = _connPage.query.trim().toLowerCase();
      const shown = all
        .filter((p) => (_connPage.category === 'All' || (p.category || 'Developer') === _connPage.category)
          && (_connPage.kind === 'all' || (_connPage.kind === 'remote' ? p.kind === 'remote' : p.kind !== 'remote'))
          && (!q || `${p.name} ${p.vendor} ${p.description} ${p.category}`.toLowerCase().includes(q)))
        .sort((a, b) => Number(Boolean(a.installed)) - Number(Boolean(b.installed))
          || Number(Boolean(b.found)) - Number(Boolean(a.found)) || presetMissing(a).length - presetMissing(b).length);
      page.appendChild(el('div', { class: 'conn-catalogue-head' },
        el('p', { class: 'a-group__label' }, el('span', { text: 'MCP Catalogue ' }), el('span', { class: 'conn-count', text: `· ${all.length}` })),
        el('div', { class: 'a-row conn-filters' },
          dsSeg('Where it runs', [['all', 'All'], ['local', 'On this PC'], ['remote', 'Hosted']], _connPage.kind, (id) => { _connPage.kind = id; renderConnectorsPage(); }))));
      page.appendChild(el('div', { class: 'conn-cats' },
        dsSeg('Category', cats.map((c) => [c, c]), _connPage.category, (id) => { _connPage.category = id; renderConnectorsPage(); })));
      const catalogue = el('div', { class: 'a-conns' });
      if (!all.length) catalogue.appendChild(el('p', { class: 'conn-note', text: state.connectorsLoading ? 'Loading the catalogue…' : (state.connectorsError || 'The catalogue did not load.') }));
      shown.forEach((preset) => {
        const missing = presetMissing(preset);
        const control = preset.installed ? el('span', { class: 'conn-added', text: 'Added' }) : connButton('Add', () => openPresetConnectorModal(preset));
        const where = preset.kind === 'remote' ? 'Hosted · sign in' : preset.found ? 'Found on this PC'
          : missing.length ? `Needs ${missing.map((k) => connectorRuntimes()[k]?.label || k).join(', ')}` : '';
        const card = connCard(connectorLogoNode(preset), preset.name, control, preset.description || '', { title: preset.vendor || '' });
        if (where) card.appendChild(el('span', { class: `conn-tag${preset.found ? ' is-found' : missing.length && preset.kind !== 'remote' ? ' is-warn' : ''}`, text: where }));
        catalogue.appendChild(card);
      });
      page.appendChild(catalogue);
    }

    const host = els.pageHost || document.getElementById('pageHost');
    if (els.app?.dataset.page === 'connectors' && host) { host.replaceChildren(page); hydrateIcons(host); }
    return page;
  }

  function openConnectorsPage(tab = null) {
    if (tab && ['all', 'connectors', 'skills'].includes(tab)) _connPage.tab = tab;
    showPage('connectors', 'Plugins', renderConnectorsPage());
    try { void loadSkillsList({ silent: true }); } catch { /* shown on the page */ }
    try { void loadConnectors({ silent: true }); } catch { /* shown on the page */ }
    if (!ownMode() && state.authenticated) { try { void loadArenaConnectors({ silent: true }); } catch { /* shown on the page */ } }
  }
