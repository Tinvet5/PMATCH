(() => {
  const GUEST_RECENT_STORAGE_KEY = 'pluginmatch_recently_viewed_v1';
  const GUEST_SAVED_STORAGE_KEY = 'pluginmatch_saved_plugins_v1';
  const MAX_RECENT_STORED = 20;
  const MAX_SAVED_STORED = 250;
  let activeUserId = null;

  function normalizeId(value) {
    return String(value || '').trim();
  }

  function safeUserKey(value) {
    return String(value || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  function recentKey(userId = activeUserId) {
    return userId ? `pluginmatch_recently_viewed_user_${safeUserKey(userId)}_v1` : GUEST_RECENT_STORAGE_KEY;
  }

  function savedKey(userId = activeUserId) {
    return userId ? `pluginmatch_saved_plugins_user_${safeUserKey(userId)}_v1` : GUEST_SAVED_STORAGE_KEY;
  }

  function emit(detail = {}) {
    try {
      window.dispatchEvent(new CustomEvent('pluginmatch:activity-change', {
        detail: {
          userId: activeUserId,
          ...detail
        }
      }));
    } catch (error) {
      // Custom events may be unavailable in very restricted browser contexts.
    }
  }

  function readList(storageKey, maxItems, timestampKey) {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map(item => ({
          id: normalizeId(item?.id),
          [timestampKey]: Number(item?.[timestampKey]) || 0
        }))
        .filter(item => item.id)
        .sort((a, b) => b[timestampKey] - a[timestampKey])
        .slice(0, maxItems);
    } catch (error) {
      return [];
    }
  }

  function normalizeList(items, timestampKey, maxItems) {
    const byId = new Map();
    (Array.isArray(items) ? items : []).forEach(item => {
      const id = normalizeId(item?.id);
      if (!id) return;
      const timestamp = Number(item?.[timestampKey]) || 0;
      const current = byId.get(id);
      if (!current || timestamp > current[timestampKey]) byId.set(id, { id, [timestampKey]: timestamp });
    });
    return [...byId.values()]
      .sort((a, b) => b[timestampKey] - a[timestampKey])
      .slice(0, maxItems);
  }

  function writeList(storageKey, items, maxItems) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items.slice(0, maxItems)));
      return true;
    } catch (error) {
      return false;
    }
  }

  function readForUser(userId = activeUserId) {
    return readList(recentKey(userId), MAX_RECENT_STORED, 'viewedAt');
  }

  function readSavedForUser(userId = activeUserId) {
    return readList(savedKey(userId), MAX_SAVED_STORED, 'savedAt');
  }

  function read() {
    return readForUser(activeUserId);
  }

  function readGuest() {
    return readForUser(null);
  }

  function recordViewed(id) {
    const cleanId = normalizeId(id);
    if (!cleanId) return read();
    const viewedAt = Date.now();
    const next = [
      { id: cleanId, viewedAt },
      ...read().filter(item => item.id !== cleanId)
    ].slice(0, MAX_RECENT_STORED);
    writeList(recentKey(), next, MAX_RECENT_STORED);
    emit({ kind: 'recent', action: 'upsert', id: cleanId, timestamp: viewedAt });
    return next;
  }

  function clear() {
    try {
      localStorage.removeItem(recentKey());
    } catch (error) {
      // Storage can be unavailable in private/restricted browser contexts.
    }
    emit({ kind: 'recent', action: 'clear' });
  }

  function has(id) {
    const cleanId = normalizeId(id);
    return cleanId ? read().some(item => item.id === cleanId) : false;
  }

  function recentModules(modules, limit = 6) {
    const byId = new Map((Array.isArray(modules) ? modules : []).map(module => [normalizeId(module?.id), module]));
    return read()
      .map(entry => {
        const module = byId.get(entry.id);
        return module ? { module, viewedAt: entry.viewedAt } : null;
      })
      .filter(Boolean)
      .slice(0, Math.max(0, Number(limit) || 0));
  }

  function readSaved() {
    return readSavedForUser(activeUserId);
  }

  function readSavedGuest() {
    return readSavedForUser(null);
  }

  function isSaved(id) {
    const cleanId = normalizeId(id);
    return cleanId ? readSaved().some(item => item.id === cleanId) : false;
  }

  function save(id) {
    const cleanId = normalizeId(id);
    if (!cleanId) return readSaved();
    const existing = readSaved();
    if (existing.some(item => item.id === cleanId)) return existing;
    const savedAt = Date.now();
    const next = [{ id: cleanId, savedAt }, ...existing].slice(0, MAX_SAVED_STORED);
    writeList(savedKey(), next, MAX_SAVED_STORED);
    emit({ kind: 'saved', action: 'upsert', id: cleanId, timestamp: savedAt });
    return next;
  }

  function unsave(id) {
    const cleanId = normalizeId(id);
    if (!cleanId) return readSaved();
    const next = readSaved().filter(item => item.id !== cleanId);
    writeList(savedKey(), next, MAX_SAVED_STORED);
    emit({ kind: 'saved', action: 'delete', id: cleanId });
    return next;
  }

  function toggleSaved(id) {
    const cleanId = normalizeId(id);
    if (!cleanId) return { saved: false, items: readSaved() };
    const saved = isSaved(cleanId);
    const items = saved ? unsave(cleanId) : save(cleanId);
    return { saved: !saved, items };
  }

  function clearSaved() {
    try {
      localStorage.removeItem(savedKey());
    } catch (error) {
      // Storage can be unavailable in private/restricted browser contexts.
    }
    emit({ kind: 'saved', action: 'clear' });
  }

  function savedModules(modules, limit = MAX_SAVED_STORED) {
    const byId = new Map((Array.isArray(modules) ? modules : []).map(module => [normalizeId(module?.id), module]));
    return readSaved()
      .map(entry => {
        const module = byId.get(entry.id);
        return module ? { module, savedAt: entry.savedAt } : null;
      })
      .filter(Boolean)
      .slice(0, Math.max(0, Number(limit) || 0));
  }

  function replaceRecent(items, options = {}) {
    const normalized = normalizeList(items, 'viewedAt', MAX_RECENT_STORED);
    writeList(recentKey(), normalized, MAX_RECENT_STORED);
    if (!options.silent) emit({ kind: 'recent', action: 'replace' });
    return normalized;
  }

  function replaceSaved(items, options = {}) {
    const normalized = normalizeList(items, 'savedAt', MAX_SAVED_STORED);
    writeList(savedKey(), normalized, MAX_SAVED_STORED);
    if (!options.silent) emit({ kind: 'saved', action: 'replace' });
    return normalized;
  }

  function clearGuestData() {
    try {
      localStorage.removeItem(GUEST_RECENT_STORAGE_KEY);
      localStorage.removeItem(GUEST_SAVED_STORAGE_KEY);
    } catch (error) {
      // Ignore restricted storage contexts.
    }
  }

  function setUser(userId) {
    const next = normalizeId(userId) || null;
    if (activeUserId === next) return false;
    activeUserId = next;
    emit({ kind: 'scope', action: 'change' });
    return true;
  }

  function notify(reason = 'sync') {
    emit({ kind: 'sync', action: reason });
  }

  const api = {
    get storageKey() { return recentKey(); },
    get recentStorageKey() { return recentKey(); },
    get savedStorageKey() { return savedKey(); },
    get guestRecentStorageKey() { return GUEST_RECENT_STORAGE_KEY; },
    get guestSavedStorageKey() { return GUEST_SAVED_STORAGE_KEY; },
    get activeUserId() { return activeUserId; },
    read,
    readGuest,
    recordViewed,
    clear,
    has,
    recentModules,
    readSaved,
    readSavedGuest,
    isSaved,
    save,
    unsave,
    toggleSaved,
    clearSaved,
    savedModules,
    replaceRecent,
    replaceSaved,
    clearGuestData,
    setUser,
    notify
  };

  window.PluginMatchLocalActivity = Object.freeze(api);
})();
