window.AppData = (() => {
  const SEGMENTS = [
    { id: 'secondary', label: 'Вторичка', short: 'Вторичка', color: '#6366F1' },
    { id: 'newbuild', label: 'Новостройка', short: 'Новостройка', color: '#0EA5E9' },
    { id: 'rent', label: 'Аренда', short: 'Аренда', color: '#10B981' },
    { id: 'country', label: 'Загородная', short: 'Загородка', color: '#F59E0B' },
    { id: 'commercial', label: 'Коммерция', short: 'Коммерция', color: '#EC4899' },
  ];

  const ROLES = [
    { id: 'seller', label: 'Продавец' },
    { id: 'buyer', label: 'Покупатель' },
    { id: 'landlord', label: 'Арендодатель' },
    { id: 'tenant', label: 'Арендатор' },
  ];

  const CALL_STATUSES = [
    { id: 'new', label: 'Новый контакт', color: '#3B82F6' },
    { id: 'egrn', label: 'Жду ЕГРН', color: '#06B6D4' },
    { id: 'followup', label: 'Дожим', color: '#F97316' },
    { id: 'active', label: 'В работе', color: '#6366F1' },
    { id: 'showing', label: 'Показ', color: '#F59E0B' },
    { id: 'deposit', label: 'Задаток / Аванс', color: '#8B5CF6' },
    { id: 'deal', label: 'Сделка закрыта', color: '#10B981' },
    { id: 'paused', label: 'Пауза / Отказ', color: '#64748B' },
  ];

  const AI_PROVIDERS = [
    {
      id: 'pollinations',
      label: 'Pollinations AI (работает в РФ без VPN)',
      baseUrl: 'https://gen.pollinations.ai/v1/chat/completions',
      defaultModel: 'openai',
      keyHint: 'sk_... или pk_...',
      docsUrl: 'https://enter.pollinations.ai',
      steps:
        '1. Откройте <a href="https://enter.pollinations.ai" target="_blank" rel="noopener">enter.pollinations.ai</a> (работает без VPN).<br/>2. Войдите через ваш <strong>GitHub</strong> (карта не нужна).<br/>3. Создайте ключ в разделе API Keys и вставьте ниже.',
      models: [
        { id: 'openai', label: 'OpenAI (универсальная, отличный русский)' },
        { id: 'mistral', label: 'Mistral (быстрая, естественный текст)' },
        { id: 'deepseek', label: 'DeepSeek (умная, детальная)' },
      ],
    },
    {
      id: 'groq',
      label: 'Groq (бесплатно, нужен VPN)',
      baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
      defaultModel: 'llama-3.3-70b-versatile',
      keyHint: 'gsk_...',
      docsUrl: 'https://console.groq.com/keys',
      steps:
        '1. Откройте <a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com/keys</a> (с VPN).<br/>2. Войдите через GitHub или Google.<br/>3. Нажмите Create API Key и вставьте ключ ниже.',
      models: [
        { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B (бесплатно, быстро)' },
        { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B (отличный русский)' },
      ],
    },
    {
      id: 'gemini',
      label: 'Google Gemini (бесплатно, нужен VPN)',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      defaultModel: 'gemini-2.5-flash',
      keyHint: 'AIza...',
      docsUrl: 'https://aistudio.google.com/apikey',
      steps:
        '1. Откройте <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> (с VPN).<br/>2. Нажмите Create API Key.<br/>3. Вставьте ключ ниже.',
      models: [
        { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (бесплатно)' },
        { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
      ],
    },
    {
      id: 'openrouter',
      label: 'OpenRouter (нужен VPN)',
      baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
      defaultModel: 'openrouter/free',
      keyHint: 'sk-or-v1-...',
      docsUrl: 'https://openrouter.ai/keys',
      steps:
        '1. Откройте <a href="https://openrouter.ai/keys" target="_blank" rel="noopener">openrouter.ai/keys</a>.<br/>2. Создайте бесплатный ключ и вставьте ниже.',
      models: [
        { id: 'openrouter/free', label: 'Автовыбор бесплатной модели' },
        { id: 'qwen/qwen3-next-80b-a3b-instruct:free', label: 'Qwen 3 80B Free' },
        { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B Free' },
      ],
    },
    {
      id: 'custom',
      label: 'Свой OpenAI-совместимый API',
      baseUrl: '',
      defaultModel: 'gpt-4o-mini',
      keyHint: 'sk-...',
      docsUrl: '',
      steps: 'Подходит для любого совместимого сервиса (ProxyAPI, VseGPT, Bothub и др. — работают в РФ без VPN). Укажите URL, модель и ключ.',
      models: [],
    },
  ];

  const getAiProvider = (id) => AI_PROVIDERS.find((p) => p.id === id) || AI_PROVIDERS[0];

  const CHECKLIST_TEMPLATES = [
    {
      id: 'tpl_secondary_seller',
      segment: 'secondary',
      title: 'Вторичка — Продажа',
      subtitle: 'Полный пакет документов собственника к сделке',
      items: [
        'Паспорта всех собственников (+ свидетельства о рождении детей)',
        'Свежая выписка из ЕГРН (проверка права и отсутствия обременений)',
        'Правоустанавливающий документ (ДКП, приватизация, наследство, дарение)',
        'Справка о зарегистрированных лицах (выписка из домовой книги / Ф-9)',
        'Справки об отсутствии долгов по ЖКХ и капремонту',
        'Нотариальное согласие супруга(и) на продажу (или брачный договор)',
        'Разрешение органов опеки (если есть несовершеннолетние собственники)',
        'Техпаспорт / поэтажный план — сверка на незаконные перепланировки',
        'Справки из ПНД и НД (при необходимости / для спокойствия покупателя)',
        'Проверка продавца на банкротство, долги ФССП и суды',
        'Счётчики, ключи и проект акта приёма-передачи',
      ],
    },
    {
      id: 'tpl_mortgage_matcap',
      segment: 'secondary',
      title: 'Покупка с ипотекой и маткапиталом',
      subtitle: 'Контроль банка, оценки, страховки и СФР',
      items: [
        'Одобрение ипотеки в банке (проверить сумму, ставку и срок действия)',
        'Проверка юридической чистоты объекта и истории переходов прав',
        'Заказ и получение отчёта об оценке квартиры для банка',
        'Загрузка пакета документов объекта на согласование в банк',
        'Подбор и оформление страхования недвижимости и жизни заёмщика',
        'Сертификат на материнский капитал + свежая справка об остатке (СФР)',
        'Согласование проекта ДКП и схемы расчётов (аккредитив / СБР)',
        'Проверка первоначального взноса на счёте до дня сделки',
        'Подписание кредитного договора и ДКП, подача на электронную регистрацию',
        'Получение выписки ЕГРН и раскрытие аккредитива',
      ],
    },
    {
      id: 'tpl_newbuild',
      segment: 'newbuild',
      title: 'Новостройка (ДДУ / Переуступка)',
      subtitle: 'Проверка застройщика, эскроу и приёмка квартиры',
      items: [
        'Проверка застройщика и проектной декларации (наш.дом.рф)',
        'Изучение ДДУ: сроки сдачи, отделка, неустойка, порядок доплаты за метры',
        'Проверка условий эскроу-счёта и аккредитации банка',
        'При переуступке: согласие застройщика + справка о полной оплате ДДУ',
        'При переуступке: согласие супруга(и) продавца и проверка его банкротства',
        'Оформление УКЭП (электронной подписи) и регистрация в Росреестре',
        'Приёмка: проверка окон, геометрии стен, стяжки, вентиляции и электрики',
        'Фиксация показаний счётчиков, дефектная ведомость и акт приёма-передачи',
      ],
    },
    {
      id: 'tpl_rent',
      segment: 'rent',
      title: 'Аренда жилой недвижимости',
      subtitle: 'Быстрая проверка перед заселением и передачей ключей',
      items: [
        'Проверка паспорта собственника и сверка со свежей выпиской ЕГРН',
        'Проверка согласия других сособственников (или доверенности)',
        'Проверка паспортов всех проживающих нанимателей',
        'Согласование условий: срок, депозит, порядок возврата, животные/дети',
        'Кто оплачивает счётчики, интернет, консьержа и мелкий ремонт',
        'Подписание договора найма в двух экземплярах',
        'Опись мебели и техники + фотофиксация состояния квартиры и дефектов',
        'Фиксация стартовых показаний счётчиков (вода, свет, газ) на фото',
        'Передача комплектов ключей, пропусков и контактов УК / аварийной службы',
      ],
    },
    {
      id: 'tpl_country',
      segment: 'country',
      title: 'Загородный дом и земельный участок',
      subtitle: 'Границы, межевание, коммуникации и статус земли',
      items: [
        'Выписка ЕГРН на земельный участок И отдельная выписка на дом',
        'Проверка категории земель и ВРИ (ИЖС / СНТ / ЛПХ)',
        'Проверка межевания и фактических границ на кадастровой карте (ПКК)',
        'Проверка ЗОУИТ: водоохранная зона, ЛЭП, газопровод, лесфонд, аэродром',
        'Документы на коммуникации: электричество (кВт), газ, скважина, септик',
        'Уведомление о строительстве / регистрация дома (дачная амнистия)',
        'Справка об отсутствии задолженностей по членским и целевым взносам СНТ',
        'Проверка подъездных путей (муниципальная дорога или частный сервитут)',
        'Согласие супруга(и) и проверка продавца на ФССП / банкротство',
      ],
    },
    {
      id: 'tpl_commercial',
      segment: 'commercial',
      title: 'Коммерческая недвижимость',
      subtitle: 'Назначение, мощности, арендаторы и налоги',
      items: [
        'Выписка ЕГРН: статус «нежилое помещение», обременения, залоги',
        'Проверка контрагента (ЕГРЮЛ/ЕГРИП, арбитраж, долги, полномочия директора)',
        'Техплан БТИ: проверка перепланировок, отдельного входа и мокрых точек',
        'Выделенная электрическая мощность (кВт) и акт технологического присоединения',
        'Проверка вентиляции, пожарной сигнализации и требований под вид бизнеса',
        'Анализ действующих договоров аренды (если продажа с арендатором / ГАБ)',
        'Налоговый режим продавца (НДС / УСН / физлицо) и структура расчётов',
        'Справки об отсутствии долгов перед УК и ресурсоснабжающими организациями',
      ],
    },
  ];

  const todayISO = (offsetDays = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const createDefaultState = () => ({
    version: 1,
    isDemo: true,
    updatedAt: Date.now(),
    settings: {
      theme: 'auto', // auto | dark | light
      monthlyGoal: 350000,
      aiProvider: 'pollinations',
      aiApiKey: '',
      aiModel: 'openai',
      aiBaseUrl: 'https://gen.pollinations.ai/v1/chat/completions',
    },
    calls: [
      {
        id: 'demo_c1',
        name: 'Алексей Морозов',
        phone: '+7 916 482-19-30',
        telegram: '',
        role: 'buyer',
        segment: 'secondary',
        status: 'showing',
        budget: '11 500 000 ₽',
        objectInfo: '2-к квартира в центре, одобрена ипотека',
        nextCallDate: todayISO(0),
        nextCallTime: '14:30',
        notes: [
          {
            id: 'n1',
            date: todayISO(-2),
            text: 'Посмотрели 2 варианта на Юго-Западе, понравился дом с закрытым двором. Уточнить готовность к авансу.',
            outcome: 'Показ',
          },
        ],
        createdAt: Date.now() - 86400000 * 3,
      },
      {
        id: 'demo_c2',
        name: 'Елена Соколова',
        phone: '+7 926 710-44-12',
        telegram: '',
        role: 'seller',
        segment: 'country',
        status: 'active',
        budget: '16 800 000 ₽',
        objectInfo: 'Дом 145 м² на участке 10 соток, газ по границе',
        nextCallDate: todayISO(-1),
        nextCallTime: '11:00',
        notes: [
          {
            id: 'n2',
            date: todayISO(-4),
            text: 'Обещала скинуть кадастровый номер участка и фото котельной. Напомнить сегодня!',
            outcome: 'Звонок',
          },
        ],
        createdAt: Date.now() - 86400000 * 5,
      },
      {
        id: 'demo_c3',
        name: 'Дмитрий Волков',
        phone: '+7 903 551-88-20',
        telegram: '',
        role: 'landlord',
        segment: 'rent',
        status: 'new',
        budget: '75 000 ₽/мес',
        objectInfo: 'Евродвушка 46 м², свежий ремонт, сдача на долгий срок',
        nextCallDate: todayISO(2),
        nextCallTime: '16:00',
        notes: [
          {
            id: 'n3',
            date: todayISO(-1),
            text: 'Договорились на фотосъёмку и подписание договора комиссии.',
            outcome: 'Звонок',
          },
        ],
        createdAt: Date.now() - 86400000 * 1,
      },
    ],
    checklists: [
      {
        id: 'demo_chk1',
        title: '2-к на Ленинском пр-те (Морозов)',
        segment: 'secondary',
        templateId: 'tpl_secondary_seller',
        createdAt: Date.now() - 86400000 * 2,
        items: CHECKLIST_TEMPLATES[0].items.map((text, idx) => ({
          id: `demo_i_${idx}`,
          text,
          done: idx < 5,
          note: idx === 5 ? 'Записались к нотариусу на четверг' : '',
        })),
      },
    ],
    activities: [
      { id: 'a1', type: 'call', segment: 'secondary', date: todayISO(-6), title: 'Прозвон базы собственников (6 звонков)', count: 6, amount: 0 },
      { id: 'a2', type: 'call', segment: 'rent', date: todayISO(-4), title: 'Обзвон по аренде', count: 4, amount: 0 },
      { id: 'a3', type: 'showing', segment: 'secondary', date: todayISO(-3), title: 'Показ 2-к (Морозов)', count: 2, amount: 0 },
      { id: 'a4', type: 'deal', segment: 'rent', date: todayISO(-3), title: 'Сдача 1-к на Академической', count: 1, amount: 45000 },
      { id: 'a5', type: 'call', segment: 'country', date: todayISO(-2), title: 'Согласование по дому (Соколова)', count: 5, amount: 0 },
      { id: 'a6', type: 'showing', segment: 'newbuild', date: todayISO(-1), title: 'Показ ЖК Скандинавия', count: 1, amount: 0 },
      { id: 'a7', type: 'deal', segment: 'secondary', date: todayISO(-1), title: 'Продажа студии (комиссия)', count: 1, amount: 140000 },
      { id: 'a8', type: 'call', segment: 'commercial', date: todayISO(0), title: 'Утренние прозвоны', count: 3, amount: 0 },
    ],
    adsHistory: [],
  });

  const formatMoney = (val) => {
    const num = Number(val) || 0;
    return num.toLocaleString('ru-RU') + ' ₽';
  };

  const formatShortDate = (iso) => {
    if (!iso) return 'Без даты';
    const today = todayISO(0);
    const tomorrow = todayISO(1);
    const yesterday = todayISO(-1);
    if (iso === today) return 'Сегодня';
    if (iso === tomorrow) return 'Завтра';
    if (iso === yesterday) return 'Вчера';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    const months = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    return `${Number(parts[2])} ${months[Number(parts[1]) - 1] || parts[1]}`;
  };

  const getSegment = (id) => SEGMENTS.find((s) => s.id === id) || SEGMENTS[0];
  const getRole = (id) => ROLES.find((r) => r.id === id) || ROLES[0];
  const getStatus = (id) => CALL_STATUSES.find((s) => s.id === id) || CALL_STATUSES[0];

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  return {
    SEGMENTS,
    ROLES,
    CALL_STATUSES,
    AI_PROVIDERS,
    getAiProvider,
    CHECKLIST_TEMPLATES,
    todayISO,
    uid,
    createDefaultState,
    formatMoney,
    formatShortDate,
    getSegment,
    getRole,
    getStatus,
    escapeHtml,
  };
})();
