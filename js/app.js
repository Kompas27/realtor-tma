window.App = (() => {
  let state = window.AppData.createDefaultState();
  let activeTab = 'calls'; // calls | ads | checklists | stats

  const getState = () => state;

  const resolveTheme = () => {
    const pref = state.settings && state.settings.theme ? state.settings.theme : 'auto';
    if (pref === 'dark' || pref === 'light') return pref;
    return window.TG.getPreferredTheme();
  };

  const applyTheme = () => {
    const theme = resolveTheme();
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B0F19' : '#F2F5FA');
    window.TG.applyChromeColors(theme);
    const btn = document.getElementById('btn-theme-toggle');
    if (btn) btn.innerHTML = theme === 'dark' ? window.Icons.sun(18) : window.Icons.moon(18);
  };

  const toast = (message, type = 'default') => {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    const icon = type === 'success' ? window.Icons.check(15) : type === 'error' ? window.Icons.alert(15) : '';
    el.innerHTML = `${icon}<span>${window.AppData.escapeHtml(message)}</span>`;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2600);
  };

  const openModal = (title, bodyHtml, onMount) => {
    const backdrop = document.getElementById('modal-root');
    if (!backdrop) return;
    backdrop.innerHTML = `
      <div class="modal-sheet" role="dialog" aria-modal="true">
        <div class="modal-handle"></div>
        <div class="modal-header">
          <h3 class="modal-title">${window.AppData.escapeHtml(title)}</h3>
          <button class="icon-btn" id="modal-close-btn" style="width:32px;height:32px;border-radius:10px" aria-label="Закрыть">
            ${window.Icons.x(17)}
          </button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
      </div>
    `;
    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');

    const closeBtn = backdrop.querySelector('#modal-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    backdrop.onclick = (e) => {
      if (e.target === backdrop) closeModal();
    };
    if (typeof onMount === 'function') onMount(backdrop);
  };

  const closeModal = () => {
    const backdrop = document.getElementById('modal-root');
    if (!backdrop) return;
    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.innerHTML = '';
  };

  const updateBadges = () => {
    const badge = document.getElementById('calls-badge');
    if (!badge) return;
    const cnt = window.CallsScreen.countUrgent(state.calls || []);
    if (cnt > 0) {
      badge.textContent = cnt > 99 ? '99+' : String(cnt);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  };

  const renderDemoBanner = () => {
    const slot = document.getElementById('demo-banner-slot');
    if (!slot) return;
    if (!state.isDemo) {
      slot.innerHTML = '';
      return;
    }
    slot.innerHTML = `
      <div class="demo-banner">
        <span>Показаны примеры для знакомства</span>
        <button class="demo-banner-btn" id="btn-clear-demo">Очистить</button>
      </div>
    `;
    const btn = slot.querySelector('#btn-clear-demo');
    if (btn) {
      btn.addEventListener('click', () => {
        clearWorkspaceData();
        toast('Демо-данные очищены — можно работать!', 'success');
      });
    }
  };

  const render = () => {
    const root = document.getElementById('screen-root');
    if (!root) return;

    renderDemoBanner();
    updateBadges();

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    });

    const screens = {
      calls: window.CallsScreen,
      ads: window.AdsScreen,
      checklists: window.ChecklistsScreen,
      stats: window.StatsScreen,
    };
    const current = screens[activeTab] || window.CallsScreen;
    root.innerHTML = current.render(state);
    current.bind(root);
  };

  const mutate = (fn) => {
    fn(state);
    if (state.isDemo) state.isDemo = false;
    window.StorageEngine.save(state);
    render();
  };

  const replaceState = (newState) => {
    const def = window.AppData.createDefaultState();
    state = {
      ...def,
      ...newState,
      isDemo: false,
      settings: { ...def.settings, ...(newState.settings || {}) },
    };
    window.StorageEngine.save(state);
    applyTheme();
    render();
  };

  const clearWorkspaceData = () => {
    state.calls = [];
    state.checklists = [];
    state.activities = [];
    state.adsHistory = [];
    state.isDemo = false;
    window.StorageEngine.save(state);
    render();
  };

  const switchTab = (tab) => {
    if (activeTab === tab) return;
    window.TG.haptic('selection');
    activeTab = tab;
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const mountChrome = () => {
    const user = window.TG.getUser();
    const greet = document.getElementById('header-greeting');
    if (greet) greet.textContent = user.name ? `Привет, ${user.name}` : 'Личный кабинет';

    document.getElementById('nav-ico-calls').innerHTML = window.Icons.phoneCall(20);
    document.getElementById('nav-ico-ads').innerHTML = window.Icons.sparkles(20);
    document.getElementById('nav-ico-checklists').innerHTML = window.Icons.checkSquare(20);
    document.getElementById('nav-ico-stats').innerHTML = window.Icons.barChart(20);
    document.getElementById('btn-settings').innerHTML = window.Icons.settings(18);
    const adminBtn = document.getElementById('btn-admin');
    if (adminBtn) {
      adminBtn.innerHTML = window.Icons.shieldCheck(18);
      adminBtn.addEventListener('click', () => {
        window.TG.haptic('light');
        window.AccessControl.openAdminPanel();
      });
    }

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('btn-settings').addEventListener('click', () => {
      window.TG.haptic('light');
      window.SettingsModal.open();
    });

    document.getElementById('btn-theme-toggle').addEventListener('click', () => {
      window.TG.haptic('light');
      const cur = resolveTheme();
      state.settings.theme = cur === 'dark' ? 'light' : 'dark';
      window.StorageEngine.save(state);
      applyTheme();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });
  };

  const enterAppOrPaywall = async () => {
    const root = document.getElementById('screen-root');
    const nav = document.querySelector('.bottom-nav');
    const settingsBtn = document.getElementById('btn-settings');
    const adminBtn = document.getElementById('btn-admin');
    const demoSlot = document.getElementById('demo-banner-slot');

    if (root) {
      root.innerHTML = `<div class="card" style="margin-top:24px"><div class="shimmer" style="height:180px"></div></div>`;
    }

    const access = await window.AccessControl.checkAccess();

    if (!access.allowed) {
      if (nav) nav.classList.add('hidden');
      if (settingsBtn) settingsBtn.classList.add('hidden');
      if (adminBtn) adminBtn.classList.add('hidden');
      if (demoSlot) demoSlot.innerHTML = '';
      if (root) {
        window.AccessControl.renderPaywall(root, async () => {
          const again = await window.AccessControl.checkAccess();
          if (again.allowed) {
            await enterAppOrPaywall();
            toast('Доступ подтверждён!', 'success');
          } else {
            window.AccessControl.renderPaywall(root, enterAppOrPaywall);
            toast('Доступ пока не активирован', 'error');
          }
        });
      }
      return;
    }

    if (nav) nav.classList.remove('hidden');
    if (settingsBtn) settingsBtn.classList.remove('hidden');
    if (adminBtn) adminBtn.classList.toggle('hidden', !access.isAdmin);

    state = await window.StorageEngine.load(window.AppData.createDefaultState());
    applyTheme();
    render();
  };

  const bootstrap = async () => {
    mountChrome();
    applyTheme();
    window.TG.init(resolveTheme());
    await enterAppOrPaywall();
  };

  document.addEventListener('DOMContentLoaded', bootstrap);

  return {
    getState,
    mutate,
    replaceState,
    clearWorkspaceData,
    render,
    applyTheme,
    openModal,
    closeModal,
    toast,
    switchTab,
  };
})();
