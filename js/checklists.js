window.ChecklistsScreen = (() => {
  let activeSubTab = 'my'; // my | templates
  let openedChecklistId = null;

  const getProgress = (chk) => {
    const total = (chk.items || []).length;
    const done = (chk.items || []).filter((i) => i.done).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  };

  const openCreateFromTemplate = (tpl = null) => {
    const { SEGMENTS, escapeHtml } = window.AppData;
    const defaultTitle = tpl ? tpl.title : '';
    const defaultSeg = tpl ? tpl.segment : 'secondary';

    window.App.openModal(
      tpl ? `Чек-лист: ${tpl.title}` : 'Новый пустой чек-лист',
      `
      <form id="new-chk-form">
        <div class="form-group">
          <label class="form-label">Название объекта или клиента *</label>
          <input class="form-input" name="title" required placeholder="Например: 2-к ул. Мира 14 (Иванов)" value="${escapeHtml(defaultTitle ? defaultTitle + ' — ' : '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">Сегмент</label>
          <select class="form-select" name="segment">
            ${SEGMENTS.map((s) => `<option value="${s.id}" ${defaultSeg === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
          </select>
        </div>
        ${
          tpl
            ? `<div class="info-box mb-12">Будет добавлено <strong>${tpl.items.length} пунктов</strong> из шаблона «${escapeHtml(tpl.title)}». Вы сможете добавлять и удалять любые пункты.</div>`
            : `<div class="form-group">
                <label class="form-label">Пункты (каждый с новой строки)</label>
                <textarea class="form-textarea" name="rawItems" placeholder="Паспорт собственника\nВыписка ЕГРН\nСогласие супруга"></textarea>
              </div>`
        }
        <button type="submit" class="btn btn-primary btn-full">Создать чек-лист</button>
      </form>
    `,
      (root) => {
        const input = root.querySelector('input[name="title"]');
        if (input) {
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length);
        }
        root.querySelector('#new-chk-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const title = String(fd.get('title') || '').trim();
          const segment = String(fd.get('segment') || 'secondary');
          if (!title) return;

          const itemsSource = tpl
            ? tpl.items
            : String(fd.get('rawItems') || '')
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean);

          const newId = window.AppData.uid('chk');
          window.App.mutate((st) => {
            st.checklists.unshift({
              id: newId,
              title,
              segment,
              templateId: tpl ? tpl.id : null,
              createdAt: Date.now(),
              items: itemsSource.map((text) => ({
                id: window.AppData.uid('item'),
                text,
                done: false,
                note: '',
              })),
            });
          });
          openedChecklistId = newId;
          activeSubTab = 'my';
          window.TG.haptic('success');
          window.App.closeModal();
          window.App.toast('Чек-лист создан', 'success');
        });
      }
    );
  };

  const openNoteModal = (chkId, itemId) => {
    const chk = window.App.getState().checklists.find((x) => x.id === chkId);
    const item = chk && chk.items.find((i) => i.id === itemId);
    if (!item) return;
    const { escapeHtml } = window.AppData;

    window.App.openModal(
      'Заметка по документу',
      `
      <div class="info-box mb-12">${escapeHtml(item.text)}</div>
      <form id="item-note-form">
        <div class="form-group">
          <label class="form-label">Комментарий / срок готовности</label>
          <input class="form-input" name="note" placeholder="Например: заказали в МФЦ, будет 18-го" value="${escapeHtml(item.note || '')}" />
        </div>
        <button type="submit" class="btn btn-primary btn-full">Сохранить заметку</button>
      </form>
    `,
      (root) => {
        root.querySelector('#item-note-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const note = String(new FormData(e.target).get('note') || '').trim();
          window.App.mutate((st) => {
            const c = st.checklists.find((x) => x.id === chkId);
            const it = c && c.items.find((i) => i.id === itemId);
            if (it) it.note = note;
          });
          window.TG.haptic('success');
          window.App.closeModal();
        });
      }
    );
  };

  const renderDetail = (chk) => {
    const { escapeHtml, getSegment } = window.AppData;
    const seg = getSegment(chk.segment);
    const { total, done, pct } = getProgress(chk);
    const remaining = chk.items.filter((i) => !i.done);

    return `
      <div class="flex-between mb-12">
        <button class="btn btn-secondary btn-sm" id="chk-back">
          ${window.Icons.chevronLeft(16)} Назад
        </button>
        <button class="btn btn-danger btn-sm" id="chk-delete" title="Удалить чек-лист">
          ${window.Icons.trash(15)} Удалить
        </button>
      </div>

      <div class="card mb-12">
        <div class="flex-between">
          <span class="badge" style="color:${seg.color};background:${seg.color}20">${escapeHtml(seg.label)}</span>
          <span class="badge ${pct === 100 ? 'badge-emerald' : 'badge-accent'} tabular">${done} из ${total} (${pct}%)</span>
        </div>
        <h2 style="margin:10px 0 4px;font-size:18px;font-weight:800;line-height:1.25">${escapeHtml(chk.title)}</h2>
        <div class="progress-track">
          <div class="progress-fill ${pct === 100 ? 'complete' : ''}" style="width:${pct}%"></div>
        </div>
        <div class="flex-row mt-12" style="flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" style="flex:1" id="chk-share-missing">
            ${window.Icons.send(14)} ${remaining.length ? `В ТГ (${remaining.length})` : 'В ТГ: готово'}
          </button>
          <button class="btn btn-secondary btn-sm" style="color:var(--accent);border-color:rgba(99,102,241,0.35)" id="chk-share-max">
            ${window.Icons.message(14)} В MAX
          </button>
          <button class="btn btn-secondary btn-sm" id="chk-copy-missing" title="Скопировать список">
            ${window.Icons.copy(14)}
          </button>
        </div>
      </div>

      <div id="chk-items-list">
        ${chk.items
          .map(
            (item) => `
            <div class="check-row ${item.done ? 'done' : ''}" data-toggle-item="${item.id}">
              <div class="check-box">${window.Icons.check(15)}</div>
              <div class="check-body">
                <div class="check-text">${escapeHtml(item.text)}</div>
                ${item.note ? `<div class="check-note">📝 ${escapeHtml(item.note)}</div>` : ''}
              </div>
              <div class="check-row-actions" data-stop-prop="1">
                <button class="tiny-icon-btn" data-note-item="${item.id}" title="Заметка">${window.Icons.edit(14)}</button>
                <button class="tiny-icon-btn" data-del-item="${item.id}" title="Удалить пункт">${window.Icons.x(14)}</button>
              </div>
            </div>
          `
          )
          .join('')}
      </div>

      <form id="add-chk-item-form" class="card card-compact mt-12">
        <div class="flex-row">
          <input class="form-input" id="new-item-input" placeholder="Добавить свой документ / пункт..." style="padding:9px 12px" />
          <button type="submit" class="btn btn-primary btn-sm" style="padding:10px 13px">${window.Icons.plus(16)}</button>
        </div>
      </form>
    `;
  };

  const buildShareMessage = (chk) => {
    const remaining = chk.items.filter((i) => !i.done);
    if (!remaining.length) {
      return `✅ По объекту «${chk.title}» собраны все документы (${chk.items.length} из ${chk.items.length}). Готовы к сделке!`;
    }
    return [
      `📋 Документы к сделке: ${chk.title}`,
      `Осталось подготовить (${remaining.length}):`,
      '',
      ...remaining.map((it, idx) => `${idx + 1}. ${it.text}${it.note ? ` (${it.note})` : ''}`),
      '',
      'Если появятся вопросы по любому пункту — напишите мне!',
    ].join('\n');
  };

  const render = (state) => {
    const { escapeHtml, getSegment, CHECKLIST_TEMPLATES } = window.AppData;
    const checklists = state.checklists || [];

    if (openedChecklistId) {
      const found = checklists.find((c) => c.id === openedChecklistId);
      if (found) return renderDetail(found);
      openedChecklistId = null;
    }

    const myHtml = checklists.length
      ? checklists
          .map((chk) => {
            const seg = getSegment(chk.segment);
            const { total, done, pct } = getProgress(chk);
            return `
              <div class="card" style="cursor:pointer" data-open-chk="${chk.id}">
                <div class="flex-between">
                  <span class="badge" style="color:${seg.color};background:${seg.color}20">${escapeHtml(seg.short)}</span>
                  <span class="badge ${pct === 100 ? 'badge-emerald' : 'badge-accent'} tabular">${done}/${total} · ${pct}%</span>
                </div>
                <div class="flex-between mt-8">
                  <div style="font-size:15.5px;font-weight:750">${escapeHtml(chk.title)}</div>
                  <span style="color:var(--text-3)">${window.Icons.chevronRight(18)}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill ${pct === 100 ? 'complete' : ''}" style="width:${pct}%"></div>
                </div>
              </div>
            `;
          })
          .join('')
      : `
        <div class="empty-state">
          <div class="empty-ico">${window.Icons.shieldCheck(24)}</div>
          <div class="empty-title">Нет активных чек-листов</div>
          <div class="empty-sub">Выберите готовый шаблон под ваш тип сделки (вторичка, ипотека, новостройка, аренда, загородка или коммерция).</div>
          <button class="btn btn-primary btn-sm" id="btn-go-templates">Открыть шаблоны</button>
        </div>
      `;

    const templatesHtml = CHECKLIST_TEMPLATES.map((tpl) => {
      const seg = getSegment(tpl.segment);
      return `
        <div class="card">
          <div class="flex-between">
            <span class="badge" style="color:${seg.color};background:${seg.color}20">${escapeHtml(seg.label)}</span>
            <span class="text-xs tabular">${tpl.items.length} пунктов</span>
          </div>
          <div style="font-size:16px;font-weight:750;margin-top:8px">${escapeHtml(tpl.title)}</div>
          <div class="text-muted mt-8" style="margin-top:3px">${escapeHtml(tpl.subtitle)}</div>
          <div class="flex-row mt-12">
            <button class="btn btn-primary btn-sm" style="flex:1" data-use-tpl="${tpl.id}">
              ${window.Icons.plus(15)} Создать по шаблону
            </button>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="screen-head">
        <div>
          <h1 class="screen-title">Документы</h1>
          <div class="screen-subtitle">Чек-листы проверки по всем сделкам</div>
        </div>
        <button class="btn btn-primary btn-sm" id="btn-new-empty-chk">
          ${window.Icons.plus(16)} Свой
        </button>
      </div>

      <div class="segmented">
        <button class="seg-btn ${activeSubTab === 'my' ? 'active' : ''}" data-chk-tab="my">
          Мои объекты <span class="pill-count tabular">${checklists.length}</span>
        </button>
        <button class="seg-btn ${activeSubTab === 'templates' ? 'active' : ''}" data-chk-tab="templates">
          Шаблоны <span class="pill-count tabular">${CHECKLIST_TEMPLATES.length}</span>
        </button>
      </div>

      ${activeSubTab === 'my' ? myHtml : templatesHtml}
    `;
  };

  const bind = (container) => {
    const newEmpty = container.querySelector('#btn-new-empty-chk');
    if (newEmpty) newEmpty.addEventListener('click', () => openCreateFromTemplate(null));

    const goTpl = container.querySelector('#btn-go-templates');
    if (goTpl) {
      goTpl.addEventListener('click', () => {
        activeSubTab = 'templates';
        window.App.render();
      });
    }

    container.querySelectorAll('[data-chk-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        window.TG.haptic('selection');
        activeSubTab = b.dataset.chkTab;
        window.App.render();
      });
    });

    container.querySelectorAll('[data-open-chk]').forEach((card) => {
      card.addEventListener('click', () => {
        window.TG.haptic('light');
        openedChecklistId = card.dataset.openChk;
        window.App.render();
      });
    });

    container.querySelectorAll('[data-use-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tpl = window.AppData.CHECKLIST_TEMPLATES.find((t) => t.id === btn.dataset.useTpl);
        if (tpl) openCreateFromTemplate(tpl);
      });
    });

    // Detail screen bindings
    const backBtn = container.querySelector('#chk-back');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        window.TG.haptic('light');
        openedChecklistId = null;
        window.App.render();
      });
    }

    const delChk = container.querySelector('#chk-delete');
    if (delChk) {
      delChk.addEventListener('click', () => {
        if (!confirm('Удалить этот чек-лист?')) return;
        const targetId = openedChecklistId;
        openedChecklistId = null;
        window.App.mutate((st) => {
          st.checklists = st.checklists.filter((c) => c.id !== targetId);
        });
        window.TG.haptic('warning');
        window.App.toast('Чек-лист удалён');
      });
    }

    const shareMissing = container.querySelector('#chk-share-missing');
    if (shareMissing) {
      shareMissing.addEventListener('click', () => {
        const chk = window.App.getState().checklists.find((c) => c.id === openedChecklistId);
        if (chk) window.TG.shareText(buildShareMessage(chk));
      });
    }

    const shareMax = container.querySelector('#chk-share-max');
    if (shareMax) {
      shareMax.addEventListener('click', () => {
        const chk = window.App.getState().checklists.find((c) => c.id === openedChecklistId);
        if (chk) {
          window.TG.shareToMax(buildShareMessage(chk));
          window.App.toast('Список скопирован и открывается MAX', 'success');
        }
      });
    }

    const copyMissing = container.querySelector('#chk-copy-missing');
    if (copyMissing) {
      copyMissing.addEventListener('click', async () => {
        const chk = window.App.getState().checklists.find((c) => c.id === openedChecklistId);
        if (chk && (await window.TG.copyText(buildShareMessage(chk)))) {
          window.App.toast('Список документов скопирован', 'success');
        }
      });
    }

    container.querySelectorAll('[data-stop-prop]').forEach((el) => {
      el.addEventListener('click', (e) => e.stopPropagation());
    });

    container.querySelectorAll('[data-toggle-item]').forEach((row) => {
      row.addEventListener('click', () => {
        const itemId = row.dataset.toggleItem;
        window.TG.haptic('selection');
        window.App.mutate((st) => {
          const chk = st.checklists.find((c) => c.id === openedChecklistId);
          const item = chk && chk.items.find((i) => i.id === itemId);
          if (item) item.done = !item.done;
        });
      });
    });

    container.querySelectorAll('[data-note-item]').forEach((btn) => {
      btn.addEventListener('click', () => openNoteModal(openedChecklistId, btn.dataset.noteItem));
    });

    container.querySelectorAll('[data-del-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const itemId = btn.dataset.delItem;
        window.TG.haptic('light');
        window.App.mutate((st) => {
          const chk = st.checklists.find((c) => c.id === openedChecklistId);
          if (chk) chk.items = chk.items.filter((i) => i.id !== itemId);
        });
      });
    });

    const addItemForm = container.querySelector('#add-chk-item-form');
    if (addItemForm) {
      addItemForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = container.querySelector('#new-item-input');
        const text = inp ? inp.value.trim() : '';
        if (!text) return;
        window.App.mutate((st) => {
          const chk = st.checklists.find((c) => c.id === openedChecklistId);
          if (chk) {
            chk.items.push({ id: window.AppData.uid('item'), text, done: false, note: '' });
          }
        });
        window.TG.haptic('success');
      });
    }
  };

  return { render, bind };
})();
