(() => {
  const Activity = window.PluginMatchLocalActivity;
  const Auth = window.PluginMatchAuth;
  if (!Activity || !Auth) return;

  const state = {
    userId: null,
    ready: false,
    syncing: false,
    dismissedImport: false
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const safeUserKey = userId => String(userId || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const queueKey = userId => `pluginmatch_cloud_queue_${safeUserKey(userId)}_v1`;
  const dismissKey = userId => `pluginmatch_library_import_dismissed_${safeUserKey(userId)}_v1`;

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2500);
  }

  function readQueue(userId) {
    try {
      const parsed = JSON.parse(localStorage.getItem(queueKey(userId)) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function writeQueue(userId, items) {
    try {
      if (!items.length) localStorage.removeItem(queueKey(userId));
      else localStorage.setItem(queueKey(userId), JSON.stringify(items.slice(-250)));
    } catch (error) {
      // Ignore storage restrictions; local UI still remains functional.
    }
  }

  function enqueue(userId, operation) {
    const next = [...readQueue(userId), operation].slice(-250);
    writeQueue(userId, next);
  }

  function iso(timestamp) {
    const value = Number(timestamp) || Date.now();
    return new Date(value).toISOString();
  }

  async function applyOperation(userId, operation) {
    const client = Auth.client;
    if (!client || !userId || !operation) return false;

    if (operation.kind === 'saved') {
      if (operation.action === 'upsert') {
        const { error } = await client.from('saved_plugins').upsert({
          user_id: userId,
          plugin_id: operation.id,
          saved_at: iso(operation.timestamp)
        }, { onConflict: 'user_id,plugin_id' });
        if (error) throw error;
        return true;
      }
      if (operation.action === 'delete') {
        const { error } = await client.from('saved_plugins').delete().eq('user_id', userId).eq('plugin_id', operation.id);
        if (error) throw error;
        return true;
      }
      if (operation.action === 'clear') {
        const { error } = await client.from('saved_plugins').delete().eq('user_id', userId);
        if (error) throw error;
        return true;
      }
    }

    if (operation.kind === 'recent') {
      if (operation.action === 'upsert') {
        const { error } = await client.from('recently_viewed').upsert({
          user_id: userId,
          plugin_id: operation.id,
          viewed_at: iso(operation.timestamp)
        }, { onConflict: 'user_id,plugin_id' });
        if (error) throw error;
        return true;
      }
      if (operation.action === 'clear') {
        const { error } = await client.from('recently_viewed').delete().eq('user_id', userId);
        if (error) throw error;
        return true;
      }
    }

    return true;
  }

  async function flushQueue(userId) {
    const queued = readQueue(userId);
    if (!queued.length) return true;
    const remaining = [];
    for (const operation of queued) {
      try {
        await applyOperation(userId, operation);
      } catch (error) {
        console.warn('PLUGIN MATCH cloud queue:', error);
        remaining.push(operation);
      }
    }
    writeQueue(userId, remaining);
    return remaining.length === 0;
  }

  async function fetchCloud(userId) {
    const client = Auth.client;
    const [savedResponse, recentResponse] = await Promise.all([
      client.from('saved_plugins').select('plugin_id, saved_at').eq('user_id', userId).order('saved_at', { ascending: false }),
      client.from('recently_viewed').select('plugin_id, viewed_at').eq('user_id', userId).order('viewed_at', { ascending: false }).limit(20)
    ]);
    if (savedResponse.error) throw savedResponse.error;
    if (recentResponse.error) throw recentResponse.error;
    return {
      saved: (savedResponse.data || []).map(row => ({ id: row.plugin_id, savedAt: Date.parse(row.saved_at) || 0 })),
      recent: (recentResponse.data || []).map(row => ({ id: row.plugin_id, viewedAt: Date.parse(row.viewed_at) || 0 }))
    };
  }

  function mergeById(left, right, timestampKey, maxItems) {
    const map = new Map();
    [...(left || []), ...(right || [])].forEach(item => {
      const id = String(item?.id || '').trim();
      if (!id) return;
      const timestamp = Number(item?.[timestampKey]) || 0;
      const existing = map.get(id);
      if (!existing || timestamp > existing[timestampKey]) map.set(id, { id, [timestampKey]: timestamp });
    });
    return [...map.values()].sort((a, b) => b[timestampKey] - a[timestampKey]).slice(0, maxItems);
  }

  async function upsertMerged(userId, saved, recent) {
    const client = Auth.client;
    if (saved.length) {
      const { error } = await client.from('saved_plugins').upsert(saved.map(item => ({
        user_id: userId,
        plugin_id: item.id,
        saved_at: iso(item.savedAt)
      })), { onConflict: 'user_id,plugin_id' });
      if (error) throw error;
    }
    if (recent.length) {
      const { error } = await client.from('recently_viewed').upsert(recent.map(item => ({
        user_id: userId,
        plugin_id: item.id,
        viewed_at: iso(item.viewedAt)
      })), { onConflict: 'user_id,plugin_id' });
      if (error) throw error;
    }
  }

  function ensureImportUI() {
    if ($('#pmLibraryImportModal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="library-import-modal" id="pmLibraryImportModal" hidden>
        <button class="library-import-backdrop" type="button" data-library-import-close aria-label="Cerrar"></button>
        <section class="library-import-dialog" role="dialog" aria-modal="true" aria-labelledby="pmLibraryImportTitle">
          <span class="library-import-kicker">PLUGIN MATCH · TU BIBLIOTECA</span>
          <h2 id="pmLibraryImportTitle">ENCONTRAMOS DATOS EN ESTE DISPOSITIVO</h2>
          <p id="pmLibraryImportCopy">Puedes fusionarlos con tu cuenta para llevarlos contigo entre dispositivos.</p>
          <div class="library-import-stats">
            <div><strong id="pmImportSavedCount">0</strong><span>PLUGINS GUARDADOS</span></div>
            <div><strong id="pmImportRecentCount">0</strong><span>VISTOS RECIENTEMENTE</span></div>
          </div>
          <div class="library-import-actions">
            <button class="library-import-secondary" type="button" data-library-import-close>AHORA NO</button>
            <button class="library-import-primary" id="pmImportLocalLibrary" type="button">IMPORTAR Y FUSIONAR</button>
          </div>
          <div class="library-import-status" id="pmLibraryImportStatus" aria-live="polite"></div>
        </section>
      </div>
    `);
    document.querySelectorAll('[data-library-import-close]').forEach(button => button.addEventListener('click', closeImport));
    $('#pmImportLocalLibrary')?.addEventListener('click', importGuestData);
  }

  function guestCounts() {
    return {
      saved: Activity.readSavedGuest().length,
      recent: Activity.readGuest().length
    };
  }

  function updateImportMenuButton() {
    const button = $('[data-account-import-local]');
    if (!button) return;
    const counts = guestCounts();
    button.hidden = !Auth.user || (counts.saved === 0 && counts.recent === 0);
  }

  function openImport() {
    if (!Auth.user) return;
    ensureImportUI();
    const counts = guestCounts();
    if (!counts.saved && !counts.recent) return;
    $('#pmImportSavedCount').textContent = counts.saved;
    $('#pmImportRecentCount').textContent = counts.recent;
    $('#pmLibraryImportStatus').textContent = '';
    $('#pmLibraryImportModal').hidden = false;
    document.body.classList.add('library-import-open');
  }

  function closeImport() {
    const modal = $('#pmLibraryImportModal');
    if (modal) modal.hidden = true;
    document.body.classList.remove('library-import-open');
    state.dismissedImport = true;
    if (Auth.user?.id) {
      try { sessionStorage.setItem(dismissKey(Auth.user.id), '1'); } catch (error) {}
    }
  }

  async function importGuestData() {
    const userId = Auth.user?.id;
    if (!userId || state.syncing) return;
    const button = $('#pmImportLocalLibrary');
    const status = $('#pmLibraryImportStatus');
    state.syncing = true;
    button.disabled = true;
    status.textContent = 'Fusionando tu biblioteca…';
    try {
      const mergedSaved = mergeById(Activity.readSaved(), Activity.readSavedGuest(), 'savedAt', 250);
      const mergedRecent = mergeById(Activity.read(), Activity.readGuest(), 'viewedAt', 20);
      await upsertMerged(userId, mergedSaved, mergedRecent);
      Activity.replaceSaved(mergedSaved, { silent: true });
      Activity.replaceRecent(mergedRecent, { silent: true });
      Activity.clearGuestData();
      try { sessionStorage.removeItem(dismissKey(userId)); } catch (error) {}
      Activity.notify('import-complete');
      updateImportMenuButton();
      status.textContent = 'Biblioteca importada ✓';
      showToast('BIBLIOTECA SINCRONIZADA ✓');
      setTimeout(closeImport, 700);
    } catch (error) {
      console.error('PLUGIN MATCH library import:', error);
      status.textContent = 'No pudimos importar ahora. Tus datos locales siguen intactos.';
    } finally {
      state.syncing = false;
      button.disabled = false;
    }
  }

  async function synchronizeUser(user) {
    if (!user?.id || !Auth.client) return;
    const userId = user.id;
    state.userId = userId;
    state.ready = false;
    try { state.dismissedImport = sessionStorage.getItem(dismissKey(userId)) === '1'; }
    catch (error) { state.dismissedImport = false; }
    Activity.setUser(userId);

    try {
      await flushQueue(userId);
      const cloud = await fetchCloud(userId);
      Activity.replaceSaved(cloud.saved, { silent: true });
      Activity.replaceRecent(cloud.recent, { silent: true });
      Activity.notify('cloud-loaded');
      state.ready = true;
      updateImportMenuButton();

      const counts = guestCounts();
      if (!state.dismissedImport && (counts.saved || counts.recent)) {
        setTimeout(openImport, 350);
      }
    } catch (error) {
      console.error('PLUGIN MATCH cloud library initialization:', error);
      state.ready = true;
      updateImportMenuButton();
      showToast('BIBLIOTECA EN MODO LOCAL · SIN CONEXIÓN');
    }
  }

  function switchToGuest() {
    state.userId = null;
    state.ready = true;
    state.dismissedImport = false;
    Activity.setUser(null);
    updateImportMenuButton();
  }

  async function handleActivityChange(event) {
    const detail = event.detail || {};
    const userId = Auth.user?.id;
    if (!userId || Activity.activeUserId !== userId) return;
    if (!['saved', 'recent'].includes(detail.kind)) return;
    if (!['upsert', 'delete', 'clear'].includes(detail.action)) return;
    const operation = {
      kind: detail.kind,
      action: detail.action,
      id: detail.id || null,
      timestamp: detail.timestamp || Date.now()
    };
    try {
      await applyOperation(userId, operation);
    } catch (error) {
      console.warn('PLUGIN MATCH cloud library sync queued:', error);
      enqueue(userId, operation);
    }
  }

  function bind() {
    window.addEventListener('pluginmatch:auth-state', event => {
      const user = event.detail?.user || null;
      if (user) synchronizeUser(user);
      else switchToGuest();
    });
    window.addEventListener('pluginmatch:activity-change', handleActivityChange);
    window.addEventListener('online', () => {
      const userId = Auth.user?.id;
      if (userId) flushQueue(userId).catch(() => {});
    });
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-account-import-local]');
      if (button) {
        event.preventDefault();
        openImport();
      }
    });
  }

  async function init() {
    ensureImportUI();
    bind();
    const start = Date.now();
    while (!Auth.ready && Date.now() - start < 8000) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    if (Auth.user) await synchronizeUser(Auth.user);
    else switchToGuest();
  }

  window.PluginMatchCloudLibrary = Object.freeze({
    openImport,
    synchronize: () => Auth.user ? synchronizeUser(Auth.user) : Promise.resolve(),
    flush: () => Auth.user ? flushQueue(Auth.user.id) : Promise.resolve(true),
    waitUntilReady: async (timeout = 8000) => {
      const start = Date.now();
      while (!state.ready && Date.now() - start < timeout) {
        await new Promise(resolve => setTimeout(resolve, 35));
      }
      return state.ready;
    },
    get ready() { return state.ready; }
  });

  init().catch(error => console.error('PLUGIN MATCH Cloud Library:', error));
})();
