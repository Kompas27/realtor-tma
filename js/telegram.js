window.TG = (() => {
  const getWebApp = () => (window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null);

  const isInsideTelegram = () => {
    const wa = getWebApp();
    return Boolean(wa && wa.initData && wa.initData.length > 0);
  };

  const hasCloudStorage = () => {
    const wa = getWebApp();
    return Boolean(wa && wa.CloudStorage && typeof wa.CloudStorage.getItem === 'function' && isInsideTelegram());
  };

  const init = (theme) => {
    const wa = getWebApp();
    if (!wa) return;
    try {
      wa.ready();
      wa.expand();
      applyChromeColors(theme);
    } catch (_) {
      // Safe outside Telegram
    }
  };

  const applyChromeColors = (theme) => {
    const wa = getWebApp();
    if (!wa) return;
    const bg = theme === 'dark' ? '#0B0F19' : '#F2F5FA';
    try {
      if (typeof wa.setHeaderColor === 'function') wa.setHeaderColor(bg);
      if (typeof wa.setBackgroundColor === 'function') wa.setBackgroundColor(bg);
    } catch (_) {}
  };

  const getPreferredTheme = () => {
    const wa = getWebApp();
    if (wa && (wa.colorScheme === 'light' || wa.colorScheme === 'dark')) {
      return wa.colorScheme;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
    return 'dark';
  };

  const getUser = () => {
    const wa = getWebApp();
    const u = wa && wa.initDataUnsafe && wa.initDataUnsafe.user;
    if (u && (u.id || u.first_name)) {
      return {
        id: u.id ? String(u.id) : '',
        name: u.first_name || 'Риелтор',
        fullName: [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Риелтор',
        username: u.username || '',
      };
    }
    return { id: '', name: 'Риелтор', fullName: 'Риелтор', username: '' };
  };

  const getInitData = () => {
    const wa = getWebApp();
    return wa && wa.initData ? String(wa.initData) : '';
  };

  const haptic = (type = 'light') => {
    const wa = getWebApp();
    if (!wa || !wa.HapticFeedback) return;
    try {
      if (type === 'selection') wa.HapticFeedback.selectionChanged();
      else if (['success', 'warning', 'error'].includes(type)) wa.HapticFeedback.notificationOccurred(type);
      else wa.HapticFeedback.impactOccurred(type);
    } catch (_) {}
  };

  const cloudGet = (key) =>
    new Promise((resolve) => {
      if (!hasCloudStorage()) return resolve(null);
      try {
        getWebApp().CloudStorage.getItem(key, (err, val) => {
          resolve(err ? null : val || null);
        });
      } catch (_) {
        resolve(null);
      }
    });

  const cloudGetMany = (keys) =>
    new Promise((resolve) => {
      if (!hasCloudStorage() || !keys.length) return resolve({});
      try {
        getWebApp().CloudStorage.getItems(keys, (err, vals) => {
          resolve(err ? {} : vals || {});
        });
      } catch (_) {
        resolve({});
      }
    });

  const cloudSet = (key, value) =>
    new Promise((resolve) => {
      if (!hasCloudStorage()) return resolve(false);
      try {
        getWebApp().CloudStorage.setItem(key, String(value), (err, ok) => {
          resolve(!err && Boolean(ok));
        });
      } catch (_) {
        resolve(false);
      }
    });

  const cloudRemoveMany = (keys) =>
    new Promise((resolve) => {
      if (!hasCloudStorage() || !keys.length) return resolve(false);
      try {
        getWebApp().CloudStorage.removeItems(keys, (err) => resolve(!err));
      } catch (_) {
        resolve(false);
      }
    });

  const openExternal = (url) => {
    const wa = getWebApp();
    if (wa && isInsideTelegram()) {
      try {
        if (url.startsWith('https://t.me/')) {
          wa.openTelegramLink(url);
          return;
        }
        if (url.startsWith('http://') || url.startsWith('https://')) {
          wa.openLink(url);
          return;
        }
      } catch (_) {}
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const shareText = async (text) => {
    haptic('light');
    const wa = getWebApp();
    if (wa && isInsideTelegram()) {
      const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(text)}`;
      try {
        wa.openTelegramLink(shareUrl);
        return true;
      } catch (_) {}
    }
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return true;
      } catch (_) {}
    }
    return copyText(text);
  };

  const copyText = async (text) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        haptic('success');
        return true;
      }
    } catch (_) {}
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {}
    document.body.removeChild(ta);
    if (ok) haptic('success');
    return ok;
  };

  const normalizePhoneForDial = (raw) => {
    const cleaned = String(raw || '').replace(/[^\d+]/g, '');
    if (!cleaned) return '';
    const digits = cleaned.replace(/^\+/, '');
    if (digits.length === 11 && digits.startsWith('8')) return '+7' + digits.slice(1);
    if (digits.length === 10 && digits.startsWith('9')) return '+7' + digits;
    if (digits.length === 11 && digits.startsWith('7')) return '+7' + digits.slice(1);
    return cleaned.startsWith('+') ? cleaned : '+' + digits;
  };

  const getAppBaseUrl = () => {
    try {
      return new URL('./', window.location.href).href;
    } catch (_) {
      return '';
    }
  };

  const dialPhone = (rawPhone, contactName = '') => {
    const phone = normalizePhoneForDial(rawPhone);
    if (!phone) return false;
    haptic('medium');
    const wa = getWebApp();
    const base = getAppBaseUrl();
    const isHttp = base.startsWith('http://') || base.startsWith('https://');

    // Inside Telegram Mini App (especially iPhone WKWebView), tel: is blocked in-app.
    // Opening our HTTPS call.html via wa.openLink hands off to Safari, which opens native iPhone Dialer immediately.
    if (wa && isInsideTelegram() && isHttp) {
      const url = `${base}call.html?p=${encodeURIComponent(phone)}&n=${encodeURIComponent(contactName || '')}`;
      try {
        wa.openLink(url);
        return phone;
      } catch (_) {}
    }

    // Outside Telegram / fallback: synchronous user-gesture tel: navigation
    window.location.href = `tel:${phone}`;
    return phone;
  };

  const openCalendarHelper = ({ title, date, time, description }) => {
    haptic('light');
    const wa = getWebApp();
    const base = getAppBaseUrl();
    const isHttp = base.startsWith('http://') || base.startsWith('https://');
    const params = new URLSearchParams({
      t: title || 'Прозвон клиента',
      d: date || '',
      tm: time || '10:00',
      desc: description || '',
    });

    if (isHttp) {
      const url = `${base}cal.html?${params.toString()}`;
      if (wa && isInsideTelegram()) {
        try {
          wa.openLink(url);
          return true;
        } catch (_) {}
      }
      window.open(url, '_blank', 'noopener');
      return true;
    }
    return false;
  };

  const openMaxApp = async (rawPhone) => {
    haptic('light');
    const phone = normalizePhoneForDial(rawPhone);
    if (phone) await copyText(phone);
    const ua = navigator.userAgent || '';
    const isAndroid = /Android/i.test(ua);
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    if (isAndroid) {
      window.location.href =
        'intent://max.ru/#Intent;scheme=max;package=ru.oneme.app;S.browser_fallback_url=https%3A%2F%2Fmax.ru%2F;end;';
    } else if (isIOS) {
      window.location.href = 'max://';
    } else {
      openExternal('https://web.max.ru/');
    }
    return phone;
  };

  const shareToMax = async (text) => {
    haptic('light');
    await copyText(text);
    const ua = navigator.userAgent || '';
    if (/Android/i.test(ua)) {
      window.location.href = `intent://max.ru/:share?text=${encodeURIComponent(text)}#Intent;scheme=https;package=ru.oneme.app;S.browser_fallback_url=https%3A%2F%2Fmax.ru%2F;end;`;
    } else {
      openExternal(`https://max.ru/:share?text=${encodeURIComponent(text)}`);
    }
    return true;
  };

  return {
    init,
    applyChromeColors,
    isInsideTelegram,
    hasCloudStorage,
    getPreferredTheme,
    getUser,
    getInitData,
    haptic,
    cloudGet,
    cloudGetMany,
    cloudSet,
    cloudRemoveMany,
    openExternal,
    normalizePhoneForDial,
    dialPhone,
    openCalendarHelper,
    openMaxApp,
    shareText,
    shareToMax,
    copyText,
  };
})();
