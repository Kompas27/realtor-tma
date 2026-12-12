window.AdsScreen = (() => {
  const form = {
    segment: 'secondary',
    rooms: '2-комнатная',
    area: '',
    landArea: '',
    floor: '',
    location: '',
    price: '',
    renovation: 'Евроремонт',
    extra: '',
    tone: 'avito', // avito | telegram | premium | short
    features: ['Один собственник', 'Без обременений', 'Подходит под ипотеку'],
  };

  let generatedText = '';
  let lastSource = ''; // ai | template
  let isGenerating = false;
  let variantSeed = 0;

  const FEATURES_BY_SEGMENT = {
    secondary: [
      'Один собственник',
      'Без обременений',
      'Подходит под ипотеку',
      'Свободная продажа',
      'Свежий ремонт',
      'Мебель и техника остаются',
      'Балкон / лоджия',
      'Рядом метро',
      'Школа и сад во дворе',
      'Закрытый двор',
      'Быстрый выход на сделку',
      'Торг уместен',
    ],
    newbuild: [
      'Ключи скоро',
      'Семейная ипотека',
      'Переуступка от физлица',
      'Отделка White Box',
      'Чистовая отделка',
      'Закрытая территория',
      'Подземный паркинг',
      'Видовой этаж',
      'Рядом метро',
      'Эскроу-счёт',
    ],
    rent: [
      'На длительный срок',
      'Без комиссии',
      'Свежий ремонт',
      'Вся мебель и техника',
      'Кондиционер',
      'Посудомойка',
      'Можно с детьми',
      'Можно с питомцами',
      'Рядом метро',
      'Готова к заселению',
    ],
    country: [
      'ИЖС / прописка',
      'Магистральный газ',
      'Скважина и септик',
      'Электричество 15 кВт',
      'Круглогодичный подъезд',
      'Асфальт до участка',
      'Баня / гараж',
      'Рядом лес и водоём',
      'Подходит под ипотеку',
      'Один собственник',
    ],
    commercial: [
      'Первая линия',
      'Высокий пешеходный трафик',
      'Отдельный вход',
      'Витринные окна',
      'Выделенная мощность 30+ кВт',
      'Мокрая точка и вентиляция',
      'С арендатором (ГАБ)',
      'Свободного назначения',
      'Парковка у входа',
      'Прямая продажа',
    ],
  };

  const TONES = [
    { id: 'avito', label: 'Авито / Циан' },
    { id: 'telegram', label: 'Telegram-чат' },
    { id: 'premium', label: 'Премиум' },
    { id: 'short', label: 'Короткое' },
  ];

  const buildLocalAd = () => {
    variantSeed++;
    const segObj = window.AppData.getSegment(form.segment);
    const loc = form.location.trim() || 'удобном районе с развитой инфраструктурой';
    const priceStr = form.price.trim() ? `${form.price.trim()}` : 'по запросу';
    const areaStr = form.area.trim() ? `${form.area.trim()} м²` : '';
    const floorStr = form.floor.trim() ? `этаж ${form.floor.trim()}` : '';
    const landStr = form.landArea.trim() ? `участок ${form.landArea.trim()} сот.` : '';
    const isRent = form.segment === 'rent';
    const actionWord = isRent ? 'Сдаётся' : 'Продаётся';

    const subjectMap = {
      secondary: `${form.rooms} квартира`,
      newbuild: `${form.rooms} квартира в новостройке`,
      rent: `${form.rooms} квартира`,
      country: form.area.trim() ? `дом ${areaStr}` : 'загородный объект',
      commercial: `коммерческое помещение${areaStr ? ' ' + areaStr : ''}`,
    };
    const subject = subjectMap[form.segment] || 'объект недвижимости';

    const paramsLine = [areaStr, landStr, floorStr, form.segment !== 'commercial' ? form.renovation : '']
      .filter(Boolean)
      .join(' • ');

    const feats = form.features.length ? form.features : ['Юридически проверенный объект', 'Оперативный показ'];
    const extraLine = form.extra.trim();

    if (form.tone === 'short') {
      return [
        `🔥 ${actionWord} ${subject}${areaStr && form.segment !== 'country' && form.segment !== 'commercial' ? `, ${areaStr}` : ''} — ${loc}`,
        paramsLine ? `📐 ${paramsLine}` : '',
        `✅ ${feats.slice(0, 4).join(', ')}`,
        extraLine ? `💡 ${extraLine}` : '',
        `💰 Цена: ${priceStr}`,
        `📞 Показ в удобное время — пишите или звоните!`,
      ]
        .filter(Boolean)
        .join('\n');
    }

    if (form.tone === 'telegram') {
      return [
        `✨ **${actionWord.toUpperCase()}: ${subject.toUpperCase()}**`,
        `📍 ${loc}`,
        '',
        paramsLine ? `🔹 Характеристики: ${paramsLine}` : '',
        `💰 Стоимость: ${priceStr}`,
        '',
        'Что важно знать:',
        ...feats.map((f) => `• ${f}`),
        extraLine ? `\n📝 ${extraLine}` : '',
        '',
        '📲 Готов ответить на вопросы и организовать показ сегодня. Напишите в личные сообщения!',
      ]
        .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
        .join('\n');
    }

    if (form.tone === 'premium') {
      const openers = [
        `Предлагается к ${isRent ? 'аренде' : 'приобретению'} ${subject} в локации: ${loc}.`,
        `В продаже ликвидный объект (${segObj.label.toLowerCase()}): ${subject}, ${loc}.`,
      ];
      return [
        openers[variantSeed % openers.length],
        '',
        `Основные параметры: ${paramsLine || 'уточняются при обращении'}.`,
        `Стоимость: ${priceStr}.`,
        '',
        'Ключевые преимущества объекта:',
        ...feats.map((f) => `— ${f}`),
        extraLine ? `\nДополнительно: ${extraLine}.` : '',
        '',
        'Документы подготовлены, сопровождение сделки на каждом этапе. Свяжитесь для согласования приватного показа.',
      ]
        .filter(Boolean)
        .join('\n');
    }

    // Avito / Cian structured selling copy
    const hooks = [
      `Отличный вариант без лишних вложений — заезжай и живи!`,
      `Редкое сочетание локации, планировки и чистоты документов.`,
      `Продуманное предложение на рынке — идеально для жизни или инвестиций.`,
    ];

    return [
      `🏠 ${actionWord} ${subject}${areaStr && form.segment !== 'country' && form.segment !== 'commercial' ? ` ${areaStr}` : ''} | ${loc}`,
      '',
      hooks[variantSeed % hooks.length],
      '',
      '📋 ХАРАКТЕРИСТИКИ:',
      paramsLine ? `• ${paramsLine}` : `• Сегмент: ${segObj.label}`,
      `• Цена: ${priceStr}`,
      '',
      '⭐ ПРЕИМУЩЕСТВА:',
      ...feats.map((f) => `✓ ${f}`),
      extraLine ? `\n📌 ДОПОЛНИТЕЛЬНО:\n${extraLine}` : '',
      '',
      '🔑 УСЛОВИЯ И ПОКАЗ:',
      '• Оперативный показ в удобное для вас время',
      '• Полное юридическое сопровождение и безопасность расчётов',
      '',
      '📞 Звоните или пишите в чат — отвечу на все вопросы и пришлю дополнительные фото!',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const generateWithAI = async (settings) => {
    const segLabel = window.AppData.getSegment(form.segment).label;
    const toneDesc = {
      avito: 'структурированное продающее объявление для Авито и Циан с цепляющим заголовком, блоками и аккуратными эмодзи',
      telegram: 'живой и компактный пост для Telegram-канала или клиентского чата с эмодзи',
      premium: 'деловой, статусный, спокойный текст без восклицательных штампов и лишних эмодзи',
      short: 'короткий лаконичный анонс на 5–6 строк для мессенджеров и сторис',
    }[form.tone];

    const prompt = [
      `Напиши ${toneDesc} на русском языке для объекта недвижимости.`,
      `Сегмент: ${segLabel}.`,
      form.segment !== 'country' && form.segment !== 'commercial' ? `Комнатность: ${form.rooms}.` : '',
      form.area ? `Площадь: ${form.area} м².` : '',
      form.landArea ? `Участок: ${form.landArea} соток.` : '',
      form.floor ? `Этаж: ${form.floor}.` : '',
      form.location ? `Локация / адрес / метро: ${form.location}.` : '',
      form.price ? `Цена: ${form.price}.` : '',
      form.renovation && form.segment !== 'commercial' ? `Состояние/ремонт: ${form.renovation}.` : '',
      form.features.length ? `Ключевые плюсы: ${form.features.join(', ')}.` : '',
      form.extra ? `Дополнительные детали от риелтора: ${form.extra}.` : '',
      'Не выдумывай факты, которых нет в исходных данных. Выдай только готовый текст объявления без вступлений и комментариев.',
    ]
      .filter(Boolean)
      .join('\n');

    const res = await fetch(settings.aiBaseUrl || 'https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.aiApiKey.trim()}`,
        'HTTP-Referer': window.location.href,
        'X-Title': 'Realtor Pro Telegram Mini App',
      },
      body: JSON.stringify({
        model: settings.aiModel || 'openrouter/free',
        messages: [
          {
            role: 'system',
            content: 'Ты профессиональный копирайтер по недвижимости в России. Пишешь грамотно, живо, убедительно и без воды.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.75,
        max_tokens: 900,
      }),
    });

    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}: ${errTxt.slice(0, 120)}`);
    }
    const data = await res.json();
    const rawContent = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!rawContent) throw new Error('Пустой ответ модели');
    return String(rawContent).replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  };

  const runGenerate = async () => {
    if (isGenerating) return;
    const settings = window.App.getState().settings;
    const hasKey = Boolean(settings.aiApiKey && settings.aiApiKey.trim());

    window.TG.haptic('medium');
    if (hasKey) {
      isGenerating = true;
      window.App.render();
      try {
        generatedText = await generateWithAI(settings);
        lastSource = 'ai';
        window.TG.haptic('success');
        window.App.toast('Текст создан нейросетью', 'success');
      } catch (err) {
        generatedText = buildLocalAd();
        lastSource = 'template';
        window.TG.haptic('warning');
        window.App.toast('ИИ недоступен — собран быстрый шаблон (' + err.message.slice(0, 42) + ')', 'error');
      } finally {
        isGenerating = false;
      }
    } else {
      generatedText = buildLocalAd();
      lastSource = 'template';
      window.TG.haptic('success');
      window.App.toast('Готово! (шаблонный режим)', 'success');
    }

    window.App.mutate((st) => {
      st.adsHistory = st.adsHistory || [];
      st.adsHistory.unshift({
        id: window.AppData.uid('ad'),
        date: window.AppData.todayISO(0),
        segment: form.segment,
        title: `${form.location || window.AppData.getSegment(form.segment).label} ${form.price ? '· ' + form.price : ''}`.trim(),
        text: generatedText,
        source: lastSource,
      });
      if (st.adsHistory.length > 20) st.adsHistory = st.adsHistory.slice(0, 20);
    });
  };

  const openHistoryModal = () => {
    const history = window.App.getState().adsHistory || [];
    const { escapeHtml, formatShortDate, getSegment } = window.AppData;

    window.App.openModal(
      `История объявлений (${history.length})`,
      history.length
        ? history
            .map(
              (h) => `
              <div class="card card-compact mb-8">
                <div class="flex-between mb-8">
                  <span class="badge">${escapeHtml(getSegment(h.segment).short)} · ${escapeHtml(formatShortDate(h.date))}</span>
                  <span class="badge ${h.source === 'ai' ? 'badge-accent' : ''}">${h.source === 'ai' ? 'ИИ' : 'Шаблон'}</span>
                </div>
                <div style="font-size:13px;white-space:pre-line;max-height:110px;overflow:hidden;color:var(--text-2)">${escapeHtml(h.text)}</div>
                <div class="flex-row mt-8">
                  <button class="btn btn-sm btn-secondary" style="flex:1" data-use-hist="${h.id}">Открыть</button>
                  <button class="btn btn-sm btn-primary" style="flex:1" data-copy-hist="${h.id}">${window.Icons.copy(13)} Копировать</button>
                </div>
              </div>
            `
            )
            .join('')
        : '<div class="text-muted" style="text-align:center;padding:24px 0">История пока пуста — сгенерируйте первое объявление</div>',
      (root) => {
        root.querySelectorAll('[data-use-hist]').forEach((b) => {
          b.addEventListener('click', () => {
            const item = history.find((x) => x.id === b.dataset.useHist);
            if (!item) return;
            generatedText = item.text;
            lastSource = item.source;
            window.App.closeModal();
            window.App.render();
          });
        });
        root.querySelectorAll('[data-copy-hist]').forEach((b) => {
          b.addEventListener('click', async () => {
            const item = history.find((x) => x.id === b.dataset.copyHist);
            if (item && (await window.TG.copyText(item.text))) {
              window.App.toast('Текст скопирован', 'success');
            }
          });
        });
      }
    );
  };

  const render = (state) => {
    const { SEGMENTS, escapeHtml } = window.AppData;
    const hasAIKey = Boolean(state.settings && state.settings.aiApiKey && state.settings.aiApiKey.trim());
    const featuresList = FEATURES_BY_SEGMENT[form.segment] || FEATURES_BY_SEGMENT.secondary;
    const histCount = (state.adsHistory || []).length;

    return `
      <div class="screen-head">
        <div>
          <h1 class="screen-title">Объявления</h1>
          <div class="screen-subtitle">Продающий текст за 15 секунд</div>
        </div>
        <button class="btn btn-secondary btn-sm" id="btn-ads-history">
          ${window.Icons.history(15)} История ${histCount ? `(${histCount})` : ''}
        </button>
      </div>

      <div class="card card-compact mb-12" style="display:flex;align-items:center;justify-content:space-between;gap:10px">
        <div class="flex-row">
          <span class="badge ${hasAIKey ? 'badge-emerald' : 'badge-amber'}">
            ${window.Icons.sparkles(13)} ${hasAIKey ? 'Бесплатный ИИ подключён' : 'Режим быстрых шаблонов'}
          </span>
        </div>
        <button class="btn btn-sm btn-secondary" id="btn-ads-ai-cfg">
          ${hasAIKey ? 'Модель' : 'Подключить ИИ'}
        </button>
      </div>

      <div class="scroll-row">
        ${SEGMENTS.map(
          (s) => `
          <button class="pill ${form.segment === s.id ? 'active' : ''}" data-ad-seg="${s.id}">
            ${escapeHtml(s.short)}
          </button>
        `
        ).join('')}
      </div>

      <div class="card">
        ${
          form.segment !== 'country' && form.segment !== 'commercial'
            ? `
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Комнаты</label>
                <select class="form-select" id="ad-rooms">
                  ${['Студия', '1-комнатная', '2-комнатная', 'Евродвушка', '3-комнатная', 'Евротрёшка', '4+ комнат']
                    .map((r) => `<option value="${r}" ${form.rooms === r ? 'selected' : ''}>${r}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Ремонт</label>
                <select class="form-select" id="ad-renovation">
                  ${['Дизайнерский', 'Евроремонт', 'Косметический', 'White Box', 'Без отделки', 'Требует ремонта']
                    .map((r) => `<option value="${r}" ${form.renovation === r ? 'selected' : ''}>${r}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
          `
            : ''
        }

        <div class="form-row">
          <div class="form-group">
            <label class="form-label">${form.segment === 'country' ? 'Площадь дома (м²)' : 'Площадь (м²)'}</label>
            <input class="form-input tabular" id="ad-area" placeholder="54" value="${escapeHtml(form.area)}" />
          </div>
          ${
            form.segment === 'country'
              ? `<div class="form-group">
                  <label class="form-label">Участок (соток)</label>
                  <input class="form-input tabular" id="ad-land" placeholder="10" value="${escapeHtml(form.landArea)}" />
                </div>`
              : `<div class="form-group">
                  <label class="form-label">Этаж</label>
                  <input class="form-input tabular" id="ad-floor" placeholder="7 из 16" value="${escapeHtml(form.floor)}" />
                </div>`
          }
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Район / метро / ЖК</label>
            <input class="form-input" id="ad-location" placeholder="м. Профсоюзная, 7 мин" value="${escapeHtml(form.location)}" />
          </div>
          <div class="form-group">
            <label class="form-label">${form.segment === 'rent' ? 'Цена в месяц' : 'Цена'}</label>
            <input class="form-input tabular" id="ad-price" placeholder="${form.segment === 'rent' ? '65 000 ₽/мес' : '11 900 000 ₽'}" value="${escapeHtml(form.price)}" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Ключевые плюсы (нажмите, чтобы выбрать)</label>
          <div class="chip-grid">
            ${featuresList
              .map(
                (f) => `
                <button type="button" class="chip ${form.features.includes(f) ? 'selected' : ''}" data-ad-feat="${escapeHtml(f)}">
                  ${escapeHtml(f)}
                </button>
              `
              )
              .join('')}
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Стиль текста</label>
          <div class="segmented" style="margin-bottom:0">
            ${TONES.map(
              (t) => `
              <button type="button" class="seg-btn ${form.tone === t.id ? 'active' : ''}" data-ad-tone="${t.id}" style="font-size:12px;padding:7px 4px">
                ${escapeHtml(t.label)}
              </button>
            `
            ).join('')}
          </div>
        </div>

        <div class="form-group mt-12">
          <label class="form-label">Дополнительные детали (необязательно)</label>
          <textarea class="form-textarea" id="ad-extra" style="min-height:66px" placeholder="Например: окна во двор на юг, кухня 14 м², встроенная техника Bosch...">${escapeHtml(form.extra)}</textarea>
        </div>

        <button class="btn btn-primary btn-full" id="btn-generate-ad" ${isGenerating ? 'disabled' : ''}>
          ${window.Icons.sparkles(17)}
          ${isGenerating ? 'Нейросеть пишет текст...' : hasAIKey ? 'Сгенерировать через ИИ' : 'Собрать текст объявления'}
        </button>
      </div>

      ${
        isGenerating
          ? `<div class="card ai-output-card"><div class="shimmer"></div></div>`
          : generatedText
          ? `
            <div class="card ai-output-card">
              <div class="ai-status-row">
                <span class="badge ${lastSource === 'ai' ? 'badge-accent' : 'badge-emerald'}">
                  ${window.Icons.sparkles(13)} ${lastSource === 'ai' ? 'Сгенерировано ИИ' : 'Готовый текст'}
                </span>
                <span class="text-xs tabular" id="ad-char-count">${generatedText.length} симв.</span>
              </div>
              <textarea class="ai-textarea" id="ad-result-text">${escapeHtml(generatedText)}</textarea>
              <div class="flex-row mt-12" style="flex-wrap:wrap">
                <button class="btn btn-primary btn-sm" style="flex:1" id="btn-copy-ad">
                  ${window.Icons.copy(15)} Копировать
                </button>
                <button class="btn btn-secondary btn-sm" style="flex:1" id="btn-share-ad">
                  ${window.Icons.send(15)} В ТГ
                </button>
                <button class="btn btn-secondary btn-sm" style="flex:1;color:var(--accent);border-color:rgba(99,102,241,0.35)" id="btn-share-ad-max">
                  ${window.Icons.message(15)} В MAX
                </button>
                <button class="btn btn-secondary btn-sm" id="btn-regen-ad" title="Сгенерировать другой вариант">
                  ${window.Icons.refresh(15)}
                </button>
              </div>
            </div>
          `
          : ''
      }
    `;
  };

  const bind = (container) => {
    const histBtn = container.querySelector('#btn-ads-history');
    if (histBtn) histBtn.addEventListener('click', openHistoryModal);

    const aiCfg = container.querySelector('#btn-ads-ai-cfg');
    if (aiCfg) aiCfg.addEventListener('click', () => window.SettingsModal.open('ai'));

    container.querySelectorAll('[data-ad-seg]').forEach((b) => {
      b.addEventListener('click', () => {
        window.TG.haptic('selection');
        form.segment = b.dataset.adSeg;
        form.features = (FEATURES_BY_SEGMENT[form.segment] || []).slice(0, 3);
        window.App.render();
      });
    });

    const bindVal = (sel, key) => {
      const el = container.querySelector(sel);
      if (el) el.addEventListener('input', (e) => (form[key] = e.target.value));
    };
    bindVal('#ad-rooms', 'rooms');
    bindVal('#ad-renovation', 'renovation');
    bindVal('#ad-area', 'area');
    bindVal('#ad-land', 'landArea');
    bindVal('#ad-floor', 'floor');
    bindVal('#ad-location', 'location');
    bindVal('#ad-price', 'price');
    bindVal('#ad-extra', 'extra');

    container.querySelectorAll('[data-ad-feat]').forEach((b) => {
      b.addEventListener('click', () => {
        window.TG.haptic('selection');
        const feat = b.dataset.adFeat;
        if (form.features.includes(feat)) form.features = form.features.filter((x) => x !== feat);
        else form.features.push(feat);
        b.classList.toggle('selected');
      });
    });

    container.querySelectorAll('[data-ad-tone]').forEach((b) => {
      b.addEventListener('click', () => {
        window.TG.haptic('selection');
        form.tone = b.dataset.adTone;
        window.App.render();
      });
    });

    const genBtn = container.querySelector('#btn-generate-ad');
    if (genBtn) genBtn.addEventListener('click', runGenerate);

    const regenBtn = container.querySelector('#btn-regen-ad');
    if (regenBtn) regenBtn.addEventListener('click', runGenerate);

    const outArea = container.querySelector('#ad-result-text');
    if (outArea) {
      outArea.addEventListener('input', (e) => {
        generatedText = e.target.value;
        const cnt = container.querySelector('#ad-char-count');
        if (cnt) cnt.textContent = `${generatedText.length} симв.`;
      });
    }

    const copyBtn = container.querySelector('#btn-copy-ad');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        if (await window.TG.copyText(generatedText)) {
          window.App.toast('Объявление скопировано', 'success');
        }
      });
    }

    const shareBtn = container.querySelector('#btn-share-ad');
    if (shareBtn) {
      shareBtn.addEventListener('click', () => window.TG.shareText(generatedText));
    }

    const shareMaxBtn = container.querySelector('#btn-share-ad-max');
    if (shareMaxBtn) {
      shareMaxBtn.addEventListener('click', () => {
        window.TG.shareToMax(generatedText);
        window.App.toast('Текст скопирован и открывается MAX', 'success');
      });
    }
  };

  return { render, bind };
})();
