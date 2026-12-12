window.StatsScreen = (() => {
  let period = 'month'; // week | month | year | all

  const isInPeriod = (isoDate) => {
    if (!isoDate || period === 'all') return true;
    const now = new Date();
    const d = new Date(isoDate + 'T12:00:00');
    const diffDays = (now - d) / 86400000;
    if (period === 'week') return diffDays <= 7;
    if (period === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    if (period === 'year') return d.getFullYear() === now.getFullYear();
    return true;
  };

  const openLogActivityModal = (defaultType = 'deal') => {
    const { SEGMENTS, todayISO } = window.AppData;
    const titles = {
      call: 'Записать прозвоны',
      showing: 'Записать показ',
      deal: 'Закрыть сделку и комиссию',
    };

    window.App.openModal(
      titles[defaultType] || 'Добавить событие',
      `
      <form id="act-form">
        <div class="form-group">
          <label class="form-label">Тип события</label>
          <div class="segmented" style="margin-bottom:0" id="act-type-seg">
            <button type="button" class="seg-btn ${defaultType === 'call' ? 'active' : ''}" data-atype="call">Прозвоны</button>
            <button type="button" class="seg-btn ${defaultType === 'showing' ? 'active' : ''}" data-atype="showing">Показ</button>
            <button type="button" class="seg-btn ${defaultType === 'deal' ? 'active' : ''}" data-atype="deal">Сделка</button>
          </div>
          <input type="hidden" name="type" value="${defaultType}" />
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Сегмент</label>
            <select class="form-select" name="segment">
              ${SEGMENTS.map((s) => `<option value="${s.id}">${s.label}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Дата</label>
            <input class="form-input tabular" type="date" name="date" value="${todayISO(0)}" />
          </div>
        </div>

        <div class="form-group ${defaultType === 'deal' ? 'hidden' : ''}" id="act-count-grp">
          <label class="form-label">Количество</label>
          <input class="form-input tabular" type="number" name="count" value="1" min="1" max="500" />
        </div>

        <div class="form-group ${defaultType !== 'deal' ? 'hidden' : ''}" id="act-amount-grp">
          <label class="form-label">Комиссия (₽) *</label>
          <input class="form-input tabular" type="number" name="amount" placeholder="Например: 150000" min="0" step="1000" />
        </div>

        <div class="form-group">
          <label class="form-label">Описание / объект</label>
          <input class="form-input" name="title" placeholder="Например: Продажа 2-к на Ленинском" />
        </div>

        <button type="submit" class="btn btn-primary btn-full">Сохранить в статистику</button>
      </form>
    `,
      (root) => {
        const typeInp = root.querySelector('input[name="type"]');
        const amtGrp = root.querySelector('#act-amount-grp');
        const cntGrp = root.querySelector('#act-count-grp');

        root.querySelectorAll('[data-atype]').forEach((b) => {
          b.addEventListener('click', () => {
            window.TG.haptic('selection');
            root.querySelectorAll('[data-atype]').forEach((x) => x.classList.remove('active'));
            b.classList.add('active');
            const t = b.dataset.atype;
            typeInp.value = t;
            amtGrp.classList.toggle('hidden', t !== 'deal');
            cntGrp.classList.toggle('hidden', t === 'deal');
          });
        });

        root.querySelector('#act-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const type = String(fd.get('type'));
          const segment = String(fd.get('segment'));
          const date = String(fd.get('date') || todayISO(0));
          const count = type === 'deal' ? 1 : Math.max(1, Number(fd.get('count') || 1));
          const amount = type === 'deal' ? Math.max(0, Number(fd.get('amount') || 0)) : 0;
          const fallbackTitle = { call: `Прозвоны (${count})`, showing: 'Показ объекта', deal: 'Закрытая сделка' }[type];
          const title = String(fd.get('title') || '').trim() || fallbackTitle;

          window.App.mutate((st) => {
            st.activities.unshift({
              id: window.AppData.uid('act'),
              type,
              segment,
              date,
              title,
              count,
              amount,
            });
          });
          window.TG.haptic('success');
          window.App.closeModal();
          window.App.toast('Добавлено в статистику', 'success');
        });
      }
    );
  };

  const render = (state) => {
    const { formatMoney, formatShortDate, SEGMENTS, getSegment, todayISO, escapeHtml } = window.AppData;
    const allActs = state.activities || [];
    const acts = allActs.filter((a) => isInPeriod(a.date));

    const callsTotal = acts.filter((a) => a.type === 'call').reduce((s, a) => s + (Number(a.count) || 1), 0);
    const showingsTotal = acts.filter((a) => a.type === 'showing').reduce((s, a) => s + (Number(a.count) || 1), 0);
    const dealsTotal = acts.filter((a) => a.type === 'deal').reduce((s, a) => s + (Number(a.count) || 1), 0);
    const revenueTotal = acts.filter((a) => a.type === 'deal').reduce((s, a) => s + (Number(a.amount) || 0), 0);

    const goal = Number((state.settings && state.settings.monthlyGoal) || 350000);
    const goalPct = goal > 0 ? Math.min(100, Math.round((revenueTotal / goal) * 100)) : 0;
    const convShowToDeal = showingsTotal > 0 ? Math.round((dealsTotal / showingsTotal) * 100) : 0;
    const convCallToShow = callsTotal > 0 ? Math.round((showingsTotal / callsTotal) * 100) : 0;

    // Build last 7 days activity bars (calls + showings)
    const dayNames = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
    const last7 = [];
    for (let i = 6; i >= 0; i--) {
      const iso = todayISO(-i);
      const dObj = new Date(iso + 'T12:00:00');
      const val = allActs
        .filter((a) => a.date === iso && (a.type === 'call' || a.type === 'showing'))
        .reduce((s, a) => s + (Number(a.count) || 1), 0);
      last7.push({ iso, day: dayNames[dObj.getDay()], val });
    }
    const maxBar = Math.max(1, ...last7.map((x) => x.val));

    // Segment breakdown
    const segStats = SEGMENTS.map((seg) => {
      const segActs = acts.filter((a) => a.segment === seg.id);
      const rev = segActs.filter((a) => a.type === 'deal').reduce((s, a) => s + (Number(a.amount) || 0), 0);
      const totalEvents = segActs.reduce((s, a) => s + (Number(a.count) || 1), 0);
      return { seg, rev, totalEvents };
    }).filter((x) => x.totalEvents > 0 || x.rev > 0);
    const maxSegEvents = Math.max(1, ...segStats.map((x) => x.totalEvents));

    const periodLabels = { week: 'за 7 дней', month: 'за этот месяц', year: 'за год', all: 'за всё время' };
    const typeMeta = {
      call: { label: 'Звонки', cls: 'badge-accent' },
      showing: { label: 'Показ', cls: 'badge-amber' },
      deal: { label: 'Сделка', cls: 'badge-emerald' },
    };

    return `
      <div class="screen-head">
        <div>
          <h1 class="screen-title">Статистика</h1>
          <div class="screen-subtitle">Воронка, активность и доход</div>
        </div>
        <button class="btn btn-primary btn-sm" id="btn-stats-add-deal">
          ${window.Icons.plus(16)} Сделка
        </button>
      </div>

      <div class="segmented">
        <button class="seg-btn ${period === 'week' ? 'active' : ''}" data-st-per="week">Неделя</button>
        <button class="seg-btn ${period === 'month' ? 'active' : ''}" data-st-per="month">Месяц</button>
        <button class="seg-btn ${period === 'year' ? 'active' : ''}" data-st-per="year">Год</button>
        <button class="seg-btn ${period === 'all' ? 'active' : ''}" data-st-per="all">Всё</button>
      </div>

      <div class="hero-card">
        <div class="hero-top">
          <div>
            <div class="hero-label">Комиссия ${periodLabels[period]}</div>
            <div class="hero-value tabular">${formatMoney(revenueTotal)}</div>
          </div>
          <button class="hero-goal-btn" id="btn-edit-goal">
            ${window.Icons.target(13)} Цель
          </button>
        </div>
        <div class="hero-bar-track">
          <div class="hero-bar-fill" style="width:${goalPct}%"></div>
        </div>
        <div class="hero-foot tabular">
          <span>Выполнено ${goalPct}%</span>
          <span>Цель: ${formatMoney(goal)}</span>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top">
            <span>Прозвоны</span>
            <span class="kpi-dot" style="background:var(--accent-soft);color:var(--accent)">${window.Icons.phoneCall(15)}</span>
          </div>
          <div class="kpi-val tabular">${callsTotal}</div>
          <div class="kpi-sub">касаний ${periodLabels[period]}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span>Показы</span>
            <span class="kpi-dot" style="background:var(--amber-soft);color:var(--amber)">${window.Icons.eye(15)}</span>
          </div>
          <div class="kpi-val tabular">${showingsTotal}</div>
          <div class="kpi-sub">встреч на объектах</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span>Сделки</span>
            <span class="kpi-dot" style="background:var(--emerald-soft);color:var(--emerald)">${window.Icons.wallet(15)}</span>
          </div>
          <div class="kpi-val tabular">${dealsTotal}</div>
          <div class="kpi-sub">закрыто ${periodLabels[period]}</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span>Конверсия</span>
            <span class="kpi-dot" style="background:rgba(139,92,246,0.16);color:var(--violet)">${window.Icons.trendingUp(15)}</span>
          </div>
          <div class="kpi-val tabular">${convShowToDeal}%</div>
          <div class="kpi-sub">звонок→показ: ${convCallToShow}%</div>
        </div>
      </div>

      <div class="flex-row mt-12">
        <button class="btn btn-secondary btn-sm" style="flex:1" data-quick-log="call">${window.Icons.plus(14)} Звонки</button>
        <button class="btn btn-secondary btn-sm" style="flex:1" data-quick-log="showing">${window.Icons.plus(14)} Показ</button>
        <button class="btn btn-emerald btn-sm" style="flex:1" data-quick-log="deal">${window.Icons.plus(14)} Сделка</button>
      </div>

      <div class="card mt-12">
        <div class="flex-between">
          <div style="font-size:15px;font-weight:750">Активность за 7 дней</div>
          <span class="text-xs">звонки + показы</span>
        </div>
        <div class="chart-bars">
          ${last7
            .map((d) => {
              const hPct = d.val > 0 ? Math.max(12, Math.round((d.val / maxBar) * 100)) : 4;
              return `
                <div class="chart-col">
                  <div class="chart-val-lbl tabular">${d.val > 0 ? d.val : ''}</div>
                  <div class="chart-bar-wrap">
                    <div class="chart-bar-fill" style="height:${hPct}%;opacity:${d.val > 0 ? 1 : 0.25}"></div>
                  </div>
                  <div class="chart-day">${d.day}</div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      ${
        segStats.length
          ? `
          <div class="card mt-12">
            <div style="font-size:15px;font-weight:750;margin-bottom:12px">По сегментам</div>
            ${segStats
              .map(({ seg, rev, totalEvents }) => {
                const w = Math.max(8, Math.round((totalEvents / maxSegEvents) * 100));
                return `
                  <div class="seg-stat-row">
                    <span style="font-weight:600">${escapeHtml(seg.label)}</span>
                    <span class="tabular text-xs">${totalEvents} соб.${rev > 0 ? ' · ' + formatMoney(rev) : ''}</span>
                  </div>
                  <div class="seg-bar">
                    <div style="width:${w}%;background:${seg.color}"></div>
                  </div>
                `;
              })
              .join('')}
          </div>
        `
          : ''
      }

      <div class="card mt-12">
        <div class="flex-between mb-8">
          <div style="font-size:15px;font-weight:750">Последние записи</div>
          <span class="text-xs tabular">${acts.length}</span>
        </div>
        ${
          acts.length
            ? acts
                .slice(0, 12)
                .map((a) => {
                  const tm = typeMeta[a.type] || typeMeta.call;
                  const seg = getSegment(a.segment);
                  return `
                    <div class="feed-item">
                      <div style="min-width:0;flex:1">
                        <div class="flex-row" style="gap:6px;margin-bottom:3px">
                          <span class="badge ${tm.cls}">${tm.label}</span>
                          <span class="text-xs">${escapeHtml(seg.short)} · ${escapeHtml(formatShortDate(a.date))}</span>
                        </div>
                        <div style="font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(a.title)}</div>
                      </div>
                      <div class="flex-row" style="flex-shrink:0">
                        ${a.amount > 0 ? `<span class="tabular" style="font-weight:750;color:var(--emerald);font-size:13.5px">+${formatMoney(a.amount)}</span>` : a.count > 1 ? `<span class="badge tabular">×${a.count}</span>` : ''}
                        <button class="tiny-icon-btn" data-del-act="${a.id}" title="Удалить запись">${window.Icons.x(14)}</button>
                      </div>
                    </div>
                  `;
                })
                .join('')
            : '<div class="text-muted" style="padding:12px 0">За этот период записей пока нет</div>'
        }
      </div>
    `;
  };

  const bind = (container) => {
    container.querySelectorAll('[data-st-per]').forEach((b) => {
      b.addEventListener('click', () => {
        window.TG.haptic('selection');
        period = b.dataset.stPer;
        window.App.render();
      });
    });

    const addDeal = container.querySelector('#btn-stats-add-deal');
    if (addDeal) addDeal.addEventListener('click', () => openLogActivityModal('deal'));

    container.querySelectorAll('[data-quick-log]').forEach((b) => {
      b.addEventListener('click', () => openLogActivityModal(b.dataset.quickLog));
    });

    const editGoal = container.querySelector('#btn-edit-goal');
    if (editGoal) editGoal.addEventListener('click', () => window.SettingsModal.open('goal'));

    container.querySelectorAll('[data-del-act]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.delAct;
        window.TG.haptic('light');
        window.App.mutate((st) => {
          st.activities = st.activities.filter((x) => x.id !== id);
        });
      });
    });
  };

  return { render, bind };
})();
