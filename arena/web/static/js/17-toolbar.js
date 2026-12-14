  /* ---------------------------------------------------------------------- */
  /* Toolbar layout: chat tabs and the Agent integration panel              */
  /* Only function declarations here: boot() runs before this part is       */
  /* reached, and declarations are hoisted while let/const are not.         */
  /* ---------------------------------------------------------------------- */
  function railChip(chat) {
    const active = String(state.activeChatId) === String(chat.id);
    const running = chatIsGenerating(chat.id);
    return el('button', {
      class: `rail-chip${active ? ' is-active' : ''}${running ? ' is-running' : ''}`,
      type: 'button',
      title: chat.title,
      'data-chat-open': chat.id,
      'aria-current': active ? 'page' : false,
      text: chat.title
    });
  }

  // Newest chat sits right of "New chat", the next one left of it, and so on.
  // The full history stays in the drawer, so only a handful are drawn here.
  function renderRailChats() {
    if (!els.railLeft || !els.railRight) return;
    const left = [];
    const right = [];
    (state.chats || []).slice(0, 8).forEach((chat, index) => {
      if (index % 2 === 0) right.push(railChip(chat));
      else left.unshift(railChip(chat));
    });
    els.railLeft.replaceChildren(...left);
    els.railRight.replaceChildren(...right);
  }

  function setAgentPanelOpen(open) {
    if (!els.agentPanel) return;
    els.agentPanel.hidden = !open;
    els.agentIntegrationButton?.setAttribute('aria-expanded', String(Boolean(open)));
  }

  // The permission mode and Workspace Sync live inside the panel, so the
  // button has to show their state while the panel is closed.
  function syncAgentButton() {
    const button = els.agentIntegrationButton;
    if (!button) return;
    const bypass = state.permissionMode === 'bypassPermissions';
    const sync = Boolean(els.workspaceSyncToggle?.checked);
    const gateway = Boolean(els.gatewayChip && !els.gatewayChip.hidden);
    button.classList.toggle('is-danger', bypass);
    button.classList.toggle('is-on', sync || gateway);
    button.title = bypass ? 'Agent integration: permission bypass is ON'
      : gateway ? 'Agent integration: Gateway is on'
        : sync ? 'Agent integration: Workspace Sync is on'
          : 'Folder, permissions, Workspace Sync and connectors';
  }

  // Sleek rounded composer layout: chat input + mode/model/send stay clean
  // inside the rounded box; folder, Git branch, permissions and Workspace Sync
  // sit in a compact bar cleanly outside underneath (never crowding the input).
  function unfoldAgentChips() {
    const left = document.getElementById('composerMetaLeft');
    const right = document.getElementById('composerMetaRight');
    const bar = document.querySelector('.composer-toolbar');
    const spacer = bar?.querySelector('.toolbar-spacer');
    if (left && right) {
      ['workspaceButton', 'gitBranchChip'].forEach((id) => {
        const node = document.getElementById(id);
        if (node) left.appendChild(node);
      });
      ['permissionButton', 'workspaceSyncChip', 'gatewayChip'].forEach((id) => {
        const node = document.getElementById(id);
        if (node) right.appendChild(node);
      });
      if (!document.getElementById('composerTerminalChip')) {
        const termBtn = el('button', {
          class: 'composer-chip composer-term-chip',
          type: 'button',
          id: 'composerTerminalChip',
          'data-action': 'terminal-toggle',
          'data-tip': 'Open built-in Terminal (Ctrl+`)',
          'data-tip-side': 'top',
          'aria-label': 'Built-in Terminal'
        }, iconEl('terminal'), el('span', { class: 'chip-label', text: 'Terminal' }));
        left.appendChild(termBtn);
      }
    } else if (bar && spacer) {
      ['workspaceButton', 'gitBranchChip', 'permissionButton', 'workspaceSyncChip', 'gatewayChip'].forEach((id) => {
        const node = document.getElementById(id);
        if (node) bar.insertBefore(node, spacer);
      });
    }
    if (els.agentIntegrationButton) els.agentIntegrationButton.hidden = true;
    if (els.agentPanel) els.agentPanel.hidden = true;
    const tips = {
      attachButton: 'Attach files or images',
      workspaceButton: 'Folder the agent and Workspace Sync work in',
      permissionButton: 'What the agent may do without asking',
      workspaceSyncChip: 'Let the model read and edit files in your folder',
      gatewayChip: 'Agent Gateway is on',
      modeButton: 'Mode: Battle, Side by Side, Direct, Agent',
      modalityButton: 'Type of work: text, code, image, web search',
      sendButton: 'Send (Enter)',
      stopButton: 'Stop (Esc)'
    };
    Object.entries(tips).forEach(([id, tip]) => {
      const node = document.getElementById(id);
      if (!node) return;
      node.setAttribute('data-tip', tip);
      node.setAttribute('data-tip-side', 'top');
      node.removeAttribute('title');
    });
    // Header and sidebar icon buttons: the design's tooltip instead of the slow native one.
    document.querySelectorAll('.topbar .icon-button[title], .sidebar-account .icon-button[title]').forEach((node) => {
      node.setAttribute('data-tip', node.getAttribute('title'));
      node.removeAttribute('title');
    });
  }

  function bindToolbarEvents() {
    unfoldAgentChips();
    els.agentIntegrationButton?.addEventListener('click', () => {
      setAgentPanelOpen(Boolean(els.agentPanel?.hidden));
    });
    els.agentPanelClose?.addEventListener('click', () => setAgentPanelOpen(false));
    document.addEventListener('pointerdown', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      // Menus, dialogs and toasts opened from here are not "outside".
      if (target.closest('#popoverRoot, #modalRoot, #toastRoot')) return;
      if (els.agentPanel && !els.agentPanel.hidden
        && !target.closest('#agentPanel, #agentIntegrationButton')) setAgentPanelOpen(false);
      if (els.app?.classList.contains('mobile-sidebar-open')
        && !target.closest('#sidebar, #mobileMenuBtn')) closeMobileSidebar();
    }, true);
    els.gatewayChip && new MutationObserver(syncAgentButton)
      .observe(els.gatewayChip, { attributes: true, attributeFilter: ['hidden'] });
  }
