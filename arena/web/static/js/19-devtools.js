  /* ---------------------------------------------------------------------- */
  /* Developer & Offline Tools (v1.9.5 sprint):                             */
  /* - Built-in cross-platform Terminal drawer (Ctrl+`)                     */
  /* - Workspace Git branch & GitHub repo awareness + Context meter         */
  /* - Plan Usage & Rate-Limit quick popover                                */
  /* ---------------------------------------------------------------------- */
  var _termOpen = false;
  var _termAbort = null;
  var _termHistory = [];
  var _termHistIdx = -1;
  var _termSession = null;
  var _gitState = null;

  function _stripAnsi(text) {
    return String(text || '').replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');
  }

  function _termNodes() {
    return {
      drawer: document.getElementById('terminalDrawer'),
      out: document.getElementById('terminalOutput'),
      input: document.getElementById('terminalInput'),
      cwd: document.getElementById('terminalCwd'),
      shell: document.getElementById('terminalShell'),
      toggleBtn: document.getElementById('terminalTopButton')
    };
  }

  function _appendTerminalOutput(text) {
    var nodes = _termNodes();
    if (!nodes.out || !text) return;
    var clean = _stripAnsi(text);
    if (!clean) return;
    nodes.out.appendChild(document.createTextNode(clean));
    if (nodes.out.textContent.length > 160000) {
      nodes.out.textContent = nodes.out.textContent.slice(-120000);
    }
    nodes.out.scrollTop = nodes.out.scrollHeight;
  }

  function _updateTerminalMeta(sess) {
    if (!sess) return;
    _termSession = sess;
    var nodes = _termNodes();
    if (nodes.cwd) {
      nodes.cwd.textContent = sess.cwd || '';
      nodes.cwd.title = sess.cwd || '';
    }
    if (nodes.shell) nodes.shell.textContent = sess.shell || 'shell';
  }

  function _stopTerminalStream() {
    if (_termAbort) {
      try { _termAbort.abort(); } catch { /* ignore */ }
      _termAbort = null;
    }
  }

  async function _connectTerminalStream() {
    _stopTerminalStream();
    if (state.demo) {
      _updateTerminalMeta({ cwd: state.workspace || '~/project', shell: 'demo-shell', alive: true });
      var n = _termNodes();
      if (n.out && !n.out.textContent) _appendTerminalOutput('Arena Desktop Demo Terminal — type any command.\n');
      return;
    }
    var ctrl = new AbortController();
    _termAbort = ctrl;
    try {
      var resp = await fetch('/api/terminal/stream', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'X-Arena-Token': _apiToken },
        signal: ctrl.signal
      });
      if (!resp.ok || !resp.body) return;
      var reader = resp.body.getReader();
      var dec = new TextDecoder();
      var buf = '';
      for (;;) {
        var chunk = await reader.read();
        if (chunk.done) break;
        buf += dec.decode(chunk.value, { stream: true });
        var parts = buf.split('\n\n');
        buf = parts.pop() || '';
        for (var i = 0; i < parts.length; i += 1) {
          var line = parts[i].trim();
          if (!line.startsWith('data:')) continue;
          try {
            var ev = JSON.parse(line.slice(5).trim());
            if (ev.type === 'meta' && ev.session) _updateTerminalMeta(ev.session);
            else if (ev.type === 'output' && ev.data) _appendTerminalOutput(ev.data);
            else if (ev.type === 'cwd' && ev.cwd) {
              _updateTerminalMeta(Object.assign({}, _termSession || {}, { cwd: ev.cwd }));
              void refreshWorkspaceGit();
            } else if (ev.type === 'exit') {
              _appendTerminalOutput('\n[shell exited — press Reset to start a new shell]\n');
            }
          } catch { /* ignore malformed frame */ }
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  function setTerminalOpen(open) {
    var nodes = _termNodes();
    if (!nodes.drawer) return;
    _termOpen = Boolean(open);
    nodes.drawer.hidden = !_termOpen;
    if (nodes.toggleBtn) nodes.toggleBtn.setAttribute('aria-pressed', String(_termOpen));
    if (_termOpen) {
      if (nodes.out && !nodes.out.textContent && !state.demo) {
        void API.startTerminal().then(function (r) {
          if (r && r.session) _updateTerminalMeta(r.session);
          return _connectTerminalStream();
        }).catch(function (err) {
          _appendTerminalOutput('Could not start terminal: ' + errorMessage(err) + '\n');
        });
      } else if (!_termAbort) {
        void _connectTerminalStream();
      }
      window.setTimeout(function () { nodes.input && nodes.input.focus(); }, 30);
    } else {
      _stopTerminalStream();
    }
  }

  function toggleTerminalDrawer() {
    setTerminalOpen(!_termOpen);
  }

  async function _sendTerminalLine(cmd) {
    var text = String(cmd || '');
    if (text.trim()) {
      _termHistory.push(text);
      if (_termHistory.length > 100) _termHistory.shift();
    }
    _termHistIdx = _termHistory.length;
    if (state.demo) {
      _appendTerminalOutput('$ ' + text + '\n[demo terminal output]\n');
      return;
    }
    try {
      await API.sendTerminalInput(text + '\n');
    } catch (err) {
      _appendTerminalOutput('Error: ' + errorMessage(err) + '\n');
    }
  }

  function bindDevtoolsUI() {
    var nodes = _termNodes();
    if (nodes.input) {
      nodes.input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          var val = nodes.input.value;
          nodes.input.value = '';
          void _sendTerminalLine(val);
        } else if (event.key === 'ArrowUp') {
          if (!_termHistory.length) return;
          event.preventDefault();
          _termHistIdx = Math.max(0, _termHistIdx - 1);
          nodes.input.value = _termHistory[_termHistIdx] || '';
        } else if (event.key === 'ArrowDown') {
          if (!_termHistory.length) return;
          event.preventDefault();
          _termHistIdx = Math.min(_termHistory.length, _termHistIdx + 1);
          nodes.input.value = _termHistory[_termHistIdx] || '';
        } else if (event.key === 'c' && (event.ctrlKey || event.metaKey) && !window.getSelection()?.toString()) {
          event.preventDefault();
          void API.interruptTerminal?.().catch(function () {});
        }
      });
    }
    document.getElementById('terminalInterruptBtn')?.addEventListener('click', function () {
      void API.interruptTerminal?.().catch(function () {});
      _appendTerminalOutput('^C\n');
    });
    document.getElementById('terminalClearBtn')?.addEventListener('click', function () {
      var n = _termNodes();
      if (n.out) n.out.textContent = '';
    });
    document.getElementById('terminalResetBtn')?.addEventListener('click', function () {
      var n = _termNodes();
      if (n.out) n.out.textContent = '';
      if (state.demo) return;
      void API.resetTerminal().then(function (r) {
        if (r && r.session) _updateTerminalMeta(r.session);
        return _connectTerminalStream();
      }).catch(function (err) {
        toast(errorMessage(err), 'error', 'Terminal reset');
      });
    });
    document.getElementById('terminalCloseBtn')?.addEventListener('click', function () {
      setTerminalOpen(false);
    });
    // Vertical resize handle for terminal drawer
    var resizer = document.getElementById('terminalResize');
    if (resizer && nodes.drawer) {
      resizer.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var startY = e.clientY;
        var startH = nodes.drawer.getBoundingClientRect().height || 220;
        var onMove = function (ev) {
          var next = Math.max(130, Math.min(520, startH + (startY - ev.clientY)));
          nodes.drawer.style.height = next + 'px';
        };
        var onUp = function () {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
    }
  }

  /* ---------- Git branch & GitHub repo + Context strip ---------- */
  function renderWorkspaceEnvStrip() {
    var chip = document.getElementById('gitBranchChip');
    var chipLabel = document.getElementById('gitBranchLabel');
    var strip = document.getElementById('workspaceEnvStrip');
    var g = _gitState;
    if (chip && chipLabel) {
      if (g && g.is_repo && g.branch) {
        chip.hidden = false;
        chipLabel.textContent = g.branch + (g.dirty ? ` *${g.changed_files}` : '');
        chip.classList.toggle('is-dirty', Boolean(g.dirty));
        var tip = 'Git branch: ' + g.branch
          + (g.dirty ? ' (' + g.changed_files + ' modified)' : ' (clean)')
          + (g.repo_name ? ' · GitHub: ' + g.repo_name : '')
          + ' — click to open Terminal';
        chip.setAttribute('data-tip', tip);
      } else {
        chip.hidden = true;
      }
    }
    if (!strip) return;
    var parts = [];
    if (g && g.is_repo && g.branch) {
      parts.push(el('span', { class: 'env-pill' + (g.dirty ? ' is-dirty' : ''), title: 'Current Git branch' },
        iconEl('git-branch'),
        el('span', { text: g.branch + (g.dirty ? ` *${g.changed_files}` : '') })));
      if (g.github_url) {
        parts.push(el('a', {
          class: 'env-pill env-link',
          href: g.github_url,
          target: '_blank',
          rel: 'noopener noreferrer',
          title: 'Open GitHub repository'
        }, iconEl('external'), el('span', { text: g.repo_name || 'GitHub' })));
      }
    }
    // Context usage estimate for current active chat
    var msgChars = (state.messages || []).reduce(function (sum, m) {
      return sum + String(m?.text || '').length + String(m?.text_b || '').length;
    }, 0);
    if (msgChars > 0) {
      var pct = Math.min(100, Math.round((msgChars / CONTEXT_WARN_CHARS) * 100));
      parts.push(el('span', {
        class: 'env-pill' + (pct >= 80 ? ' is-warn' : ''),
        title: `Approximate chat context: ${Math.round(msgChars / 1000)}K / ${Math.round(CONTEXT_WARN_CHARS / 1000)}K chars`
      }, el('span', { text: `Context ${pct}%` })));
    }
    if (!parts.length) {
      strip.hidden = true;
      clear(strip);
      return;
    }
    strip.hidden = false;
    strip.replaceChildren.apply(strip, parts);
  }

  async function refreshWorkspaceGit() {
    if (state.demo || state.serverError) return;
    try {
      var info = await API.getWorkspaceGit();
      _gitState = info || null;
      renderWorkspaceEnvStrip();
    } catch { /* ignore */ }
  }

  /* ---------- Plan Usage & Rate-Limit Popover (sidebar click) ---------- */
  function openUsagePopover(trigger) {
    if (!trigger) { openSettings('usage'); return; }
    if (activePopover && activePopover.trigger === trigger) { closePopover(); return; }
    var content = el('div', { class: 'usage-popover' });
    var reading = usageReading();
    var head = el('div', { class: 'usage-pop-head' },
      el('span', { class: 'usage-pop-title', text: 'Plan usage limits · ' + (ownMode() ? 'Own key / Local' : 'arena.ai') }),
      el('button', {
        class: 'usage-pop-all', type: 'button',
        onclick: function () { closePopover(false); openSettings('usage'); }
      }, el('span', { text: 'See all →' }))
    );
    content.appendChild(head);

    var barBlock = function (label, sub, pct, level) {
      var clamped = Math.max(0, Math.min(100, Number(pct) || 0));
      return el('div', { class: 'usage-pop-row', 'data-level': level || (clamped >= 90 ? 'danger' : clamped >= 70 ? 'warn' : 'ok') },
        el('div', { class: 'usage-pop-meta' },
          el('span', { class: 'usage-pop-label', text: label }),
          el('span', { class: 'usage-pop-sub', text: `${sub}  ${clamped}%` })
        ),
        el('div', { class: 'usage-bar-track' },
          el('span', { class: 'usage-bar-fill', style: { transform: `scaleX(${clamped / 100})` } })
        )
      );
    };

    if (reading && !ownMode()) {
      content.appendChild(barBlock(
        'Daily credits',
        reading.reset ? `Resets ${reading.reset}` : 'Resets daily',
        reading.used,
        reading.level
      ));
    }
    var cooldownLeft = Math.max(0, Math.round(((state.rateLimitUntil || 0) - Date.now()) / 1000));
    content.appendChild(barBlock(
      'Rate-limit cooldown',
      cooldownLeft > 0 ? `Resets in ~${Math.ceil(cooldownLeft / 60)}m` : 'Ready',
      cooldownLeft > 0 ? 100 : 0,
      cooldownLeft > 0 ? 'danger' : 'ok'
    ));

    var weekSlot = el('div', { class: 'usage-pop-week' },
      el('span', { class: 'usage-pop-sub', text: 'Loading 7-day activity…' }));
    content.appendChild(weekSlot);

    openPopover(trigger, { title: 'Usage limits', content: content, menu: true, role: 'dialog' });

    if (!state.demo && API.getUsage) {
      void API.getUsage().then(function (data) {
        if (!weekSlot.isConnected) return;
        var days = (data && data.days) || {};
        var recent = Object.entries(days).sort(function (a, b) { return a[0] < b[0] ? 1 : -1; }).slice(0, 7);
        var sends = recent.reduce(function (n, pair) {
          return n + Object.values(pair[1] || {}).reduce(function (m, a) { return m + (a.sends || 0); }, 0);
        }, 0);
        var rls = recent.reduce(function (n, pair) {
          return n + Object.values(pair[1] || {}).reduce(function (m, a) { return m + (a.rate_limits || 0); }, 0);
        }, 0);
        weekSlot.replaceChildren(barBlock(
          '7-day activity · all models',
          `${sends} sends · ${rls} rate limits`,
          Math.min(100, Math.round(sends / 2)),
          rls >= 5 ? 'warn' : 'ok'
        ));
      }).catch(function () {
        if (weekSlot.isConnected) weekSlot.textContent = '';
      });
    }
  }

  /* ---------- Modular Right Side Panel (Context / Files / Changes / Plugins) ---------- */
  var _sidePanelTab = 'context';
  var _sidePanelSections = null;

  function _loadSideSections() {
    if (_sidePanelSections) return _sidePanelSections;
    try {
      var saved = JSON.parse(localStorage.getItem('ap-side-sections') || 'null');
      if (saved && typeof saved === 'object') { _sidePanelSections = saved; return saved; }
    } catch { /* ignore */ }
    // By default show clean single-tab view (not crammed); user can toggle combined mode in Customize
    _sidePanelSections = { mode: 'tabs', env: true, context: true, files: false, changes: false, connectors: false };
    return _sidePanelSections;
  }

  function _saveSideSections(sec) {
    _sidePanelSections = sec;
    try { localStorage.setItem('ap-side-sections', JSON.stringify(sec)); } catch { /* ignore */ }
  }

  function renderSideEnvironmentCard() {
    var box = document.getElementById('sideEnvCard');
    if (!box) return;
    var g = _gitState || {};
    var folderName = state.workspace ? baseName(state.workspace) : 'No folder selected';
    var folderPath = state.workspace || 'Choose a folder to enable local files & git';
    var rows = [
      el('div', { class: 'side-env-row' },
        iconEl('terminal'),
        el('span', { class: 'side-env-k', text: ownMode() ? 'Local / BYOK' : 'Arena + Local' }),
        el('button', {
          class: 'side-env-act', type: 'button',
          onclick: function () { openSettings('providers'); }
        }, el('span', { text: 'Switch' }))),
      el('div', { class: 'side-env-row is-click', title: folderPath, onclick: function () { openWorkspacePopover(els.workspaceButton); } },
        iconEl('folder'),
        el('span', { class: 'side-env-k', text: folderName }),
        el('span', { class: 'side-env-v mono', text: truncate(folderPath, 26) }))
    ];
    if (g.is_repo && g.branch) {
      rows.push(el('div', { class: 'side-env-row is-click', onclick: function () { openSidePanelTab('changes'); } },
        iconEl('git-branch'),
        el('span', { class: 'side-env-k', text: g.branch }),
        el('span', { class: 'side-env-v' + (g.dirty ? ' is-dirty' : ''), text: g.dirty ? `+${g.changed_files} changed` : 'clean' })));
    }
    rows.push(
      el('div', { class: 'side-env-row is-click', onclick: function () { openSettings('memory'); } },
        iconEl('archive'),
        el('span', { class: 'side-env-k', text: 'Memory' }),
        el('span', { class: 'side-env-v', text: 'MEMORY.md' })),
      el('div', { class: 'side-env-row is-click', onclick: function () { openConnectorsPage('skills'); } },
        iconEl('spark'),
        el('span', { class: 'side-env-k', text: 'Skills & Plugins' }),
        el('span', { class: 'side-env-v', text: `${(state.skills || []).filter(function (s) { return s.enabled; }).length} active` })),
      el('div', { class: 'side-env-row is-click', onclick: function () { toggleTerminalDrawer(); } },
        iconEl('terminal'),
        el('span', { class: 'side-env-k', text: 'Terminal' }),
        el('span', { class: 'side-env-v mono', text: 'Ctrl+`' }))
    );
    box.replaceChildren(el('div', { class: 'side-env-title', text: 'Environment' }), ...rows);
    hydrateIcons(box);
  }

  function _renderColorizedDiff(diffBox, diffText, imageInfo, filePath) {
    clear(diffBox);
    diffBox.hidden = false;
    if (imageInfo && imageInfo.data_url) {
      var kb = imageInfo.size_bytes ? `${(imageInfo.size_bytes / 1024).toFixed(1)} KB` : '';
      var dims = (imageInfo.width && imageInfo.height) ? `${imageInfo.width} × ${imageInfo.height} px` : '';
      diffBox.appendChild(el('div', { class: 'diff-img-card' },
        el('div', { class: 'diff-img-meta' },
          el('strong', { text: baseName(filePath || 'Image') }),
          el('span', { class: 'mono', text: [dims, kb].filter(Boolean).join(' · ') })),
        el('img', { class: 'diff-img-preview', src: imageInfo.data_url, alt: filePath || 'Changed image' })));
      return;
    }
    if (!diffText) {
      diffBox.appendChild(el('div', { class: 'diff-empty', text: 'No textual diff available for this file.' }));
      return;
    }
    var lines = String(diffText).split('\n');
    var table = el('div', { class: 'diff-table mono' });
    var oldNo = 0, newNo = 0;
    lines.forEach(function (ln) {
      var cls = 'diff-line';
      var oStr = '', nStr = '';
      if (ln.startsWith('@@')) {
        cls += ' is-hunk';
        var m = ln.match(/@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
        if (m) { oldNo = parseInt(m[1], 10); newNo = parseInt(m[2], 10); }
      } else if (ln.startsWith('+++') || ln.startsWith('---') || ln.startsWith('diff ') || ln.startsWith('index ')) {
        cls += ' is-meta';
      } else if (ln.startsWith('+')) {
        cls += ' is-add';
        nStr = String(newNo++);
      } else if (ln.startsWith('-')) {
        cls += ' is-del';
        oStr = String(oldNo++);
      } else {
        oStr = oldNo ? String(oldNo++) : '';
        nStr = newNo ? String(newNo++) : '';
      }
      table.appendChild(el('div', { class: cls },
        el('span', { class: 'diff-ln', text: oStr }),
        el('span', { class: 'diff-ln', text: nStr }),
        el('span', { class: 'diff-code', text: ln || ' ' })));
    });
    diffBox.appendChild(table);
  }

  async function refreshGitChanges() {
    var list = document.getElementById('sideChangesList');
    var diffBox = document.getElementById('sideChangesDiff');
    var br = document.getElementById('sideChangesBranch');
    var badge = document.getElementById('changesTabBadge');
    if (state.demo || state.serverError || !API.getGitChanges) return;
    try {
      var data = await API.getGitChanges('');
      var files = Array.isArray(data?.files) ? data.files : [];
      if (badge) {
        badge.textContent = files.length ? `+${files.length}` : '';
        badge.hidden = !files.length;
      }
      if (br) br.textContent = data?.is_repo ? `Changes · ${data.branch || 'git'} (${files.length})` : 'Not a Git repository';
      if (!list) return;
      clear(list);
      if (diffBox) { diffBox.hidden = true; clear(diffBox); }
      if (!data?.is_repo) {
        list.appendChild(el('p', { class: 'side-changes-empty', text: 'Choose a Git repository folder to inspect modified files and diffs.' }));
        return;
      }
      if (!files.length) {
        list.appendChild(el('p', { class: 'side-changes-empty', text: 'Working tree clean — no uncommitted changes.' }));
        return;
      }
      files.forEach(function (f) {
        var row = el('button', {
          class: 'side-change-row', type: 'button', title: f.path,
          onclick: async function () {
            list.querySelectorAll('.side-change-row').forEach(function (n) { n.classList.remove('is-selected'); });
            row.classList.add('is-selected');
            if (!diffBox) return;
            diffBox.hidden = false;
            diffBox.textContent = 'Loading diff…';
            try {
              var d = await API.getGitChanges(f.path);
              _renderColorizedDiff(diffBox, d && d.diff, d && d.image, f.path);
            } catch (err) {
              diffBox.textContent = errorMessage(err);
            }
          }
        },
          el('span', { class: 'side-change-code mono', text: f.status }),
          el('span', { class: 'side-change-path mono', text: f.path }));
        list.appendChild(row);
      });
    } catch { /* ignore */ }
  }

  function applySidePanelLayout() {
    var sec = _loadSideSections();
    var wsCard = document.querySelector('#workspacePanel .workspace-card');
    var wsHead = document.getElementById('workspacePanelHead');
    var envStrip = document.getElementById('workspaceEnvStrip');
    var envCard = document.getElementById('sideEnvCard');
    var ctxCard = document.getElementById('workspaceContextCard');
    var filesPane = document.getElementById('workspaceFilesPane');
    var changesPane = document.getElementById('sideChangesPane');
    var split = document.getElementById('workspaceSplitResize');
    var connPane = document.getElementById('connectorsPane');

    document.querySelectorAll('#sidePanelTabs .side-panel-tab').forEach(function (btn) {
      var active = btn.dataset.panelTab === _sidePanelTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    var custom = sec.mode === 'custom';
    var showEnv = custom ? Boolean(sec.env) : (_sidePanelTab === 'context');
    var showCtx = custom ? Boolean(sec.context) : (_sidePanelTab === 'context');
    var showFiles = custom ? Boolean(sec.files) : (_sidePanelTab === 'files');
    var showChanges = custom ? Boolean(sec.changes) : (_sidePanelTab === 'changes');
    var showConn = custom ? Boolean(sec.connectors) : (_sidePanelTab === 'connectors');

    if (wsHead) wsHead.hidden = !showFiles;
    if (envStrip) envStrip.hidden = true; // Replaced by cleaner sideEnvCard
    if (envCard) envCard.hidden = !showEnv;
    if (ctxCard) ctxCard.hidden = !showCtx;
    if (filesPane) filesPane.hidden = !showFiles;
    if (changesPane) changesPane.hidden = !showChanges;
    if (wsCard) wsCard.hidden = !(showEnv || showCtx || showFiles || showChanges);
    if (connPane) connPane.hidden = !showConn;
    if (split) split.hidden = !(showConn && (showEnv || showCtx || showFiles || showChanges));
    var panelEl = document.getElementById('workspacePanel');
    if (panelEl) panelEl.dataset.onlyConnectors = (showConn && !(showEnv || showCtx || showFiles || showChanges)) ? '1' : '0';

    if (showEnv) renderSideEnvironmentCard();
    if (showCtx) void refreshContextBreakdown();
    if (showChanges) void refreshGitChanges();
    if (showFiles && !state.workspaceTreeLoaded) void loadWorkspaceTree('.', { force: true });
  }

  function openSidePanelTab(tab, opts) {
    var toggle = Boolean(opts && opts.toggle);
    if (toggle && state.workspacePanelOpen && _sidePanelTab === tab) {
      setWorkspacePanelOpen(false);
      return;
    }
    _sidePanelTab = tab || 'context';
    var sec = _loadSideSections();
    if (sec.mode === 'custom') {
      sec.mode = 'tabs';
      _saveSideSections(sec);
    }
    if (!state.workspacePanelOpen) setWorkspacePanelOpen(true, { focusConnectors: tab === 'connectors' });
    applySidePanelLayout();
  }

  function openSidePanelCustomizePopover(trigger) {
    if (!trigger) return;
    if (activePopover && activePopover.trigger === trigger) { closePopover(); return; }
    var sec = Object.assign({}, _loadSideSections());
    var wrap = el('div', { class: 'side-cust-pop' });
    wrap.appendChild(el('p', { class: 'side-cust-note', text: 'Pick single-tab mode (cleanest) or combine sections side by side:' }));

    var makeCheck = function (key, label, hint) {
      var cb = el('input', { type: 'checkbox', checked: sec.mode === 'custom' ? Boolean(sec[key]) : (_sidePanelTab === key || (key === 'env' && _sidePanelTab === 'context')) });
      cb.addEventListener('change', function () {
        sec.mode = 'custom';
        sec[key] = cb.checked;
        if (!sec.env && !sec.context && !sec.files && !sec.changes && !sec.connectors) sec.context = true;
        _saveSideSections(sec);
        applySidePanelLayout();
      });
      return el('label', { class: 'side-cust-row' }, cb, el('span', { text: label }), el('kbd', { text: hint || '' }));
    };

    wrap.append(
      makeCheck('env', 'Environment', 'Ctrl+.'),
      makeCheck('context', 'Context breakdown', 'Ctrl+.'),
      makeCheck('files', 'Workspace files', 'Ctrl+Shift+F'),
      makeCheck('changes', 'Git changes', 'Ctrl+Shift+D'),
      makeCheck('connectors', 'Connectors & MCP', ''),
      el('div', { class: 'side-cust-foot' },
        el('button', {
          class: 'button button-small button-quiet', type: 'button',
          onclick: function () {
            _saveSideSections({ mode: 'tabs', env: true, context: true, files: false, changes: false, connectors: false });
            applySidePanelLayout();
            closePopover(false);
          }
        }, el('span', { text: 'Reset to clean tabs' })))
    );
    openPopover(trigger, { title: 'Side panel sections', content: wrap, menu: true, role: 'dialog' });
  }

  function bindSidePanelUI() {
    try {
      var savedTab = localStorage.getItem('ap-side-tab');
      if (savedTab && ['context', 'files', 'changes', 'connectors'].includes(savedTab)) _sidePanelTab = savedTab;
    } catch { /* ignore */ }
    document.querySelectorAll('#sidePanelTabs .side-panel-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        _sidePanelTab = btn.dataset.panelTab || 'context';
        try { localStorage.setItem('ap-side-tab', _sidePanelTab); } catch { /* ignore */ }
        var sec = _loadSideSections();
        if (sec.mode === 'custom') { sec.mode = 'tabs'; _saveSideSections(sec); }
        applySidePanelLayout();
      });
    });
    document.getElementById('sidePanelCustomizeBtn')?.addEventListener('click', function (e) {
      openSidePanelCustomizePopover(e.currentTarget);
    });
    document.getElementById('sideChangesRefreshBtn')?.addEventListener('click', function () {
      void refreshGitChanges();
    });
    applySidePanelLayout();
  }

  /* ---------- Real Claude-Style Context Breakdown Card ---------- */
  function _fmtTok(n) {
    var v = Number(n) || 0;
    if (v >= 1000000) return (v / 1000000).toFixed(1) + 'M';
    if (v >= 1000) return (v / 1000).toFixed(1) + 'K';
    return String(v);
  }

  async function refreshContextBreakdown() {
    var pctEl = document.getElementById('ctxSummaryPct');
    var body = document.getElementById('ctxBody');
    if (!pctEl || !body || state.demo || state.serverError) return;
    try {
      var data = await API.getChatContext(state.activeChatId || '');
      if (!data) return;
      var limit = Math.max(1, Number(data.limit_tokens) || 128000);
      var b = data.breakdown || {};
      var counts = data.counts || {};
      var pct = Math.min(100, Number(data.pct_used) || 0);
      pctEl.textContent = `${pct}% used · ${_fmtTok(data.total_tokens)} / ${_fmtTok(limit)}`;

      var seg = function (val, cls) {
        var w = Math.min(100, (Number(val || 0) / limit) * 100);
        return el('span', { class: 'ctx-seg ' + cls, style: { width: (w > 0 ? Math.max(1.5, w) : 0) + '%' } });
      };
      var bar = el('div', { class: 'ctx-bar', title: data.source_label || 'Context breakdown' },
        seg(b.messages, 'is-msg'),
        seg(b.mcp, 'is-mcp'),
        seg(b.system_tools, 'is-systool'),
        seg(b.memory, 'is-mem'),
        seg(b.skills, 'is-skill'),
        seg(b.system, 'is-sys')
      );
      var row = function (cls, label, val) {
        var share = ((Number(val || 0) / limit) * 100).toFixed(1) + '%';
        return el('div', { class: 'ctx-row' },
          el('span', { class: 'ctx-row-left' }, el('span', { class: 'ctx-dot ' + cls }), el('span', { text: label })),
          el('span', { class: 'ctx-row-right mono' },
            el('span', { text: _fmtTok(val) }),
            el('span', { class: 'ctx-row-pct', text: share }))
        );
      };

      var select = el('select', { class: 'ctx-compact-select', 'aria-label': 'Auto-compact threshold' },
        el('option', { value: 'auto', text: 'Auto' }),
        el('option', { value: '128k', text: '128K' }),
        el('option', { value: '256k', text: '256K' }),
        el('option', { value: '500k', text: '500K' }),
        el('option', { value: '1m', text: '1M' }),
        el('option', { value: '5m', text: '5M' })
      );
      select.value = data.auto_compact_at || 'auto';
      select.addEventListener('change', function () {
        void API.saveSettings({ auto_compact_at: select.value }).then(function () {
          void refreshContextBreakdown();
        }).catch(function () {});
        toast(`Auto-compact set to ${select.value.toUpperCase()}.`, 'info', 'Context');
      });

      var compactBtn = el('button', {
        class: 'button button-small button-quiet ctx-compact-now', type: 'button',
        title: 'Summarize this chat in-place (same chat, fewer tokens)',
        onclick: function () {
          if (state.activeChatId && typeof runCompact === 'function') void runCompact(state.activeChatId, { fromSlash: true });
          else toast('Open a chat with messages first to compact it.', 'info', 'Compact');
        }
      }, el('span', { text: '/compact' }));

      var head = el('div', { class: 'ctx-head-row' },
        el('span', { class: 'ctx-sub', text: data.source_label || 'Context window' }),
        el('div', { class: 'ctx-head-controls' },
          el('label', { class: 'ctx-compact-wrap' }, el('span', { text: 'Auto-compact' }), select),
          compactBtn)
      );

      // Expandable real inventory rows (MCP tools, Memory files, Skills)
      var inv = el('div', { class: 'ctx-inventory' });
      var addInv = function (label, count, lines) {
        var d = el('details', { class: 'ctx-inv-item' },
          el('summary', { class: 'ctx-inv-sum' },
            el('span', { text: label }),
            el('span', { class: 'mono', text: String(count) })));
        if (lines.length) {
          var ul = el('div', { class: 'ctx-inv-list' });
          lines.forEach(function (ln) { ul.appendChild(el('div', { class: 'ctx-inv-line mono', text: ln })); });
          d.appendChild(ul);
        } else {
          d.appendChild(el('div', { class: 'ctx-inv-line', text: 'None active' }));
        }
        inv.appendChild(d);
      };
      addInv('MCP servers & tools', counts.mcp_tools || counts.mcp_servers || 0,
        (data.mcp_servers || []).map(function (s) { return `${s.name}: ${s.active ? s.tools + ' live tools' : 'starts on demand'}`; }));
      addInv('Memory files', counts.memory_files || 0,
        (data.memory_files || []).map(function (m) { return `${m.name} (${_fmtTok(Math.round(m.chars / 4))} tok)`; }));
      addInv('Active skills', counts.skills || 0,
        (data.skills || []).map(function (s) { return `/${s.slug} — ${s.name} (~${_fmtTok(s.tokens_est)} full)`; }));

      var nodes = [
        bar,
        head,
        row('is-msg', 'Messages', b.messages),
        row('is-mcp', 'MCP tools', b.mcp),
        row('is-systool', 'System tools', b.system_tools),
        row('is-mem', 'Memory files', b.memory),
        row('is-skill', 'Skills index', b.skills),
        row('is-sys', 'System prompt', b.system),
        el('div', { class: 'ctx-divider' }),
        row('is-free', 'Free space', data.free_tokens),
        inv
      ];
      if (data.compacted_at) {
        var dt = new Date(data.compacted_at);
        var dtStr = isNaN(dt.getTime()) ? '' : dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        nodes.push(el('div', { class: 'ctx-compacted-stamp', text: `Compacted ${dtStr || 'recently'}${data.compacted_from_tokens ? ' · from ' + _fmtTok(data.compacted_from_tokens) : ''}` }));
      }
      body.replaceChildren.apply(body, nodes);
    } catch { /* ignore */ }
  }

  /* ---------- Real `/` Slash Command Menu in Composer ---------- */
  var _slashMenuEl = null;
  var _slashIdx = 0;
  var _slashItems = [];

  function closeSlashMenu() {
    if (_slashMenuEl) {
      _slashMenuEl.remove();
      _slashMenuEl = null;
    }
    _slashItems = [];
    _slashIdx = 0;
  }

  function _buildSlashItems(filter) {
    var q = String(filter || '').trim().toLowerCase();
    var out = [];
    var skills = (state.skills || []).filter(function (s) { return s.enabled; });
    skills.forEach(function (s) {
      var cmd = '/' + s.slug;
      if (!q || cmd.includes(q) || (s.name || '').toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q)) {
        out.push({
          group: 'Skills',
          cmd: cmd,
          label: s.title || s.name || s.slug,
          hint: `/${s.slug}`,
          fill: `/${s.slug} `,
          run: null
        });
      }
    });
    var cmds = [
      { cmd: '/compact', label: 'Compact session', hint: 'Summarize in-place', run: function () {
        if (state.activeChatId && typeof runCompact === 'function') void runCompact(state.activeChatId, { fromSlash: true });
        else toast('Open a chat with messages first to compact it.', 'info', 'Compact');
      } },
      { cmd: '/research', label: 'Academic paper search', hint: 'OpenAlex · Free DOIs', fill: '/research ' },
      { cmd: '/plugins', label: 'Plugins (Connectors & Skills)', hint: 'Manage', run: function () { openConnectorsPage('all'); } },
      { cmd: '/skills', label: 'Skills manager', hint: 'Install SKILL.md', run: function () { openConnectorsPage('skills'); } },
      { cmd: '/mcp', label: 'MCP servers', hint: 'Connectors', run: function () { openConnectorsPage('connectors'); } },
      { cmd: '/terminal', label: 'Toggle Terminal', hint: 'Ctrl+`', run: function () { toggleTerminalDrawer(); } },
      { cmd: '/changes', label: 'Git changes', hint: 'Ctrl+Shift+D', run: function () { openSidePanelTab('changes'); } },
      { cmd: '/files', label: 'Workspace files', hint: 'Ctrl+Shift+F', run: function () { openSidePanelTab('files'); } },
      { cmd: '/search', label: 'Global search', hint: 'Ctrl+K', run: function () { openGlobalSearchPalette(); } },
      { cmd: '/clear', label: 'New chat', hint: 'Ctrl+N', run: function () { void createNewChat(); } }
    ];
    cmds.forEach(function (c) {
      if (!q || c.cmd.includes(q) || c.label.toLowerCase().includes(q)) {
        out.push(Object.assign({ group: 'Commands' }, c));
      }
    });
    return out;
  }

  function _pickSlashItem(item) {
    if (!item) return;
    closeSlashMenu();
    if (item.run) {
      if (els.prompt) { els.prompt.value = ''; autoSizePrompt(); updateComposerState(); }
      item.run();
    } else if (item.fill && els.prompt) {
      els.prompt.value = item.fill;
      autoSizePrompt();
      updateComposerState();
      els.prompt.focus();
      els.prompt.setSelectionRange(els.prompt.value.length, els.prompt.value.length);
    }
  }

  function renderSlashMenu(filter) {
    _slashItems = _buildSlashItems(filter);
    if (!_slashItems.length) { closeSlashMenu(); return; }
    if (_slashIdx >= _slashItems.length) _slashIdx = 0;
    if (!_slashMenuEl) {
      _slashMenuEl = el('div', { class: 'slash-menu', id: 'slashMenu', role: 'listbox', 'aria-label': 'Slash commands and skills' });
      var host = els.composerCard || els.composerShell;
      if (host) host.prepend(_slashMenuEl);
    }
    clear(_slashMenuEl);
    var lastGroup = '';
    _slashItems.forEach(function (it, idx) {
      if (it.group !== lastGroup) {
        lastGroup = it.group;
        _slashMenuEl.appendChild(el('div', { class: 'slash-group', text: it.group }));
      }
      var btn = el('button', {
        class: 'slash-item' + (idx === _slashIdx ? ' is-selected' : ''),
        type: 'button', role: 'option', 'aria-selected': String(idx === _slashIdx),
        onmousedown: function (e) { e.preventDefault(); _pickSlashItem(it); }
      },
        el('span', { class: 'slash-item-name', text: it.label }),
        el('span', { class: 'slash-item-hint mono', text: it.hint || it.cmd }));
      _slashMenuEl.appendChild(btn);
    });
  }

  function handleSlashCommand(text) {
    var trimmed = String(text || '').trim();
    if (!trimmed.startsWith('/')) return false;
    var cmd = trimmed.split(/\s+/)[0].toLowerCase();
    if (cmd === '/compact') {
      if (state.activeChatId && typeof runCompact === 'function') void runCompact(state.activeChatId, { fromSlash: true });
      else toast('Start or open a chat first before running /compact.', 'info', 'Compact');
      return true;
    }
    if (cmd === '/plugins') { openConnectorsPage('all'); return true; }
    if (cmd === '/skills') { openConnectorsPage('skills'); return true; }
    if (cmd === '/mcp') { openConnectorsPage('connectors'); return true; }
    if (cmd === '/terminal') { toggleTerminalDrawer(); return true; }
    if (cmd === '/changes') { openSidePanelTab('changes'); return true; }
    if (cmd === '/files') { openSidePanelTab('files'); return true; }
    if (cmd === '/search') { openGlobalSearchPalette(); return true; }
    if (cmd === '/clear') { void createNewChat(); return true; }
    // /research <topic> and /<skill-slug> <prompt> go to the backend!
    return false;
  }

  function bindSlashMenu() {
    var prompt = els.prompt || document.getElementById('prompt');
    if (!prompt) return;
    prompt.addEventListener('input', function () {
      var val = prompt.value || '';
      if (val.startsWith('/') && !val.includes('\n') && !/\s/.test(val)) {
        renderSlashMenu(val.slice(1));
      } else {
        closeSlashMenu();
      }
    });
    prompt.addEventListener('keydown', function (e) {
      if (!_slashMenuEl || !_slashItems.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        _slashIdx = (_slashIdx + 1) % _slashItems.length;
        renderSlashMenu((prompt.value || '').slice(1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        _slashIdx = (_slashIdx - 1 + _slashItems.length) % _slashItems.length;
        renderSlashMenu((prompt.value || '').slice(1));
      } else if (e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        var picked = _slashItems[_slashIdx];
        if (picked && els.prompt) {
          els.prompt.value = picked.fill || (picked.cmd + ' ');
          autoSizePrompt();
          updateComposerState();
          els.prompt.focus();
          els.prompt.setSelectionRange(els.prompt.value.length, els.prompt.value.length);
          closeSlashMenu();
        }
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        _pickSlashItem(_slashItems[_slashIdx]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeSlashMenu();
      }
    }, true);
    prompt.addEventListener('blur', function () {
      window.setTimeout(closeSlashMenu, 140);
    });
  }

  /* ---------- Global Search & Command Palette (Ctrl+K) ---------- */
  var _paletteEl = null;

  function closeGlobalSearchPalette() {
    if (_paletteEl) {
      _paletteEl.remove();
      _paletteEl = null;
    }
  }

  function openGlobalSearchPalette() {
    if (_paletteEl) { closeGlobalSearchPalette(); return; }
    var TABS = [
      { id: 'all', label: 'All' },
      { id: 'chats', label: 'Chats' },
      { id: 'code', label: 'Code' },
      { id: 'settings', label: 'Settings' },
      { id: 'connectors', label: 'Connectors' },
      { id: 'templates', label: 'Templates' }
    ];
    var SETTINGS_ITEMS = [
      { title: 'Offline AI & Local Models (Hugging Face .gguf / Ollama)', sub: 'Settings → AI providers', action: function () { openSettings('providers'); } },
      { title: 'Account & Sign-in', sub: 'Settings → Account', action: function () { openSettings('connection'); } },
      { title: 'Appearance & Theme (Dark / Light)', sub: 'Settings → Appearance', action: function () { openSettings('appearance'); } },
      { title: 'Notifications & Sounds', sub: 'Settings → Notifications', action: function () { openSettings('notifications'); } },
      { title: 'Permissions & Local Models / Agent', sub: 'Settings → Permissions', action: function () { openSettings('permissions'); } },
      { title: 'Plan Usage & Rate Limits', sub: 'Settings → Usage', action: function () { openSettings('usage'); } },
      { title: 'Persistent Memory (MEMORY.md)', sub: 'Settings → Memory', action: function () { openSettings('memory'); } },
      { title: 'Scheduled Automations', sub: 'Settings → Automations', action: function () { openSettings('automations'); } },
      { title: 'Open Built-in Terminal (Ctrl+`)', sub: 'Workspace shell', action: function () { setTerminalOpen(true); } },
      { title: 'Manage Connectors & 112 MCP Presets', sub: 'Connectors page', action: function () { openConnectorsPage(); } }
    ];

    var activeTab = 'all';
    var selectedIdx = 0;
    var items = [];

    var overlay = el('div', { class: 'palette-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Global search' });
    var modal = el('div', { class: 'palette-modal' });
    var input = el('input', { class: 'palette-input', type: 'search', placeholder: 'Search chats, code sessions, settings, connectors, templates…', autocomplete: 'off' });
    var closeBtn = el('button', { class: 'icon-button tiny', type: 'button', 'aria-label': 'Close search', onclick: closeGlobalSearchPalette }, iconEl('x'));
    var head = el('div', { class: 'palette-head' }, iconEl('search'), input, closeBtn);
    var tabsBar = el('div', { class: 'palette-tabs', role: 'tablist' });
    var list = el('div', { class: 'palette-list', role: 'listbox' });
    var foot = el('div', { class: 'palette-foot' },
      el('span', { text: 'Esc Close' }),
      el('span', { text: '← → Switch tab' }),
      el('span', { text: '↑ ↓ Move · Enter Open' })
    );
    modal.append(head, tabsBar, list, foot);
    overlay.appendChild(modal);
    overlay.addEventListener('pointerdown', function (e) { if (e.target === overlay) closeGlobalSearchPalette(); });

    var collect = function (query) {
      var q = String(query || '').trim().toLocaleLowerCase('en');
      var out = [];
      var match = function (s) { return !q || String(s || '').toLocaleLowerCase('en').includes(q); };

      if (activeTab === 'all' || activeTab === 'chats' || activeTab === 'code') {
        (state.chats || []).forEach(function (c) {
          var isCode = c.modality === 'code' || c.mode === 'agent';
          if (activeTab === 'code' && !isCode) return;
          var wsName = c.raw && c.raw.workspace ? baseName(c.raw.workspace) : '';
          if (match(c.title + ' ' + wsName + ' ' + (c.mode || ''))) {
            out.push({
              icon: isCode ? 'code' : 'message',
              title: c.title || 'Chat',
              sub: [wsName, c.mode, relativeTime(c.updated_at || c.created_at)].filter(Boolean).join(' · '),
              action: function () { void openChat(c.id); }
            });
          }
        });
      }
      if (activeTab === 'all' || activeTab === 'templates') {
        (typeof WELCOME_STARTERS !== 'undefined' ? WELCOME_STARTERS : []).forEach(function (s) {
          if (match(s.title + ' ' + s.tag + ' ' + s.prompt)) {
            out.push({
              icon: 'spark',
              title: s.title,
              sub: `Quick-start · ${s.tag}`,
              action: function () { void createNewChat().then(function () { return applyWelcomeStarter(s); }); }
            });
          }
        });
      }
      if (activeTab === 'all' || activeTab === 'settings') {
        SETTINGS_ITEMS.forEach(function (s) {
          if (match(s.title + ' ' + s.sub)) {
            out.push({ icon: 'settings', title: s.title, sub: s.sub, action: s.action });
          }
        });
      }
      if (activeTab === 'all' || activeTab === 'connectors') {
        var presets = (state.connectors && state.connectors.presets) || [];
        presets.slice(0, q ? 120 : 12).forEach(function (p) {
          if (match((p.name || '') + ' ' + (p.description || '') + ' ' + (p.category || ''))) {
            out.push({
              icon: 'plug',
              title: p.name || p.id,
              sub: `Connector · ${p.category || 'MCP'}`,
              action: function () { openConnectorsPage(); }
            });
          }
        });
      }
      return out.slice(0, 40);
    };

    var renderTabs = function () {
      clear(tabsBar);
      TABS.forEach(function (t) {
        var btn = el('button', {
          class: 'palette-tab' + (activeTab === t.id ? ' is-active' : ''),
          type: 'button', role: 'tab', 'aria-selected': String(activeTab === t.id),
          onclick: function () { activeTab = t.id; selectedIdx = 0; renderTabs(); renderList(); }
        }, el('span', { text: t.label }));
        tabsBar.appendChild(btn);
      });
    };

    var renderList = function () {
      items = collect(input.value);
      if (selectedIdx >= items.length) selectedIdx = Math.max(0, items.length - 1);
      clear(list);
      if (!items.length) {
        list.appendChild(el('div', { class: 'palette-empty', text: 'No matching chats, settings, or connectors.' }));
        return;
      }
      items.forEach(function (it, idx) {
        var row = el('button', {
          class: 'palette-item' + (idx === selectedIdx ? ' is-selected' : ''),
          type: 'button', role: 'option', 'aria-selected': String(idx === selectedIdx),
          onclick: function () { closeGlobalSearchPalette(); it.action(); }
        },
          iconEl(it.icon || 'search'),
          el('span', { class: 'palette-item-title', text: it.title }),
          el('span', { class: 'palette-item-sub', text: it.sub || '' })
        );
        list.appendChild(row);
      });
    };

    input.addEventListener('input', function () { selectedIdx = 0; renderList(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeGlobalSearchPalette(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); selectedIdx = Math.min(items.length - 1, selectedIdx + 1); renderList(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); selectedIdx = Math.max(0, selectedIdx - 1); renderList(); }
      else if (e.key === 'Enter' && items[selectedIdx]) { e.preventDefault(); var fn = items[selectedIdx].action; closeGlobalSearchPalette(); fn(); }
      else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !input.value) {
        e.preventDefault();
        var cur = TABS.findIndex(function (t) { return t.id === activeTab; });
        var next = (cur + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
        activeTab = TABS[next].id;
        selectedIdx = 0;
        renderTabs();
        renderList();
      }
    });

    renderTabs();
    renderList();
    document.body.appendChild(overlay);
    _paletteEl = overlay;
    window.setTimeout(function () { input.focus(); }, 20);
  }
