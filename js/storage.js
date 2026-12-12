window.StorageEngine = (() => {
  const LOCAL_KEY = 'realtor_pro_tma_v1';
  const CLOUD_PREFIX = 'rp1_';
  const CHUNK_SIZE = 3200; // Safe under Telegram CloudStorage 4096-byte/char limit (UTF-8 Cyrillic safe)
  const MAX_CHUNKS_PER_SLOT = 480; // Safe for A/B atomic slots under 1024-key limit

  let saveTimer = null;
  let pendingState = null;
  let isWriting = false;
  let lastCloudStats = { chunks: 0, bytes: 0, slot: 'a', synced: false };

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

  const readSlot = async (slotPrefix, count) => {
    const keys = [];
    for (let i = 0; i < count; i++) keys.push(`${CLOUD_PREFIX}${slotPrefix}_${i}`);
    const items = await window.TG.cloudGetMany(keys);
    let joined = '';
    for (let i = 0; i < count; i++) {
      const part = items[`${CLOUD_PREFIX}${slotPrefix}_${i}`];
      if (typeof part !== 'string') return null;
      joined += part;
    }
    return JSON.parse(joined);
  };

  const readCloud = async () => {
    if (!window.TG.hasCloudStorage()) return null;
    try {
      const metaRaw = await window.TG.cloudGet(CLOUD_PREFIX + 'meta');
      if (!metaRaw) return null;
      const meta = JSON.parse(metaRaw);
      if (!meta || !meta.count) return null;
      // Support both new A/B atomic slot ('a' | 'b') and legacy 'c' slot
      const slotPrefix = meta.slot || 'c';
      const parsed = await readSlot(slotPrefix, meta.count);
      if (parsed) {
        lastCloudStats = {
          chunks: meta.count,
          bytes: meta.bytes || new TextEncoder().encode(JSON.stringify(parsed)).length,
          slot: slotPrefix,
          synced: true,
        };
      }
      return parsed;
    } catch (_) {
      return null;
    }
  };

  const writeCloud = async (state) => {
    if (!window.TG.hasCloudStorage()) return false;
    if (isWriting) {
      pendingState = state;
      return false;
    }
    isWriting = true;
    try {
      const prevMetaRaw = await window.TG.cloudGet(CLOUD_PREFIX + 'meta');
      const prevMeta = prevMetaRaw ? JSON.parse(prevMetaRaw) : null;
      const prevSlot = prevMeta && prevMeta.slot ? prevMeta.slot : 'c';
      const prevCount = prevMeta && prevMeta.count ? prevMeta.count : 0;

      // Atomic A/B double-buffering: write into inactive slot first so a network drop never corrupts existing data
      const nextSlot = prevSlot === 'a' ? 'b' : 'a';
      const serialized = JSON.stringify(state);
      const totalBytes = new TextEncoder().encode(serialized).length;
      const chunks = chunkString(serialized, CHUNK_SIZE);

      if (chunks.length > MAX_CHUNKS_PER_SLOT) {
        return false;
      }

      for (let i = 0; i < chunks.length; i++) {
        const ok = await window.TG.cloudSet(`${CLOUD_PREFIX}${nextSlot}_${i}`, chunks[i]);
        if (!ok) return false;
      }

      const metaOk = await window.TG.cloudSet(
        CLOUD_PREFIX + 'meta',
        JSON.stringify({
          slot: nextSlot,
          count: chunks.length,
          bytes: totalBytes,
          updatedAt: state.updatedAt || Date.now(),
        })
      );
      if (!metaOk) return false;

      // Clean up previous slot keys after meta switch succeeded
      if (prevCount > 0) {
        const oldKeys = [];
        for (let i = 0; i < prevCount; i++) oldKeys.push(`${CLOUD_PREFIX}${prevSlot}_${i}`);
        await window.TG.cloudRemoveMany(oldKeys);
      }

      lastCloudStats = {
        chunks: chunks.length,
        bytes: totalBytes,
        slot: nextSlot,
        synced: true,
      };
      return true;
    } catch (_) {
      return false;
    } finally {
      isWriting = false;
      if (pendingState) {
        const next = pendingState;
        pendingState = null;
        writeCloud(next);
      }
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
      pendingState = state;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        const toSave = pendingState;
        pendingState = null;
        if (toSave) writeCloud(toSave);
      }, 600);
    }
  };

  const flushPending = () => {
    if (saveTimer && pendingState && window.TG.hasCloudStorage()) {
      clearTimeout(saveTimer);
      saveTimer = null;
      const toSave = pendingState;
      pendingState = null;
      writeCloud(toSave);
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPending();
  });
  window.addEventListener('pagehide', flushPending);

  const getStats = (state) => {
    const serialized = JSON.stringify(state || {});
    const bytes = new TextEncoder().encode(serialized).length;
    const chunks = chunkString(serialized, CHUNK_SIZE).length;
    return { ...lastCloudStats, bytes, chunks, maxChunkBytes: CHUNK_SIZE };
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
    getStats,
    exportJSON,
    downloadBackup,
    writeCloud,
  };
})();
