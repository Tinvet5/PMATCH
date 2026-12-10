(() => {
  const STORAGE_KEY = 'pluginmatch_compare_v1';
  const MAX_ITEMS = 3;

  function normalizeIds(value) {
    const source = Array.isArray(value) ? value : [];
    const seen = new Set();
    const ids = [];
    source.forEach(raw => {
      const id = String(raw || '').trim();
      if (!id || seen.has(id) || ids.length >= MAX_ITEMS) return;
      seen.add(id);
      ids.push(id);
    });
    return ids;
  }

  function read() {
    try {
      return normalizeIds(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
    } catch (error) {
      return [];
    }
  }

  function write(ids) {
    const clean = normalizeIds(ids);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (error) {
      // Comparison still works for the current view even if storage is unavailable.
    }
    window.dispatchEvent(new CustomEvent('pluginmatch:compare-change', { detail: clean }));
    return clean;
  }

  function has(id) {
    return read().includes(String(id || ''));
  }

  function add(id) {
    const cleanId = String(id || '').trim();
    const current = read();
    if (!cleanId) return { ids: current, added: false, full: false };
    if (current.includes(cleanId)) return { ids: current, added: false, full: false };
    if (current.length >= MAX_ITEMS) return { ids: current, added: false, full: true };
    return { ids: write([...current, cleanId]), added: true, full: false };
  }

  function remove(id) {
    const cleanId = String(id || '').trim();
    const next = read().filter(item => item !== cleanId);
    return write(next);
  }

  function toggle(id) {
    return has(id)
      ? { ids: remove(id), added: false, removed: true, full: false }
      : add(id);
  }

  function clear() {
    return write([]);
  }

  function compareHref(ids = read()) {
    const clean = normalizeIds(ids);
    return clean.length ? `compare.html?ids=${encodeURIComponent(clean.join(','))}` : 'compare.html';
  }

  function modulesFor(catalogModules, ids = read()) {
    const byId = new Map((catalogModules || []).map(module => [module.id, module]));
    return normalizeIds(ids).map(id => byId.get(id)).filter(Boolean);
  }

  window.PluginMatchCompare = {
    storageKey: STORAGE_KEY,
    maxItems: MAX_ITEMS,
    read,
    write,
    has,
    add,
    remove,
    toggle,
    clear,
    compareHref,
    modulesFor
  };
})();
