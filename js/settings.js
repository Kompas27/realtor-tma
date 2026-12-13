window.SettingsModal = (() => {
  const open = (focusSection = '') => {
    const state = window.App.getState();
    const s = state.settings;
    const { AI_PROVIDERS, getAiProvider, escapeHtml } = window.AppData;
    const isCloud = window.TG.hasCloudStorage();
    const stInfo = window.StorageEngine.getStats(state);
    const kb = (stInfo.bytes / 1024).toFixed(1);
    const acc = window.AccessControl ? window.AccessControl.getStatus() : null;
    const accExpiry = acc && window.AccessControl ? window.AccessControl.formatExpiryRu(acc.expiresAt) : '';
    let selectedProvId = s.aiProvider || 'pollinations';
    const activeProv = getAiProvider(selectedProvId);

    const renderProviderDetails = (prov, curModel, curUrl) => {
      const modelHtml =
        prov.models && prov.models.length
          ? `
            <select class="form-select" name="aiModel" id="cfg-ai-model">
              ${prov.models.map((m) => `<option value="${m.id}" ${curModel === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('')}
            </select>
          `
          : `<input class="form-input" name="aiModel" id="cfg-ai-model" placeholder="Например: gpt-4o-mini" value="${escapeHtml(curModel || prov.defaultModel)}" />`;

      const customUrlHtml =
        prov.id === 'custom'
          ? `
            <div class="form-group">
              <label class="form-label">Endpoint URL (chat/completions)</label>
              <input class="form-input" name="aiBaseUrl" placeholder="https://api.proxyapi.ru/openai/v1/chat/completions" value="${escapeHtml(curUrl || '')}" />
            </div>
          `
          : `<input type="hidden" name="aiBaseUrl" value="${escapeHtml(prov.baseUrl)}" />`;

      return `
        <div class="info-box mb-12" id="cfg-prov-steps">${prov.steps}</div>
        ${customUrlHtml}
        <div class="form-group">
          <label class="form-label">API-ключ (${escapeHtml(prov.keyHint)})</label>
          <input class="form-input" type="password" name="aiApiKey" id="cfg-ai-key" placeholder="${escapeHtml(prov.keyHint)}" value="${escapeHtml(s.aiApiKey || '')}" autocomplete="off" />
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label">Модель</label>
          ${modelHtml}
        </div>
      `;
    };

    window.App.openModal(
      'Настройки',
      `
      ${
        acc && acc.allowed
          ? `<div class="card card-compact mb-12">
              <div class="flex-between">
                <div class="flex-row">
                  <span style="color:var(--accent)">${window.Icons.shieldCheck(18)}</span>
                  <div>
                    <div style="font-size:13.5px;font-weight:700">${escapeHtml(acc.plan || 'Подписка активна')}</div>
                    <div class="text-xs tabular">Доступ: ${escapeHtml(accExpiry || 'Активен')}</div>
                  </div>
                </div>
                ${acc.isAdmin ? `<button type="button" class="btn btn-sm btn-secondary" id="cfg-open-admin">Доступы</button>` : ''}
              </div>
            </div>`
          : ''
      }
      <div class="card card-compact mb-12">
        <div class="flex-between">
          <div class="flex-row">
            <span style="color:${isCloud ? 'var(--emerald)' : 'var(--accent)'}">${window.Icons.cloud(18)}</span>
            <div>
              <div style="font-size:13.5px;font-weight:700">${isCloud ? 'Telegram CloudStorage активен' : 'Локальное хранилище браузера'}</div>
              <div class="text-xs tabular">${
                isCloud
                  ? `Синхронизация чанками: ${stInfo.chunks} ключ(а) · ${kb} КБ`
                  : `Объём базы: ${kb} КБ (${stInfo.chunks} чанк(а) для ТГ-облака)`
              }</div>
            </div>
          </div>
        </div>
      </div>

      <form id="settings-form">
        <div class="card mb-12">
          <div style="font-size:15px;font-weight:750;margin-bottom:10px">ИИ для объявлений</div>

          <div class="form-group">
            <label class="form-label">Провайдер</label>
            <select class="form-select" name="aiProvider" id="cfg-ai-provider">
              ${AI_PROVIDERS.map((p) => `<option value="${p.id}" ${activeProv.id === p.id ? 'selected' : ''}>${escapeHtml(p.label)}</option>`).join('')}
            </select>
          </div>

          <div id="cfg-prov-body">
            ${renderProviderDetails(activeProv, s.aiModel || activeProv.defaultModel, s.aiBaseUrl)}
          </div>
        </div>

        <div class="card mb-12">
          <div style="font-size:15px;font-weight:750;margin-bottom:10px">Цель и оформление</div>
          <div class="form-group">
            <label class="form-label">Финансовая цель на месяц (₽)</label>
            <input class="form-input tabular" type="number" name="monthlyGoal" id="cfg-goal" min="10000" step="10000" value="${Number(s.monthlyGoal || 350000)}" />
          </div>
          <div class="form-group" style="margin-bottom:0">
            <label class="form-label">Тема интерфейса</label>
            <select class="form-select" name="theme">
              <option value="auto" ${s.theme === 'auto' ? 'selected' : ''}>Авто (как в Telegram)</option>
              <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>Тёмная</option>
              <option value="light" ${s.theme === 'light' ? 'selected' : ''}>Светлая</option>
            </select>
          </div>
        </div>

        <button type="submit" class="btn btn-primary btn-full mb-12">Сохранить настройки</button>
      </form>

      <div class="card">
        <div style="font-size:15px;font-weight:750;margin-bottom:10px">Резервная копия и данные</div>
        <div class="flex-row mb-8" style="flex-wrap:wrap">
          <button type="button" class="btn btn-secondary btn-sm" style="flex:1" id="btn-dl-backup">${window.Icons.download(14)} Скачать JSON</button>
          <button type="button" class="btn btn-secondary btn-sm" style="flex:1" id="btn-copy-backup">${window.Icons.copy(14)} Скопировать</button>
        </div>
        <div class="flex-row mb-8">
          <label class="btn btn-secondary btn-sm btn-full" style="cursor:pointer">
            ${window.Icons.upload(14)} Восстановить из файла JSON
            <input type="file" accept=".json,application/json" id="inp-restore-file" style="display:none" />
          </label>
        </div>
        <button type="button" class="btn btn-danger btn-sm btn-full" id="btn-clear-all">
          ${window.Icons.trash(14)} Очистить все данные (начать с чистого листа)
        </button>
      </div>
    `,
      (root) => {
        const openAdm = root.querySelector('#cfg-open-admin');
        if (openAdm) openAdm.addEventListener('click', () => window.AccessControl.openAdminPanel());
        const provSelect = root.querySelector('#cfg-ai-provider');
        const provBody = root.querySelector('#cfg-prov-body');

        provSelect.addEventListener('change', () => {
          selectedProvId = provSelect.value;
          const nextProv = getAiProvider(selectedProvId);
          const currentKeyVal = root.querySelector('#cfg-ai-key') ? root.querySelector('#cfg-ai-key').value : s.aiApiKey;
          provBody.innerHTML = renderProviderDetails(nextProv, nextProv.defaultModel, nextProv.baseUrl);
          const newKeyInput = provBody.querySelector('#cfg-ai-key');
          if (newKeyInput) newKeyInput.value = currentKeyVal;
        });

        if (focusSection === 'ai') {
          const k = root.querySelector('#cfg-ai-key');
          if (k) k.focus();
        } else if (focusSection === 'goal') {
          const g = root.querySelector('#cfg-goal');
          if (g) g.focus();
        }

        root.querySelector('#settings-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const chosenProv = getAiProvider(String(fd.get('aiProvider') || 'pollinations'));
          window.App.mutate((st) => {
            st.settings.aiProvider = chosenProv.id;
            st.settings.aiApiKey = String(fd.get('aiApiKey') || '').trim();
            st.settings.aiModel = String(fd.get('aiModel') || chosenProv.defaultModel).trim();
            st.settings.aiBaseUrl =
              chosenProv.id === 'custom'
                ? String(fd.get('aiBaseUrl') || '').trim()
                : chosenProv.baseUrl;
            st.settings.monthlyGoal = Math.max(0, Number(fd.get('monthlyGoal') || 350000));
            st.settings.theme = String(fd.get('theme') || 'auto');
          });
          window.App.applyTheme();
          window.TG.haptic('success');
          window.App.closeModal();
          window.App.toast('Настройки сохранены', 'success');
        });

        root.querySelector('#btn-dl-backup').addEventListener('click', () => {
          window.StorageEngine.downloadBackup(window.App.getState());
          window.App.toast('Файл резервной копии скачан', 'success');
        });

        root.querySelector('#btn-copy-backup').addEventListener('click', async () => {
          const json = window.StorageEngine.exportJSON(window.App.getState());
          if (await window.TG.copyText(json)) {
            window.App.toast('JSON-бэкап скопирован — можно кинуть себе в Избранное', 'success');
          }
        });

        root.querySelector('#inp-restore-file').addEventListener('change', (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(String(reader.result || ''));
              if (!parsed || !Array.isArray(parsed.calls)) throw new Error('Неверный формат файла');
              window.App.replaceState(parsed);
              window.App.closeModal();
              window.App.toast('Данные успешно восстановлены!', 'success');
            } catch (err) {
              window.App.toast('Ошибка восстановления: ' + err.message, 'error');
            }
          };
          reader.readAsText(file);
        });

        root.querySelector('#btn-clear-all').addEventListener('click', () => {
          if (!confirm('Удалить все прозвоны, чек-листы и статистику? API-ключ и тема сохранятся.')) return;
          window.App.clearWorkspaceData();
          window.App.closeModal();
          window.App.toast('База очищена — можно вести реальных клиентов!', 'success');
        });
      }
    );
  };

  return { open };
})();
