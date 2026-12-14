window.CallsScreen = (() => {
  let filterMode = 'focus'; // focus | egrn | overdue | upcoming | all
  let searchQuery = '';

  const addHoursFromNow = (hours) => {
    const d = new Date();
    d.setMinutes(d.getMinutes() + Math.round(hours * 60));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return { date: `${y}-${m}-${day}`, time: `${hh}:${mm}` };
  };

  const formatPhoneSmart = (raw) => {
    let d = String(raw || '').replace(/\D/g, '');
    if (!d) return '';
    // Если начали вводить с 9 (например 918...) — автоматически подставляем 8 в начало
    if (d.startsWith('9')) d = '8' + d;
    else if (d.startsWith('7') && d.length >= 2) d = '8' + d.slice(1);
    d = d.slice(0, 11);

    let out = d[0];
    if (d.length > 1) out += ' ' + d.slice(1, 4);
    if (d.length > 4) out += ' ' + d.slice(4, 7);
    if (d.length > 7) out += '-' + d.slice(7, 9);
    if (d.length > 9) out += '-' + d.slice(9, 11);
    return out;
  };

  const getUrgency = (c) => {
    if (c.status === 'deal') return 'deal';
    if (c.status === 'paused') return 'paused';
    const today = window.AppData.todayISO(0);
    if (!c.nextCallDate) return 'upcoming';
    if (c.nextCallDate < today) return 'overdue';
    if (c.nextCallDate === today) return 'today';
    return 'upcoming';
  };

  const countUrgent = (calls) =>
    calls.filter((c) => {
      const u = getUrgency(c);
      return u === 'overdue' || u === 'today';
    }).length;

  const cleanPhone = (p) => String(p || '').replace(/[^\d+]/g, '');

  const openCalendarForContact = (c) => {
    const desc = [c.objectInfo, c.budget, c.phone].filter(Boolean).join(' · ');
    const opened = window.TG.openCalendarHelper({
      title: `Прозвон: ${c.name}`,
      date: c.nextCallDate || window.AppData.todayISO(0),
      time: c.nextCallTime || '10:00',
      description: desc,
    });
    if (opened) {
      window.App.toast('Открываю календарь...', 'success');
      return;
    }
    // Fallback for local file:// preview
    const dateStr = (c.nextCallDate || window.AppData.todayISO(0)).replace(/-/g, '');
    const timeRaw = (c.nextCallTime || '10:00').replace(':', '');
    const startDT = `${dateStr}T${timeRaw}00`;
    const hourNum = Number(timeRaw.slice(0, 2));
    const endHour = String(Math.min(23, hourNum + 1)).padStart(2, '0');
    const endDT = `${dateStr}T${endHour}${timeRaw.slice(2)}00`;
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Realtor Pro TMA//RU',
      'BEGIN:VEVENT',
      `UID:${c.id}@realtor-pro`,
      `DTSTART:${startDT}`,
      `DTEND:${endDT}`,
      `SUMMARY:Прозвон: ${c.name}`,
      `DESCRIPTION:${desc.replace(/\n/g, '\\n')}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT15M',
      'ACTION:DISPLAY',
      `DESCRIPTION:Позвонить ${c.name}`,
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `call-${c.id}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    window.App.toast('Файл календаря (.ics) скачан', 'success');
  };

  const render = (state) => {
    const { escapeHtml, formatShortDate, getStatus } = window.AppData;
    const calls = state.calls || [];

    const overdueCount = calls.filter((c) => getUrgency(c) === 'overdue').length;
    const focusCount = countUrgent(calls);
    const egrnCount = calls.filter((c) => c.status === 'egrn').length;
    const followupCount = calls.filter((c) => c.status === 'followup').length;
    const upcomingCount = calls.filter((c) => getUrgency(c) === 'upcoming').length;

    let filtered = calls.filter((c) => {
      const u = getUrgency(c);
      if (filterMode === 'focus' && u !== 'overdue' && u !== 'today') return false;
      if (filterMode === 'egrn' && c.status !== 'egrn') return false;
      if (filterMode === 'followup' && c.status !== 'followup') return false;
      if (filterMode === 'overdue' && u !== 'overdue') return false;
      if (filterMode === 'upcoming' && u !== 'upcoming') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${c.name} ${c.phone} ${c.objectInfo} ${c.budget}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const da = a.nextCallDate || '9999-99-99';
      const db = b.nextCallDate || '9999-99-99';
      if (da !== db) return da.localeCompare(db);
      return (a.nextCallTime || '23:59').localeCompare(b.nextCallTime || '23:59');
    });

    const cardsHtml = filtered.length
      ? filtered
          .map((c) => {
            const u = getUrgency(c);
            const st = getStatus(c.status);
            const dateBadgeCls =
              u === 'overdue' ? 'badge-rose' : u === 'today' ? 'badge-amber' : u === 'deal' ? 'badge-emerald' : 'badge-accent';
            const dateLabel =
              u === 'deal'
                ? 'Закрыта'
                : `${formatShortDate(c.nextCallDate)}${c.nextCallTime ? ' · ' + c.nextCallTime : ''}`;
            const lastNote = c.notes && c.notes.length ? c.notes[0].text : '';
            const showStatus = c.status && c.status !== 'new' && c.status !== 'active';

            return `
              <div class="card call-card urgency-${u}" data-open-call="${c.id}">
                <div class="call-card-head">
                  <div style="min-width:0">
                    <div class="call-name">${escapeHtml(c.name)}</div>
                    ${
                      c.phone || showStatus
                        ? `<div class="call-meta-row">
                            ${c.phone ? `<span class="text-xs tabular" style="color:var(--text-2);font-weight:550">${escapeHtml(c.phone)}</span>` : ''}
                            ${showStatus ? `<span class="badge" style="color:${st.color}">${escapeHtml(st.label)}</span>` : ''}
                          </div>`
                        : ''
                    }
                  </div>
                  <span class="call-date-pill ${dateBadgeCls} tabular">
                    ${window.Icons.clock(12)}
                    ${escapeHtml(dateLabel)}
                  </span>
                </div>

                ${c.objectInfo ? `<div class="call-desc">${escapeHtml(c.objectInfo)}</div>` : ''}
                ${c.budget ? `<div class="call-budget tabular">${escapeHtml(c.budget)}</div>` : ''}
                ${lastNote ? `<div class="text-xs mt-8" style="opacity:0.8">${escapeHtml(lastNote)}</div>` : ''}

                <div class="call-actions" data-stop-prop="1">
                  ${
                    c.phone
                      ? `<button type="button" class="btn btn-sm btn-emerald" data-tel-call="${c.id}">
                          ${window.Icons.phoneCall(14)} Позвонить
                        </button>`
                      : ''
                  }
                  <button type="button" class="btn btn-sm btn-primary" data-log-call="${c.id}">
                    ${window.Icons.check(14)} Итог
                  </button>
                  <button type="button" class="btn btn-sm btn-secondary" data-shift-call="${c.id}" title="Перенести на завтра">
                    +1 дн
                  </button>
                  <button type="button" class="btn btn-sm btn-secondary" data-ics-call="${c.id}" title="Добавить в календарь">
                    ${window.Icons.calendar(14)}
                  </button>
                </div>
              </div>
            `;
          })
          .join('')
      : `
        <div class="empty-state">
          <div class="empty-ico">${window.Icons.phoneCall(24)}</div>
          <div class="empty-title">${filterMode === 'focus' ? 'На сегодня все прозвоны закрыты' : 'Контактов пока нет'}</div>
          <div class="empty-sub">${
            filterMode === 'focus'
              ? 'Отличная работа! Можно посмотреть все контакты или добавить нового клиента.'
              : 'Добавьте клиента, чтобы не забыть дату следующего звонка.'
          }</div>
          <div class="flex-row" style="justify-content:center">
            ${filterMode !== 'all' ? `<button class="btn btn-secondary btn-sm" id="btn-show-all-calls">Показать все (${calls.length})</button>` : ''}
            <button class="btn btn-primary btn-sm" id="btn-empty-add-call">${window.Icons.plus(16)} Добавить контакт</button>
          </div>
        </div>
      `;

    return `
      <div class="screen-head">
        <div>
          <h1 class="screen-title">Прозвоны</h1>
          <div class="screen-subtitle">План звонков на день</div>
        </div>
        <button class="btn btn-primary btn-sm" id="btn-add-call">
          ${window.Icons.plus(16)} Новый
        </button>
      </div>

      <div class="scroll-row">
        <button class="pill ${filterMode === 'focus' ? 'active' : ''} ${overdueCount > 0 ? 'urgent' : ''}" data-call-filter="focus">
          Сегодня <span class="pill-count tabular">${focusCount}</span>
        </button>
        <button class="pill ${filterMode === 'egrn' ? 'active' : ''}" data-call-filter="egrn" ${egrnCount > 0 && filterMode !== 'egrn' ? 'style="border-color:rgba(6,182,212,0.45);color:#06B6D4"' : ''}>
          ЕГРН <span class="pill-count tabular">${egrnCount}</span>
        </button>
        <button class="pill ${filterMode === 'followup' ? 'active' : ''}" data-call-filter="followup" ${followupCount > 0 && filterMode !== 'followup' ? 'style="border-color:rgba(249,115,22,0.45);color:#F97316"' : ''}>
          Дожим <span class="pill-count tabular">${followupCount}</span>
        </button>
        <button class="pill ${filterMode === 'overdue' ? 'active' : ''} ${overdueCount > 0 ? 'urgent' : ''}" data-call-filter="overdue">
          Просрочено <span class="pill-count tabular">${overdueCount}</span>
        </button>
        <button class="pill ${filterMode === 'upcoming' ? 'active' : ''}" data-call-filter="upcoming">
          Позже <span class="pill-count tabular">${upcomingCount}</span>
        </button>
        <button class="pill ${filterMode === 'all' ? 'active' : ''}" data-call-filter="all">
          Все <span class="pill-count tabular">${calls.length}</span>
        </button>
      </div>

      <div class="search-wrap">
        ${window.Icons.search(17)}
        <input
          type="search"
          class="search-input"
          id="calls-search-input"
          placeholder="Поиск по имени, телефону, заметке..."
          value="${escapeHtml(searchQuery)}"
        />
      </div>

      <div class="calls-list">${cardsHtml}</div>
    `;
  };

  const openContactForm = (existing = null) => {
    const { SEGMENTS, ROLES, CALL_STATUSES, todayISO, escapeHtml } = window.AppData;
    const c = existing || {
      name: '',
      phone: '',
      role: 'seller', // 90% холодных звонков — продавцы
      segment: 'secondary',
      status: 'new',
      budget: '',
      objectInfo: '',
      nextCallDate: todayISO(0),
      nextCallTime: '',
    };
    const hasExtra = Boolean(existing && (c.budget || c.role !== 'seller' || (c.status !== 'new' && c.status !== 'egrn')));

    window.App.openModal(
      existing ? 'Редактировать контакт' : 'Новый контакт',
      `
      <form id="call-form">
        <div class="form-group">
          <label class="form-label">Имя *</label>
          <input class="form-input" name="name" required placeholder="Например: Сергей" value="${escapeHtml(c.name)}" />
        </div>
        <div class="form-group">
          <label class="form-label">Телефон (можно с 918... — 8 подставится сама)</label>
          <input class="form-input tabular" id="cf-phone" name="phone" type="tel" inputmode="tel" placeholder="8 918 000-00-00" value="${escapeHtml(c.phone)}" />
        </div>
        <div class="form-group">
          <label class="form-label">Когда позвонить</label>
          <div class="chip-grid mb-8" id="form-quick-dates">
            <button type="button" class="chip ${c.status === 'egrn' ? 'selected' : ''}" data-qegrn="1" style="border-color:rgba(6,182,212,0.45)">ЕГРН (+1 ч)</button>
            <button type="button" class="chip" data-qegrn="2" style="border-color:rgba(6,182,212,0.45)">ЕГРН (+2 ч)</button>
            <button type="button" class="chip ${c.status !== 'egrn' && c.nextCallDate === todayISO(0) ? 'selected' : ''}" data-qshift="0">Сегодня</button>
            <button type="button" class="chip ${c.status !== 'egrn' && c.nextCallDate === todayISO(1) ? 'selected' : ''}" data-qshift="1">Завтра</button>
            <button type="button" class="chip ${c.status !== 'egrn' && c.nextCallDate === todayISO(3) ? 'selected' : ''}" data-qshift="3">+3 дня</button>
            <button type="button" class="chip ${c.status !== 'egrn' && c.nextCallDate === todayISO(7) ? 'selected' : ''}" data-qshift="7">+Неделя</button>
          </div>
          <div id="egrn-hint" class="info-box mb-8 ${c.status === 'egrn' ? '' : 'hidden'}" style="padding:8px 11px;border-color:rgba(6,182,212,0.4);color:#06B6D4">
            Отмечено «Жду ЕГРН» — перезвон запланирован на <strong class="tabular" id="egrn-time-lbl">${escapeHtml(c.nextCallTime || '')}</strong>
          </div>
          <div class="form-row">
            <input class="form-input tabular" name="nextCallDate" type="date" value="${escapeHtml(c.nextCallDate)}" />
            <input class="form-input tabular" name="nextCallTime" type="time" value="${escapeHtml(c.nextCallTime || '')}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Объект / заметка</label>
          <textarea class="form-textarea" name="objectInfo" style="min-height:68px" placeholder="12,5 на руки, ул. Красная, ждём ЕГРН...">${escapeHtml(c.objectInfo)}</textarea>
        </div>

        <details class="extra-details mb-12" ${hasExtra ? 'open' : ''}>
          <summary class="extra-summary">Дополнительно (продавец, сегмент, бюджет)</summary>
          <div class="mt-12">
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Роль</label>
                <select class="form-select" name="role">
                  ${ROLES.map((r) => `<option value="${r.id}" ${c.role === r.id ? 'selected' : ''}>${r.label}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Сегмент</label>
                <select class="form-select" name="segment">
                  ${SEGMENTS.map((s) => `<option value="${s.id}" ${c.segment === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group" style="margin-bottom:0">
                <label class="form-label">Статус</label>
                <select class="form-select" name="status" id="cf-status">
                  ${CALL_STATUSES.map((s) => `<option value="${s.id}" ${c.status === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
                </select>
              </div>
              <div class="form-group" style="margin-bottom:0">
                <label class="form-label">Цена / Бюджет</label>
                <input class="form-input tabular" name="budget" placeholder="12 000 000 ₽" value="${escapeHtml(c.budget)}" />
              </div>
            </div>
          </div>
        </details>

        <button type="submit" class="btn btn-primary btn-full">
          ${existing ? 'Сохранить' : 'Добавить контакт'}
        </button>
      </form>
    `,
      (root) => {
        const dateInp = root.querySelector('input[name="nextCallDate"]');
        const timeInp = root.querySelector('input[name="nextCallTime"]');
        const statusSel = root.querySelector('#cf-status');
        const egrnHint = root.querySelector('#egrn-hint');
        const egrnLbl = root.querySelector('#egrn-time-lbl');
        const phoneInp = root.querySelector('#cf-phone');

        if (phoneInp) {
          phoneInp.addEventListener('input', () => {
            const raw = phoneInp.value;
            const formatted = formatPhoneSmart(raw);
            if (formatted !== raw) {
              phoneInp.value = formatted;
            }
          });
        }

        const clearChips = () => {
          root.querySelectorAll('#form-quick-dates .chip').forEach((b) => b.classList.remove('selected'));
        };

        root.querySelectorAll('#form-quick-dates [data-qegrn]').forEach((btn) => {
          btn.addEventListener('click', () => {
            window.TG.haptic('selection');
            clearChips();
            btn.classList.add('selected');
            const hrs = Number(btn.dataset.qegrn || 2);
            const target = addHoursFromNow(hrs);
            dateInp.value = target.date;
            timeInp.value = target.time;
            if (statusSel) statusSel.value = 'egrn';
            if (egrnLbl) egrnLbl.textContent = target.time;
            if (egrnHint) egrnHint.classList.remove('hidden');
          });
        });

        root.querySelectorAll('#form-quick-dates [data-qshift]').forEach((btn) => {
          btn.addEventListener('click', () => {
            window.TG.haptic('selection');
            clearChips();
            btn.classList.add('selected');
            dateInp.value = todayISO(Number(btn.dataset.qshift));
            if (statusSel && statusSel.value === 'egrn') statusSel.value = 'new';
            if (egrnHint) egrnHint.classList.add('hidden');
          });
        });

        root.querySelector('#call-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            name: String(fd.get('name') || '').trim(),
            phone: formatPhoneSmart(String(fd.get('phone') || '').trim()),
            segment: String(fd.get('segment') || 'secondary'),
            role: String(fd.get('role') || 'seller'),
            status: String(fd.get('status') || 'new'),
            budget: String(fd.get('budget') || '').trim(),
            objectInfo: String(fd.get('objectInfo') || '').trim(),
            nextCallDate: String(fd.get('nextCallDate') || ''),
            nextCallTime: String(fd.get('nextCallTime') || ''),
          };
          if (!payload.name) return;

          window.App.mutate((st) => {
            if (existing) {
              const target = st.calls.find((x) => x.id === existing.id);
              if (target) Object.assign(target, payload);
            } else {
              st.calls.unshift({
                id: window.AppData.uid('call'),
                ...payload,
                notes: [],
                createdAt: Date.now(),
              });
            }
          });
          window.TG.haptic('success');
          window.App.closeModal();
          window.App.toast(
            payload.status === 'egrn'
              ? `Сохранено: Жду ЕГРН (${payload.nextCallTime || 'сегодня'})`
              : existing
              ? 'Контакт обновлён'
              : 'Контакт добавлен',
            'success'
          );
        });
      }
    );
  };

  const openLogOutcomeModal = (callId) => {
    const st = window.App.getState();
    const c = st.calls.find((x) => x.id === callId);
    if (!c) return;
    const { todayISO, escapeHtml } = window.AppData;

    window.App.openModal(
      `Итог звонка: ${c.name}`,
      `
      <form id="log-outcome-form">
        <div class="form-group">
          <label class="form-label">Результат разговора</label>
          <div class="chip-grid" id="outcome-chips">
            <button type="button" class="chip" data-out="egrn" style="border-color:rgba(6,182,212,0.45)">Жду ЕГРН (+2 ч)</button>
            <button type="button" class="chip" data-out="followup" style="border-color:rgba(249,115,22,0.5)">Дожим (+7 дн)</button>
            <button type="button" class="chip selected" data-out="active">Дозвонился (в работе)</button>
            <button type="button" class="chip" data-out="showing">Назначен показ</button>
            <button type="button" class="chip" data-out="noanswer">Недозвон</button>
            <button type="button" class="chip" data-out="deposit">Задаток / Аванс</button>
            <button type="button" class="chip" data-out="deal">Сделка закрыта!</button>
            <button type="button" class="chip" data-out="paused">Отказ (закрыть)</button>
          </div>
          <input type="hidden" name="outcome" value="active" />
        </div>

        <div class="form-group hidden" id="objections-group">
          <label class="form-label" style="color:#F97316">Быстрые возражения (добавятся в комментарий)</label>
          <div class="chip-grid" id="objection-chips">
            <button type="button" class="chip" data-obj="Договор не хочет">Договор не хочет</button>
            <button type="button" class="chip" data-obj="Покупателя приведи">Покупателя приведи</button>
            <button type="button" class="chip" data-obj="Сам продаёт">Сам продаёт</button>
            <button type="button" class="chip" data-obj="Комиссию не хочет">Комиссию не хочет</button>
            <button type="button" class="chip" data-obj="Подумает / не сейчас">Подумает / не сейчас</button>
            <button type="button" class="chip" data-obj="Завышена цена">Завышена цена</button>
          </div>
        </div>

        <div class="form-group hidden" id="commission-group">
          <label class="form-label">Заработанная комиссия (₽) — пойдёт в статистику</label>
          <input class="form-input tabular" type="number" name="commission" placeholder="Например: 150000" min="0" step="1000" />
        </div>

        <div class="form-group" id="next-date-group">
          <label class="form-label">Следующий прозвон</label>
          <div class="chip-grid mb-8" id="quick-dates">
            <button type="button" class="chip" data-shift="1">Завтра</button>
            <button type="button" class="chip selected" data-shift="3">+3 дня</button>
            <button type="button" class="chip" data-shift="7">+Неделя</button>
            <button type="button" class="chip" data-shift="14">+2 недели</button>
          </div>
          <div class="form-row">
            <input class="form-input tabular" type="date" name="nextDate" value="${todayISO(3)}" />
            <input class="form-input tabular" type="time" name="nextTime" value="${escapeHtml(c.nextCallTime || '11:00')}" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Комментарий по итогам</label>
          <textarea class="form-textarea" name="note" placeholder="Что обсудили, возражения, следующие шаги..."></textarea>
        </div>

        <button type="submit" class="btn btn-primary btn-full">Сохранить и записать в статистику</button>
      </form>
    `,
      (root) => {
        const outInput = root.querySelector('input[name="outcome"]');
        const commGroup = root.querySelector('#commission-group');
        const objGroup = root.querySelector('#objections-group');
        const nextDateGroup = root.querySelector('#next-date-group');
        const dateInput = root.querySelector('input[name="nextDate"]');
        const timeInput = root.querySelector('input[name="nextTime"]');
        const noteArea = root.querySelector('textarea[name="note"]');

        const selectQuickDateChip = (shiftVal) => {
          root.querySelectorAll('#quick-dates .chip').forEach((b) => {
            b.classList.toggle('selected', b.dataset.shift === String(shiftVal));
          });
        };

        root.querySelectorAll('#outcome-chips .chip').forEach((btn) => {
          btn.addEventListener('click', () => {
            window.TG.haptic('selection');
            root.querySelectorAll('#outcome-chips .chip').forEach((b) => b.classList.remove('selected'));
            btn.classList.add('selected');
            const val = btn.dataset.out;
            outInput.value = val;
            commGroup.classList.toggle('hidden', val !== 'deal');
            if (objGroup) objGroup.classList.toggle('hidden', val !== 'followup');
            nextDateGroup.classList.toggle('hidden', val === 'deal' || val === 'paused');
            if (val === 'noanswer') {
              dateInput.value = todayISO(1);
              selectQuickDateChip(1);
            }
            if (val === 'followup') {
              dateInput.value = todayISO(7);
              selectQuickDateChip(7);
            }
            if (val === 'egrn') {
              const t = addHoursFromNow(2);
              dateInput.value = t.date;
              if (timeInput) timeInput.value = t.time;
              selectQuickDateChip(-1);
            }
          });
        });

        root.querySelectorAll('#objection-chips .chip').forEach((btn) => {
          btn.addEventListener('click', () => {
            window.TG.haptic('selection');
            btn.classList.toggle('selected');
            const phrase = btn.dataset.obj;
            const current = (noteArea.value || '').trim();
            const parts = current ? current.split(/,\s*/).filter(Boolean) : [];
            if (btn.classList.contains('selected')) {
              if (!parts.includes(phrase)) parts.push(phrase);
            } else {
              const idx = parts.indexOf(phrase);
              if (idx !== -1) parts.splice(idx, 1);
            }
            noteArea.value = parts.join(', ');
          });
        });

        root.querySelectorAll('#quick-dates .chip').forEach((btn) => {
          btn.addEventListener('click', () => {
            window.TG.haptic('selection');
            root.querySelectorAll('#quick-dates .chip').forEach((b) => b.classList.remove('selected'));
            btn.classList.add('selected');
            dateInput.value = todayISO(Number(btn.dataset.shift));
          });
        });

        root.querySelector('#log-outcome-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const out = String(fd.get('outcome'));
          const noteText = String(fd.get('note') || '').trim();
          const nextDate = String(fd.get('nextDate') || '');
          const nextTime = String(fd.get('nextTime') || '');
          const commission = Number(fd.get('commission') || 0);

          const outcomeLabels = {
            egrn: 'Жду ЕГРН',
            followup: 'Дожим (+7 дн)',
            active: 'Дозвонился',
            showing: 'Назначен показ',
            noanswer: 'Недозвон',
            deposit: 'Задаток / Аванс',
            deal: 'Сделка закрыта',
            paused: 'Отказ / Пауза',
          };

          window.App.mutate((state) => {
            const target = state.calls.find((x) => x.id === callId);
            if (!target) return;
            if (out !== 'noanswer') target.status = out;
            if (out !== 'deal' && out !== 'paused') {
              target.nextCallDate = nextDate;
              target.nextCallTime = nextTime;
            }
            target.notes = target.notes || [];
            target.notes.unshift({
              id: window.AppData.uid('n'),
              date: todayISO(0),
              outcome: outcomeLabels[out] || 'Звонок',
              text: noteText || outcomeLabels[out],
            });

            // Auto-log to Statistics!
            state.activities.unshift({
              id: window.AppData.uid('act'),
              type: 'call',
              segment: target.segment,
              date: todayISO(0),
              title: `Звонок: ${target.name} (${outcomeLabels[out]})`,
              count: 1,
              amount: 0,
            });

            if (out === 'showing') {
              state.activities.unshift({
                id: window.AppData.uid('act'),
                type: 'showing',
                segment: target.segment,
                date: todayISO(0),
                title: `Показ: ${target.name}`,
                count: 1,
                amount: 0,
              });
            }
            if (out === 'deal') {
              state.activities.unshift({
                id: window.AppData.uid('act'),
                type: 'deal',
                segment: target.segment,
                date: todayISO(0),
                title: `Сделка: ${target.name}`,
                count: 1,
                amount: commission,
              });
            }
          });

          window.TG.haptic('success');
          window.App.closeModal();
          window.App.toast(out === 'deal' ? 'Поздравляем со сделкой! Добавлено в статистику' : 'Итог сохранён', 'success');
        });
      }
    );
  };

  const openDetailModal = (callId) => {
    const c = window.App.getState().calls.find((x) => x.id === callId);
    if (!c) return;
    const { escapeHtml, formatShortDate, getSegment, getRole, getStatus } = window.AppData;
    const seg = getSegment(c.segment);
    const role = getRole(c.role);
    const st = getStatus(c.status);
    const normPhone = window.TG.normalizePhoneForDial(c.phone);
    const waDigits = normPhone.replace(/^\+/, '');

    window.App.openModal(
      c.name,
      `
      <div class="call-meta-row mb-12">
        <span class="badge" style="color:${seg.color};background:${seg.color}20">${escapeHtml(seg.label)}</span>
        <span class="badge">${escapeHtml(role.label)}</span>
        <span class="badge" style="color:${st.color}">${escapeHtml(st.label)}</span>
      </div>

      ${c.budget ? `<div class="call-budget tabular mb-8" style="font-size:18px">${escapeHtml(c.budget)}</div>` : ''}
      ${c.objectInfo ? `<div class="info-box mb-12">${escapeHtml(c.objectInfo)}</div>` : ''}

      <div class="card card-compact mb-12">
        <div class="flex-between">
          <div>
            <div class="text-xs">Следующий прозвон</div>
            <div class="tabular" style="font-weight:700;margin-top:2px">
              ${escapeHtml(formatShortDate(c.nextCallDate))} ${c.nextCallTime ? 'в ' + escapeHtml(c.nextCallTime) : ''}
            </div>
          </div>
          <button class="btn btn-sm btn-secondary" id="det-ics">${window.Icons.calendar(14)} В календарь</button>
        </div>
      </div>

      <div class="flex-row mb-12" style="flex-wrap:wrap">
        ${
          c.phone
            ? `<button type="button" class="btn btn-emerald btn-sm" style="flex:1" id="det-dial">${window.Icons.phoneCall(15)} Позвонить</button>`
            : ''
        }
        ${
          waDigits.length >= 10
            ? `<button type="button" class="btn btn-secondary btn-sm" style="flex:1" id="det-tg">${window.Icons.send(15)} Telegram</button>`
            : ''
        }
        ${
          waDigits.length >= 10
            ? `<button type="button" class="btn btn-secondary btn-sm" style="flex:1" id="det-wa">${window.Icons.message(15)} WhatsApp</button>`
            : ''
        }
        ${
          waDigits.length >= 10
            ? `<button type="button" class="btn btn-secondary btn-sm" style="flex:1;border-color:rgba(99,102,241,0.35);color:var(--accent)" id="det-max">${window.Icons.message(15)} MAX</button>`
            : ''
        }
      </div>

      <div class="flex-row mb-16">
        <button class="btn btn-primary btn-sm" style="flex:1" id="det-log">${window.Icons.check(15)} Отметить звонок</button>
        <button class="btn btn-secondary btn-sm" id="det-edit">${window.Icons.edit(15)} Изменить</button>
        <button class="btn btn-danger btn-sm" id="det-del">${window.Icons.trash(15)}</button>
      </div>

      <div class="form-label">История касаний (${(c.notes || []).length})</div>
      ${
        (c.notes || []).length
          ? c.notes
              .map(
                (n) => `
              <div class="note-item">
                <div class="note-meta">
                  <span style="font-weight:650;color:var(--accent)">${escapeHtml(n.outcome || 'Заметка')}</span>
                  <span class="tabular">${escapeHtml(formatShortDate(n.date))}</span>
                </div>
                <div class="note-text">${escapeHtml(n.text)}</div>
              </div>
            `
              )
              .join('')
          : '<div class="text-muted">Заметок пока нет</div>'
      }
    `,
      (root) => {
        const icsBtn = root.querySelector('#det-ics');
        if (icsBtn) icsBtn.addEventListener('click', () => openCalendarForContact(c));
        const dialBtn = root.querySelector('#det-dial');
        if (dialBtn) {
          dialBtn.addEventListener('click', () => {
            window.TG.dialPhone(c.phone, c.name);
          });
        }
        const maxBtn = root.querySelector('#det-max');
        if (maxBtn) {
          maxBtn.addEventListener('click', async () => {
            const p = await window.TG.openMaxApp(c.phone);
            window.App.toast(`Номер ${p || ''} скопирован — вставьте в поиск MAX`, 'success');
          });
        }
        const waBtn = root.querySelector('#det-wa');
        if (waBtn) waBtn.addEventListener('click', () => window.TG.openExternal(`https://wa.me/${waDigits}`));
        const tgBtn = root.querySelector('#det-tg');
        if (tgBtn) tgBtn.addEventListener('click', () => window.TG.openExternal(`https://t.me/+${waDigits}`));
        root.querySelector('#det-log').addEventListener('click', () => openLogOutcomeModal(c.id));
        root.querySelector('#det-edit').addEventListener('click', () => openContactForm(c));
        root.querySelector('#det-del').addEventListener('click', () => {
          if (!confirm(`Удалить контакт «${c.name}»?`)) return;
          window.App.mutate((state) => {
            state.calls = state.calls.filter((x) => x.id !== c.id);
          });
          window.TG.haptic('warning');
          window.App.closeModal();
          window.App.toast('Контакт удалён');
        });
      }
    );
  };

  const bind = (container) => {
    const addBtn = container.querySelector('#btn-add-call');
    if (addBtn) addBtn.addEventListener('click', () => openContactForm(null));

    const emptyAdd = container.querySelector('#btn-empty-add-call');
    if (emptyAdd) emptyAdd.addEventListener('click', () => openContactForm(null));

    const showAll = container.querySelector('#btn-show-all-calls');
    if (showAll) {
      showAll.addEventListener('click', () => {
        filterMode = 'all';
        window.App.render();
      });
    }

    container.querySelectorAll('[data-call-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.TG.haptic('selection');
        filterMode = btn.dataset.callFilter;
        window.App.render();
      });
    });

    const search = container.querySelector('#calls-search-input');
    if (search) {
      search.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        const pos = e.target.selectionStart;
        window.App.render();
        const fresh = document.querySelector('#calls-search-input');
        if (fresh) {
          fresh.focus();
          fresh.setSelectionRange(pos, pos);
        }
      });
    }

    container.querySelectorAll('[data-stop-prop]').forEach((el) => {
      el.addEventListener('click', (e) => e.stopPropagation());
    });

    container.querySelectorAll('[data-open-call]').forEach((card) => {
      card.addEventListener('click', () => {
        window.TG.haptic('light');
        openDetailModal(card.dataset.openCall);
      });
    });

    container.querySelectorAll('[data-tel-call]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = window.App.getState().calls.find((x) => x.id === btn.dataset.telCall);
        if (c && c.phone) {
          window.TG.dialPhone(c.phone, c.name);
        }
      });
    });

    container.querySelectorAll('[data-log-call]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.TG.haptic('light');
        openLogOutcomeModal(btn.dataset.logCall);
      });
    });

    container.querySelectorAll('[data-shift-call]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.shiftCall;
        window.App.mutate((st) => {
          const item = st.calls.find((x) => x.id === id);
          if (!item) return;
          const today = window.AppData.todayISO(0);
          const base =
            item.nextCallDate && item.nextCallDate > today
              ? new Date(item.nextCallDate + 'T12:00:00')
              : new Date();
          base.setDate(base.getDate() + 1);
          const y = base.getFullYear();
          const m = String(base.getMonth() + 1).padStart(2, '0');
          const d = String(base.getDate()).padStart(2, '0');
          item.nextCallDate = `${y}-${m}-${d}`;
        });
        window.TG.haptic('success');
        window.App.toast('Перенесено на +1 день', 'success');
      });
    });

    container.querySelectorAll('[data-ics-call]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = window.App.getState().calls.find((x) => x.id === btn.dataset.icsCall);
        if (c) openCalendarForContact(c);
      });
    });
  };

  return { render, bind, countUrgent };
})();
