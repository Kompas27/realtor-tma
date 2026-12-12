window.StorageEngine = (() => {
  const LOCAL_KEY = 'realtor_pro_tma_v1';
  const CLOUD_PREFIX = 'rp1_';
  const CHUNK_SIZE = 3200; // Safe under Telegram CloudStorage 4096-byte limit for UTF-8
  let saveTimer = null;

  const chunkString = (str, maxBytes) => {
    const encoder = new TextEncoder();
    const chunks = [];
    let current = '';
    let byteLen = 0;
    for (const ch of str) {
      const chBytes = encoder.encode(ch).length;
      if (byteLen + chBytes > maxBytes) {
        chunks.push(current);
        current = ch;
        byteLen = chBytes;
      } else {
        current += ch;
        byteLen += chBytes;
      }
    }
    if (current) chunks.push(current);
    return chunks.length ? chunks : [''];
  };

  const readLocal = () => {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  };

  const writeLocal = (state) => {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
    } catch (_) {}
  };

  const readCloud = async () => {
    if (!window.TG.hasCloudStorage()) return null;
    try {
      const metaRaw = await window.TG.cloudGet(CLOUD_PREFIX + 'meta');
      if (!metaRaw) return null;
      const meta = JSON.parse(metaRaw);
      if (!meta || !meta.count) return null;
      const keys = [];
      for (let i = 0; i < meta.count; i++) keys.push(`${CLOUD_PREFIX}c_${i}`);
      const items = await window.TG.cloudGetMany(keys);
      let joined = '';
      for (let i = 0; i < meta.count; i++) {
        const part = items[`${CLOUD_PREFIX}c_${i}`];
        if (typeof part !== 'string') return null;
        joined += part;
      }
      return JSON.parse(joined);
    } catch (_) {
      return null;
    }
  };

  const writeCloud = async (state) => {
    if (!window.TG.hasCloudStorage()) return false;
    try {
      const prevMetaRaw = await window.TG.cloudGet(CLOUD_PREFIX + 'meta');
      const prevCount = prevMetaRaw ? (JSON.parse(prevMetaRaw).count || 0) : 0;
      const serialized = JSON.stringify(state);
      const chunks = chunkString(serialized, CHUNK_SIZE);
      for (let i = 0; i < chunks.length; i++) {
        await window.TG.cloudSet(`${CLOUD_PREFIX}c_${i}`, chunks[i]);
      }
      await window.TG.cloudSet(
        CLOUD_PREFIX + 'meta',
        JSON.stringify({ count: chunks.length, updatedAt: state.updatedAt || Date.now() })
      );
      if (prevCount > chunks.length) {
        const stale = [];
        for (let i = chunks.length; i < prevCount; i++) stale.push(`${CLOUD_PREFIX}c_${i}`);
        await window.TG.cloudRemoveMany(stale);
      }
      return true;
    } catch (_) {
      return false;
    }
  };

  const load = async (defaultState) => {
    const local = readLocal();
    const cloud = await readCloud();
    let chosen = null;

    if (cloud && local) {
      chosen = (cloud.updatedAt || 0) >= (local.updatedAt || 0) ? cloud : local;
    } else {
      chosen = cloud || local;
    }

    if (!chosen) {
      writeLocal(defaultState);
      return defaultState;
    }

    const merged = {
      ...defaultState,
      ...chosen,
      settings: { ...defaultState.settings, ...(chosen.settings || {}) },
    };
    writeLocal(merged);
    return merged;
  };

  const save = (state) => {
    state.updatedAt = Date.now();
    writeLocal(state);
    if (window.TG.hasCloudStorage()) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        writeCloud(state);
      }, 650);
    }
  };

  const exportJSON = (state) => JSON.stringify(state, null, 2);

  const downloadBackup = (state) => {
    const blob = new Blob([exportJSON(state)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const date = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `realtor-pro-backup-${date}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return {
    load,
    save,
    exportJSON,
    downloadBackup,
    writeCloud,
  };
})();
