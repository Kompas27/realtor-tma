window.AccessControl = (() => {
  const ADMIN_ID = '5615067947';
  const ADMIN_USERNAME = 'romankompas';
  const ACCESS_API_URL =
    'https://script.google.com/macros/s/AKfycbzsALssaAGd_9sbdWXc91E4iXshb29yyGLwGY_5yex62lVGnRU2K8DqXq6vsHFPE8qa/exec';

  const PUBLIC_PLANS = [
    { id: '30', title: '30 дней', price: '599 ₽', sub: 'Пробный месяц', badge: '' },
    { id: '90', title: '90 дней', price: '1 499 ₽', sub: '500 ₽ / мес', badge: 'Выгода 17%' },
    { id: '365', title: '1 год', price: '4 500 ₽', sub: '375 ₽ / мес', badge: 'Выгода 37%' },
  ];

  let accessState = {
    checked: false,
    allowed: false,
    isAdmin: false,
    plan: '',
    expiresAt: '',
    expired: false,
    revoked: false,
  };

  let selectedPlanId = '90';
  let adminUsersCache = [];
  let adminSearch = '';

  const getStatus = () => accessState;
  const isAdmin = () => Boolean(accessState.isAdmin);

  const apiCall = async (payload) => {
    if (!ACCESS_API_URL) {
      return { ok: false, error: 'Сервер доступов ещё не подключён' };
    }
    const user = window.TG.getUser();
    const body = {
      ...payload,
      initData: window.TG.getInitData(),
      uid: user.id,
      username: user.username,
      name: user.fullName,
    };

    const res = await fetch(ACCESS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };

  const checkAccess = async () => {
    const user = window.TG.getUser();
    const insideTg = window.TG.isInsideTelegram();

    // Локальный предпросмотр в браузере ПК (не в Telegram) — пускаем для удобства
    if (!insideTg) {
      accessState = {
        checked: true,
        allowed: true,
        isAdmin: true,
        plan: 'Локальный режим',
        expiresAt: 'Навсегда',
        expired: false,
        revoked: false,
      };
      return accessState;
    }

    // Администратор (Роман) — всегда мгновенный полный доступ
    if (user.id && String(user.id) === ADMIN_ID) {
      accessState = {
        checked: true,
        allowed: true,
        isAdmin: true,
        plan: 'Администратор',
        expiresAt: 'Навсегда',
        expired: false,
        revoked: false,
      };
      return accessState;
    }

    // Обычный пользователь в Telegram: если таблица доступов ещё не подключена — показываем заглушку
    if (!ACCESS_API_URL) {
      accessState = {
        checked: true,
        allowed: false,
        isAdmin: false,
        plan: '',
        expiresAt: '',
        expired: false,
        revoked: false,
      };
      return accessState;
    }

    try {
      const data = await apiCall({ action: 'check' });
      accessState = {
        checked: true,
        allowed: Boolean(data && data.allowed),
        isAdmin: Boolean(data && data.isAdmin),
        plan: (data && data.plan) || '',
        expiresAt: (data && data.expiresAt) || '',
        expired: Boolean(data && data.expired),
        revoked: Boolean(data && data.revoked),
      };
    } catch (_) {
      accessState = {
        checked: true,
        allowed: false,
        isAdmin: false,
        plan: '',
        expiresAt: '',
        expired: false,
        revoked: false,
      };
    }
    return accessState;
  };

  const formatExpiryRu = (iso) => {
    if (!iso || iso === 'Навсегда') return 'Навсегда';
    const p = String(iso).split('-');
    if (p.length !== 3) return iso;
    return `${p[2]}.${p[1]}.${p[0]}`;
  };

  const renderPaywall = (container, onRetry) => {
    const user = window.TG.getUser();
    const { escapeHtml } = window.AppData;
    const chosenPlan = PUBLIC_PLANS.find((p) => p.id === selectedPlanId) || PUBLIC_PLANS[1];

    const headline = accessState.expired
      ? 'Срок подписки истёк'
      : accessState.revoked
      ? 'Доступ приостановлен'
      : 'Закрытый доступ';

    const subtitle = accessState.expired
      ? `Доступ действовал до ${formatExpiryRu(accessState.expiresAt)}. Продлите подписку через @${ADMIN_USERNAME} — вся ваша база и заметки сохранены.`
      : `Для пользования приложением «Риелтор Pro» оформите доступ у @${ADMIN_USERNAME}.`;

    const buildContactUrl = () => {
      const msg = [
        `Привет! Хочу подключить доступ к «Риелтор Pro».`,
        `Тариф: ${chosenPlan.title} (${chosenPlan.price})`,
        user.id ? `Мой Telegram ID: ${user.id}` : '',
        user.username ? `Ник: @${user.username}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      return `https://t.me/${ADMIN_USERNAME}?text=${encodeURIComponent(msg)}`;
    };

    container.innerHTML = `
      <div class="paywall-wrap">
        <div class="paywall-hero">
          <div class="paywall-lock">${window.Icons.shieldCheck(26)}</div>
          <div class="badge badge-accent mb-8">Риелтор Pro</div>
          <h1 class="paywall-title">${escapeHtml(headline)}</h1>
          <p class="paywall-sub">${escapeHtml(subtitle)}</p>
        </div>

        <div class="card mb-12">
          <div class="paywall-feats">
            <div class="pw-feat"><span>✓</span> Прозвоны, план на день и календарь</div>
            <div class="pw-feat"><span>✓</span> Живые объявления (быстрый генератор + ИИ)</div>
            <div class="pw-feat"><span>✓</span> 6 чек-листов документов по всем сделкам</div>
            <div class="pw-feat"><span>✓</span> Статистика доходов и синхронизация в облаке ТГ</div>
          </div>
        </div>

        <div class="form-label" style="margin-bottom:8px">Выберите тариф</div>
        <div class="plan-list mb-12">
          ${PUBLIC_PLANS.map(
            (p) => `
            <button type="button" class="plan-card ${selectedPlanId === p.id ? 'selected' : ''}" data-pw-plan="${p.id}">
              <div style="text-align:left">
                <div class="flex-row" style="gap:6px">
                  <span class="plan-title">${escapeHtml(p.title)}</span>
                  ${p.badge ? `<span class="badge badge-emerald" style="font-size:10.5px">${escapeHtml(p.badge)}</span>` : ''}
                </div>
                <div class="text-xs" style="margin-top:2px">${escapeHtml(p.sub)}</div>
              </div>
              <div class="plan-price tabular">${escapeHtml(p.price)}</div>
            </button>
          `
          ).join('')}
        </div>

        <button type="button" class="btn btn-primary btn-full mb-12" id="pw-contact-btn" style="padding:14px 16px;font-size:15px">
          ${window.Icons.send(16)} Связаться с @${escapeHtml(ADMIN_USERNAME)}
        </button>

        <div class="card card-compact mb-12">
          <div class="flex-between">
            <div>
              <div class="text-xs">Ваш личный Telegram ID</div>
              <div class="tabular" style="font-weight:750;font-size:15px;margin-top:2px">${escapeHtml(user.id || 'Откройте в Telegram')}</div>
            </div>
            ${
              user.id
                ? `<button type="button" class="btn btn-secondary btn-sm" id="pw-copy-id">${window.Icons.copy(14)} Скопировать</button>`
                : ''
            }
          </div>
        </div>

        <button type="button" class="btn btn-secondary btn-full btn-sm" id="pw-recheck-btn">
          ${window.Icons.refresh(14)} Я уже оплатил — проверить доступ
        </button>
      </div>
    `;

    container.querySelectorAll('[data-pw-plan]').forEach((b) => {
      b.addEventListener('click', () => {
        window.TG.haptic('selection');
        selectedPlanId = b.dataset.pwPlan;
        renderPaywall(container, onRetry);
      });
    });

    const contactBtn = container.querySelector('#pw-contact-btn');
    if (contactBtn) {
      contactBtn.addEventListener('click', () => {
        window.TG.haptic('medium');
        window.TG.openExternal(buildContactUrl());
      });
    }

    const copyBtn = container.querySelector('#pw-copy-id');
    if (copyBtn && user.id) {
      copyBtn.addEventListener('click', async () => {
        if (await window.TG.copyText(user.id)) {
          window.App.toast('ID скопирован', 'success');
        }
      });
    }

    const recheckBtn = container.querySelector('#pw-recheck-btn');
    if (recheckBtn) {
      recheckBtn.addEventListener('click', async () => {
        window.TG.haptic('light');
        recheckBtn.disabled = true;
        recheckBtn.textContent = 'Проверяем доступ...';
        if (typeof onRetry === 'function') await onRetry();
      });
    }
  };

  // =========================================================
  // ЛИЧНАЯ АДМИН-ПАНЕЛЬ РОМАНА (видна только ID 5615067947)
  // =========================================================
  const openAdminPanel = () => {
    if (!isAdmin()) return;
    const { escapeHtml } = window.AppData;

    const renderBody = (loading = false) => {
      if (!ACCESS_API_URL) {
        return `
          <div class="info-box mb-12">
            <strong>Остался 1 шаг для включения контроля доступа:</strong><br/>
            1. Создайте Google Таблицу (<a href="https://sheets.new" target="_blank" rel="noopener">sheets.new</a>).<br/>
            2. В меню откройте <strong>Расширения → Apps Script</strong> и вставьте код из файла <code>access-apps-script.gs</code>.<br/>
            3. Разверните как Веб-приложение (доступ: Все) и пришлите ссылку — я сразу пропишу её сюда!
          </div>
          <div class="card card-compact">
            <div class="text-xs">Ваш Admin ID</div>
            <div class="tabular" style="font-weight:750;margin-top:2px">${ADMIN_ID} (@${ADMIN_USERNAME})</div>
            <div class="text-xs mt-8">Сейчас для всех остальных пользователей показывается экран-заглушка с тарифами.</div>
          </div>
        `;
      }

      const activeCnt = adminUsersCache.filter((u) => u.status === 'Активен').length;
      const q = adminSearch.trim().toLowerCase();
      const visibleUsers = adminUsersCache.filter((u) => {
        if (!q) return true;
        return `${u.uid} ${u.username} ${u.name} ${u.note}`.toLowerCase().includes(q);
      });

      const listHtml = loading
        ? '<div class="shimmer" style="height:120px"></div>'
        : visibleUsers.length
        ? visibleUsers
            .map((u) => {
              const stCls =
                u.status === 'Активен' ? 'badge-emerald' : u.status === 'Истёк' ? 'badge-amber' : 'badge-rose';
              const displayTitle = u.name || (u.username ? '@' + u.username : `ID ${u.uid}`);
              const subLine = [u.username ? '@' + u.username : '', u.uid ? `ID: ${u.uid}` : '', u.plan]
                .filter(Boolean)
                .join(' · ');

              return `
                <div class="card card-compact mb-8">
                  <div class="flex-between">
                    <div style="min-width:0">
                      <div style="font-weight:700;font-size:14.5px">${escapeHtml(displayTitle)}</div>
                      <div class="text-xs tabular" style="margin-top:2px">${escapeHtml(subLine)}</div>
                    </div>
                    <span class="badge ${stCls}">${escapeHtml(u.status)}</span>
                  </div>
                  <div class="flex-between mt-8">
                    <span class="text-xs tabular">До: <strong>${escapeHtml(formatExpiryRu(u.expiresAt))}</strong></span>
                    ${u.note ? `<span class="text-xs">${escapeHtml(u.note)}</span>` : ''}
                  </div>
                  <div class="flex-row mt-8">
                    <button type="button" class="btn btn-sm btn-emerald" style="flex:1" data-adm-ext="${u.row}">+30 дн</button>
                    <button type="button" class="btn btn-sm btn-secondary" style="flex:1" data-adm-tog="${u.row}" data-adm-act="${u.status === 'Активен' ? '0' : '1'}">
                      ${u.status === 'Активен' ? 'Отключить' : 'Включить'}
                    </button>
                    <button type="button" class="btn btn-sm btn-danger" data-adm-del="${u.row}" title="Удалить">${window.Icons.trash(14)}</button>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<div class="text-muted" style="text-align:center;padding:18px 0">Список доступов пока пуст</div>';

      return `
        <div class="kpi-grid mb-12" style="margin-top:0">
          <div class="kpi-card">
            <div class="kpi-top"><span>Активных</span></div>
            <div class="kpi-val tabular" style="color:var(--emerald)">${activeCnt}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-top"><span>Всего в базе</span></div>
            <div class="kpi-val tabular">${adminUsersCache.length}</div>
          </div>
        </div>

        <form id="admin-grant-form" class="card mb-12">
          <div style="font-size:15px;font-weight:750;margin-bottom:10px">Выдать доступ клиенту</div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Telegram ID или @ник *</label>
              <input class="form-input" name="target" required placeholder="123456789 или @user" />
            </div>
            <div class="form-group">
              <label class="form-label">Имя</label>
              <input class="form-input" name="clientName" placeholder="Иван" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Срок доступа</label>
            <div class="chip-grid" id="adm-dur-chips">
              <button type="button" class="chip" data-dur="7">7 дн · Тест</button>
              <button type="button" class="chip selected" data-dur="30">30 дн · 599 ₽</button>
              <button type="button" class="chip" data-dur="90">90 дн · 1 499 ₽</button>
              <button type="button" class="chip" data-dur="365">Год · 4 500 ₽</button>
              <button type="button" class="chip" data-dur="forever">Навсегда</button>
            </div>
            <input type="hidden" name="duration" value="30" />
          </div>

          <div class="form-group">
            <label class="form-label">Заметка (необязательно)</label>
            <input class="form-input" name="note" placeholder="Перевод Сбер, знакомый..." />
          </div>

          <button type="submit" class="btn btn-primary btn-full" id="adm-grant-btn">Выдать доступ</button>
        </form>

        <div class="flex-between mb-8">
          <div style="font-size:15px;font-weight:750">Пользователи</div>
          <button type="button" class="btn btn-secondary btn-sm" id="adm-refresh-btn">${window.Icons.refresh(14)} Обновить</button>
        </div>

        <div class="search-wrap">
          ${window.Icons.search(16)}
          <input type="search" class="search-input" id="adm-search" placeholder="Поиск по ID, нику, имени..." value="${escapeHtml(adminSearch)}" />
        </div>

        <div id="adm-users-list">${listHtml}</div>
      `;
    };

    const mount = (root, loading = false) => {
      const bodyEl = root.querySelector('.modal-body');
      if (!bodyEl) return;
      bodyEl.innerHTML = renderBody(loading);

      const grantForm = bodyEl.querySelector('#admin-grant-form');
      if (grantForm) {
        const durInput = grantForm.querySelector('input[name="duration"]');
        grantForm.querySelectorAll('#adm-dur-chips .chip').forEach((b) => {
          b.addEventListener('click', () => {
            window.TG.haptic('selection');
            grantForm.querySelectorAll('#adm-dur-chips .chip').forEach((x) => x.classList.remove('selected'));
            b.classList.add('selected');
            durInput.value = b.dataset.dur;
          });
        });

        grantForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = grantForm.querySelector('#adm-grant-btn');
          const fd = new FormData(grantForm);
          btn.disabled = true;
          btn.textContent = 'Сохраняем...';
          try {
            const res = await apiCall({
              action: 'grant',
              target: String(fd.get('target') || '').trim(),
              clientName: String(fd.get('clientName') || '').trim(),
              duration: String(fd.get('duration') || '30'),
              note: String(fd.get('note') || '').trim(),
            });
            if (!res.ok) throw new Error(res.error || 'Ошибка');
            window.TG.haptic('success');
            window.App.toast(`Доступ выдан (${formatExpiryRu(res.expiresAt)})`, 'success');
            await reloadUsers(root);
          } catch (err) {
            window.App.toast('Ошибка: ' + err.message, 'error');
            btn.disabled = false;
            btn.textContent = 'Выдать доступ';
          }
        });
      }

      const refBtn = bodyEl.querySelector('#adm-refresh-btn');
      if (refBtn) refBtn.addEventListener('click', () => reloadUsers(root));

      const searchInp = bodyEl.querySelector('#adm-search');
      if (searchInp) {
        searchInp.addEventListener('input', (e) => {
          adminSearch = e.target.value;
          const pos = e.target.selectionStart;
          mount(root, false);
          const fresh = root.querySelector('#adm-search');
          if (fresh) {
            fresh.focus();
            fresh.setSelectionRange(pos, pos);
          }
        });
      }

      bodyEl.querySelectorAll('[data-adm-ext]').forEach((b) => {
        b.addEventListener('click', async () => {
          b.disabled = true;
          try {
            const res = await apiCall({ action: 'extend', row: Number(b.dataset.admExt), days: 30 });
            if (!res.ok) throw new Error(res.error || 'Ошибка');
            window.TG.haptic('success');
            window.App.toast(`Продлено до ${formatExpiryRu(res.expiresAt)}`, 'success');
            await reloadUsers(root);
          } catch (err) {
            window.App.toast('Ошибка: ' + err.message, 'error');
            b.disabled = false;
          }
        });
      });

      bodyEl.querySelectorAll('[data-adm-tog]').forEach((b) => {
        b.addEventListener('click', async () => {
          b.disabled = true;
          const active = b.dataset.admAct === '1';
          try {
            const res = await apiCall({ action: 'toggle', row: Number(b.dataset.admTog), active });
            if (!res.ok) throw new Error(res.error || 'Ошибка');
            window.TG.haptic('success');
            window.App.toast(active ? 'Доступ включён' : 'Доступ отключён');
            await reloadUsers(root);
          } catch (err) {
            window.App.toast('Ошибка: ' + err.message, 'error');
            b.disabled = false;
          }
        });
      });

      bodyEl.querySelectorAll('[data-adm-del]').forEach((b) => {
        b.addEventListener('click', async () => {
          if (!confirm('Удалить этого пользователя из списка доступов?')) return;
          b.disabled = true;
          try {
            const res = await apiCall({ action: 'delete', row: Number(b.dataset.admDel) });
            if (!res.ok) throw new Error(res.error || 'Ошибка');
            window.TG.haptic('warning');
            window.App.toast('Пользователь удалён');
            await reloadUsers(root);
          } catch (err) {
            window.App.toast('Ошибка: ' + err.message, 'error');
            b.disabled = false;
          }
        });
      });
    };

    const reloadUsers = async (root) => {
      if (!ACCESS_API_URL) {
        mount(root, false);
        return;
      }
      mount(root, true);
      try {
        const res = await apiCall({ action: 'list' });
        if (res && res.ok && Array.isArray(res.users)) {
          adminUsersCache = res.users;
        }
      } catch (err) {
        window.App.toast('Не удалось загрузить список: ' + err.message, 'error');
      }
      mount(root, false);
    };

    window.App.openModal('Панель доступов (Админ)', '', (root) => {
      reloadUsers(root);
    });
  };

  return {
    ADMIN_ID,
    ADMIN_USERNAME,
    checkAccess,
    getStatus,
    isAdmin,
    formatExpiryRu,
    renderPaywall,
    openAdminPanel,
  };
})();
