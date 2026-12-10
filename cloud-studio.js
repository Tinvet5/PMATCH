(() => {
  const Auth = window.PluginMatchAuth;
  const Studio = window.PluginMatchStudio;
  const DB = window.PluginMatchStudioDB;

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  const els = {
    bar: $('#studioCloudBar'),
    title: $('#studioCloudTitle'),
    status: $('#studioCloudStatus'),
    meta: $('#studioCloudMeta'),
    gate: $('#studioCloudGate'),
    gateTitle: $('#studioGateTitle'),
    gateText: $('#studioGateText'),
    gateAction: $('#studioGateAction'),
    saveDraft: $('#cloudSaveDraftBtn'),
    publish: $('#cloudPublishBtn'),
    history: $('#cloudHistoryBtn'),
    unpublish: $('#cloudUnpublishBtn'),
    historyModal: $('#cloudHistoryModal'),
    historyTitle: $('#cloudHistoryTitle'),
    historySubtitle: $('#cloudHistorySubtitle'),
    historyList: $('#cloudHistoryList'),
    toast: $('#studioToast')
  };

  const state = {
    admin: false,
    checking: false,
    syncing: false,
    studioReady: false,
    cloudRows: new Map(),
    busy: false
  };

  const API = window.PluginMatchCloudStudio = {
    statusFor(id) {
      const row = state.cloudRows.get(String(id || ''));
      if (!row) return null;
      const version = Number(row.published_version || row.version_number || 0);
      if (row.status === 'published') {
        const pending = (Date.parse(row.updated_at || '') || 0) > (Date.parse(row.published_at || '') || 0) + 1000;
        return { status: pending ? 'draft' : 'published', label: version ? `LIVE v${version}${pending ? ' + DRAFT' : ''}` : (pending ? 'LIVE + DRAFT' : 'LIVE') };
      }
      if (row.status === 'unpublished') return { status: 'unpublished', label: 'OFFLINE' };
      return { status: 'draft', label: 'DRAFT CLOUD' };
    },
    async refresh() {
      if (!state.admin) return [];
      return loadCloudModules({ importDrafts: false });
    }
  };

  function toast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => els.toast.classList.remove('show'), 2800);
  }

  function readableError(error) {
    const message = String(error?.message || error || 'Error desconocido');
    if (/studio admin required/i.test(message)) return 'Esta cuenta no tiene permisos de Cloud Studio.';
    if (/row-level security|violates row-level/i.test(message)) return 'Supabase bloqueó la operación por permisos de seguridad.';
    if (/bucket not found/i.test(message)) return 'No existe el bucket plugin-media. Ejecuta el SQL v1.6.0.';
    if (/function .* does not exist|could not find the function/i.test(message)) return 'Falta ejecutar el SQL de Cloud Studio v1.6.0.';
    if (/failed to fetch|network/i.test(message)) return 'No pudimos conectar con Supabase.';
    return message;
  }

  function setGate(mode, detail = '') {
    if (!els.gate) return;
    if (mode === 'open') {
      els.gate.hidden = true;
      return;
    }
    els.gate.hidden = false;
    els.gateAction.hidden = true;
    if (mode === 'loading') {
      els.gateTitle.textContent = 'Verificando acceso';
      els.gateText.textContent = detail || 'Conectando con tu cuenta de PLUGIN MATCH y comprobando permisos de publicación.';
      return;
    }
    if (mode === 'signedout') {
      els.gateTitle.textContent = 'Inicia sesión para continuar';
      els.gateText.textContent = 'Cloud Studio está reservado a cuentas autorizadas del equipo PLUGIN MATCH.';
      els.gateAction.hidden = false;
      els.gateAction.textContent = 'INICIAR SESIÓN';
      els.gateAction.dataset.action = 'signin';
      return;
    }
    if (mode === 'denied') {
      els.gateTitle.textContent = 'Cuenta sin permisos';
      els.gateText.textContent = detail || 'Tu cuenta funciona normalmente en PLUGIN MATCH, pero no está autorizada para publicar contenido.';
      els.gateAction.hidden = false;
      els.gateAction.textContent = 'CAMBIAR CUENTA';
      els.gateAction.dataset.action = 'switch';
      return;
    }
    els.gateTitle.textContent = 'Cloud Studio no disponible';
    els.gateText.textContent = detail || 'No pudimos validar el acceso en este momento.';
    els.gateAction.hidden = false;
    els.gateAction.textContent = 'REINTENTAR';
    els.gateAction.dataset.action = 'retry';
  }

  function setBar(kind, status, meta = '') {
    if (!els.bar) return;
    els.bar.classList.remove('is-ready', 'is-error', 'is-draft');
    if (kind) els.bar.classList.add(kind);
    els.status.textContent = status;
    if (meta) els.meta.textContent = meta;
  }

  function setButtons(enabled) {
    [els.saveDraft, els.publish, els.history].forEach(button => { if (button) button.disabled = !enabled; });
    const current = currentCloudRow();
    if (els.unpublish) els.unpublish.disabled = !enabled || current?.status !== 'published';
  }

  function currentId() {
    return Studio?.getCurrentId?.() || '';
  }

  function currentCloudRow() {
    return state.cloudRows.get(currentId()) || null;
  }

  function formatDate(value) {
    if (!value) return '';
    try {
      return new Intl.DateTimeFormat('es-CL', {
        dateStyle: 'medium',
        timeStyle: 'short'
      }).format(new Date(value));
    } catch (error) {
      return String(value);
    }
  }

  function updateCurrentStatus() {
    if (!state.admin) {
      setButtons(false);
      return;
    }
    const id = currentId();
    const row = state.cloudRows.get(id);
    setButtons(Boolean(id));
    if (!id) {
      setBar('is-ready', 'Selecciona un módulo', 'Cloud Studio conectado');
      return;
    }
    if (!row) {
      setBar('is-draft', 'Solo local / GitHub', 'Aún no existe un borrador cloud para este módulo');
      if (els.unpublish) els.unpublish.disabled = true;
      return;
    }
    if (row.status === 'published') {
      const version = Number(row.published_version || row.version_number || 0);
      const draftTime = Date.parse(row.updated_at || '') || 0;
      const publishedTime = Date.parse(row.published_at || '') || 0;
      const pending = draftTime > publishedTime + 1000;
      setBar(pending ? 'is-draft' : 'is-ready', `LIVE${version ? ` · v${version}` : ''}${pending ? ' · CAMBIOS SIN PUBLICAR' : ''}`, row.published_at ? `Publicado ${formatDate(row.published_at)}` : 'Publicado en Supabase');
      if (els.unpublish) els.unpublish.disabled = false;
      return;
    }
    if (row.status === 'unpublished') {
      setBar('is-error', 'DESPUBLICADO', 'Oculto del catálogo público · el borrador cloud se conserva');
      if (els.unpublish) els.unpublish.disabled = true;
      return;
    }
    setBar('is-draft', 'BORRADOR CLOUD', 'GitHub/static sigue siendo la versión pública hasta que publiques');
    if (els.unpublish) els.unpublish.disabled = true;
  }

  async function waitForAuth() {
    if (Auth?.ready) return;
    await new Promise(resolve => {
      const done = () => { window.removeEventListener('pluginmatch:auth-state', done); resolve(); };
      window.addEventListener('pluginmatch:auth-state', done, { once: true });
      setTimeout(resolve, 1600);
    });
  }

  async function checkAccess() {
    if (state.checking) return;
    state.checking = true;
    setGate('loading');
    setButtons(false);
    try {
      await waitForAuth();
      if (!Auth?.client) throw new Error('Supabase no está configurado en Studio.');
      if (!Auth.user) {
        state.admin = false;
        setGate('signedout');
        setBar('is-error', 'Sesión requerida', 'Inicia sesión con una cuenta autorizada');
        return;
      }
      const { data, error } = await Auth.client.rpc('is_studio_admin');
      if (error) throw error;
      state.admin = data === true;
      if (!state.admin) {
        setGate('denied');
        setBar('is-error', 'Sin permisos de publicación', 'La cuenta está autenticada pero no es Studio Admin');
        return;
      }
      setGate('open');
      setBar('is-ready', 'Cloud Studio conectado', 'Sincronizando borradores…');
      await loadCloudModules({ importDrafts: true });
    } catch (error) {
      console.error('Cloud Studio access:', error);
      state.admin = false;
      setGate('error', readableError(error));
      setBar('is-error', 'Cloud Studio no disponible', readableError(error));
    } finally {
      state.checking = false;
    }
  }

  async function loadCloudModules({ importDrafts = false } = {}) {
    if (!state.admin || !Auth?.client) return [];
    if (state.syncing) return [...state.cloudRows.values()];
    state.syncing = true;
    try {
      const { data, error } = await Auth.client.rpc('studio_list_modules');
      if (error) throw error;
      const rows = Array.isArray(data) ? data : [];
      state.cloudRows = new Map(rows.map(row => [String(row.plugin_id), row]));

      if (importDrafts && DB?.get && Studio?.importCloudModules) {
        const imports = [];
        for (const row of rows) {
          const cloud = row?.draft_content;
          if (!cloud || typeof cloud !== 'object' || !row.plugin_id) continue;
          const local = await DB.get(row.plugin_id).catch(() => null);
          const cloudTime = Date.parse(row.updated_at || '') || 0;
          const localTime = Date.parse(local?.updatedAt || '') || 0;
          if (!local || cloudTime > localTime) imports.push({ ...cloud, id: row.plugin_id, updatedAt: row.updated_at || cloud.updatedAt });
        }
        if (imports.length) {
          await Studio.importCloudModules(imports);
          toast(`${imports.length} borrador${imports.length === 1 ? '' : 'es'} cloud sincronizado${imports.length === 1 ? '' : 's'}.`);
        }
      }

      await Studio?.refreshLibrary?.();
      updateCurrentStatus();
      return rows;
    } catch (error) {
      console.error('Cloud Studio sync:', error);
      setBar('is-error', 'Error de sincronización', readableError(error));
      toast(readableError(error));
      return [];
    } finally {
      state.syncing = false;
    }
  }

  function dataUrlToBlob(dataUrl) {
    const match = /^data:([^;,]+);base64,(.+)$/i.exec(String(dataUrl || ''));
    if (!match) throw new Error('La imagen local no tiene un formato de datos compatible.');
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: match[1] });
  }

  function mediaExtension(mime) {
    if (mime === 'image/png') return 'png';
    if (mime === 'image/webp') return 'webp';
    return 'jpg';
  }

  function cleanPathPart(value) {
    return String(value || 'plugin').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120) || 'plugin';
  }

  async function uploadEmbeddedMedia(module) {
    const src = module?.image?.src;
    if (!src || !String(src).startsWith('data:image/')) return module;
    const blob = dataUrlToBlob(src);
    if (blob.size > 10 * 1024 * 1024) throw new Error('La imagen supera el límite cloud de 10 MB.');
    const ext = mediaExtension(blob.type);
    const unique = (window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^a-zA-Z0-9-]/g, '');
    const path = `modules/${cleanPathPart(module.id)}/${Date.now()}-${unique}.${ext}`;
    const { error } = await Auth.client.storage.from('plugin-media').upload(path, blob, {
      cacheControl: '31536000',
      contentType: blob.type,
      upsert: false
    });
    if (error) throw error;
    const { data } = Auth.client.storage.from('plugin-media').getPublicUrl(path);
    const publicUrl = data?.publicUrl;
    if (!publicUrl) throw new Error('Supabase no devolvió la URL pública de la imagen.');
    return {
      ...module,
      image: {
        ...(module.image || {}),
        src: publicUrl,
        storage: { bucket: 'plugin-media', path }
      }
    };
  }

  async function withBusy(button, task) {
    if (state.busy) return;
    state.busy = true;
    const buttons = [els.saveDraft, els.publish, els.history, els.unpublish].filter(Boolean);
    buttons.forEach(item => { item.disabled = true; });
    const previous = button?.textContent;
    if (button) button.textContent = 'PROCESANDO…';
    try {
      await task();
    } finally {
      state.busy = false;
      if (button && previous) button.textContent = previous;
      updateCurrentStatus();
    }
  }

  async function saveDraft({ quiet = false } = {}) {
    if (!state.admin) throw new Error('Studio admin required');
    let module = await Studio.saveLocal({ silent: true });
    if (!module?.id) throw new Error('Selecciona o crea un módulo antes de guardar.');

    const uploaded = await uploadEmbeddedMedia(module);
    if (uploaded.image?.src !== module.image?.src) {
      module = await Studio.replaceCurrentModule(uploaded, { markClean: true });
    }

    const { data, error } = await Auth.client.rpc('studio_save_draft', {
      p_plugin_id: module.id,
      p_content: module
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    const previous = state.cloudRows.get(module.id) || {};
    state.cloudRows.set(module.id, { ...previous, ...(row || {}), plugin_id: module.id, draft_content: module });
    await Studio.refreshLibrary();
    updateCurrentStatus();
    if (!quiet) toast('Borrador cloud guardado ✓');
    return module;
  }

  async function publishCurrent() {
    const module = await saveDraft({ quiet: true });
    const { data, error } = await Auth.client.rpc('studio_publish_module', { p_plugin_id: module.id });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    const previous = state.cloudRows.get(module.id) || {};
    state.cloudRows.set(module.id, { ...previous, ...(row || {}), plugin_id: module.id, status: 'published', draft_content: module, published_content: module });
    await Studio.refreshLibrary();
    updateCurrentStatus();
    toast('Cambios publicados en vivo ✓');
  }

  async function unpublishCurrent() {
    const id = currentId();
    if (!id) return;
    if (!confirm('¿Despublicar este módulo? Dejará de aparecer en plugin-match.com, pero el borrador y el historial se conservarán.')) return;
    const { data, error } = await Auth.client.rpc('studio_unpublish_module', { p_plugin_id: id });
    if (error) throw error;
    if (data !== true) throw new Error('No se encontró un módulo cloud para despublicar.');
    const previous = state.cloudRows.get(id) || {};
    state.cloudRows.set(id, { ...previous, plugin_id: id, status: 'unpublished', published_content: null, published_at: null });
    await Studio.refreshLibrary();
    updateCurrentStatus();
    toast('Módulo despublicado.');
  }

  async function openHistory() {
    const id = currentId();
    if (!id) return;
    els.historyModal.hidden = false;
    document.body.classList.add('modal-open');
    els.historyTitle.textContent = Studio.getCurrentModule()?.name || 'Historial del módulo';
    els.historySubtitle.textContent = 'Cargando versiones…';
    els.historyList.innerHTML = '<div class="cloud-history-empty">Cargando historial…</div>';
    const { data, error } = await Auth.client.rpc('studio_list_versions', { p_plugin_id: id });
    if (error) {
      els.historyList.innerHTML = `<div class="cloud-history-empty">${readableError(error)}</div>`;
      return;
    }
    const versions = Array.isArray(data) ? data : [];
    els.historySubtitle.textContent = versions.length ? `${versions.length} publicación${versions.length === 1 ? '' : 'es'} conservada${versions.length === 1 ? '' : 's'}` : 'Aún no hay publicaciones cloud para este módulo.';
    if (!versions.length) {
      els.historyList.innerHTML = '<div class="cloud-history-empty">Publica el módulo por primera vez para crear v1.</div>';
      return;
    }
    els.historyList.innerHTML = versions.map(version => `
      <article class="cloud-version-card">
        <div class="cloud-version-copy">
          <strong>v${Number(version.version_number || 0)} · ${version.action === 'restore_publish' ? 'REPUBLICACIÓN' : 'PUBLICACIÓN'}</strong>
          <span>${formatDate(version.created_at)} · ${escapeHTML(version.content?.name || id)}</span>
        </div>
        <div class="cloud-version-actions">
          <button class="studio-button ghost compact" type="button" data-cloud-restore="${Number(version.version_number)}">Restaurar borrador</button>
          <button class="studio-button compact" type="button" data-cloud-restore-publish="${Number(version.version_number)}">Restaurar + publicar</button>
        </div>
      </article>
    `).join('');
  }

  function escapeHTML(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
  }

  function closeHistory() {
    els.historyModal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  async function restoreVersion(versionNumber, publishAfter = false) {
    const id = currentId();
    if (!id) return;
    const prompt = publishAfter
      ? `¿Restaurar v${versionNumber} y publicarla como una nueva versión live?`
      : `¿Restaurar v${versionNumber} como borrador? La versión live actual no cambiará hasta que publiques.`;
    if (!confirm(prompt)) return;
    const { data, error } = await Auth.client.rpc('studio_restore_version', {
      p_plugin_id: id,
      p_version_number: Number(versionNumber)
    });
    if (error) throw error;
    if (!data || typeof data !== 'object') throw new Error('Supabase no devolvió el contenido de la versión.');
    await Studio.replaceCurrentModule({ ...data, id }, { markClean: true });
    const row = state.cloudRows.get(id) || {};
    state.cloudRows.set(id, { ...row, draft_content: { ...data, id } });
    closeHistory();
    if (publishAfter) {
      await publishCurrent();
    } else {
      toast(`v${versionNumber} restaurada como borrador.`);
      updateCurrentStatus();
    }
  }

  function bindEvents() {
    els.gateAction?.addEventListener('click', async () => {
      const action = els.gateAction.dataset.action;
      if (action === 'signin') return Auth?.open?.('signin');
      if (action === 'switch') {
        await Auth?.signOut?.();
        setTimeout(() => Auth?.open?.('signin'), 150);
        return;
      }
      checkAccess();
    });

    els.saveDraft?.addEventListener('click', () => withBusy(els.saveDraft, async () => {
      try { await saveDraft(); } catch (error) { console.error(error); toast(readableError(error)); }
    }));
    els.publish?.addEventListener('click', () => withBusy(els.publish, async () => {
      try { await publishCurrent(); } catch (error) { console.error(error); toast(readableError(error)); }
    }));
    els.unpublish?.addEventListener('click', () => withBusy(els.unpublish, async () => {
      try { await unpublishCurrent(); } catch (error) { console.error(error); toast(readableError(error)); }
    }));
    els.history?.addEventListener('click', () => withBusy(els.history, async () => {
      try { await openHistory(); } catch (error) { console.error(error); toast(readableError(error)); }
    }));

    $$('[data-cloud-history-close]').forEach(button => button.addEventListener('click', closeHistory));
    els.historyList?.addEventListener('click', event => {
      const restore = event.target.closest('[data-cloud-restore]');
      const publish = event.target.closest('[data-cloud-restore-publish]');
      if (!restore && !publish) return;
      const version = restore?.dataset.cloudRestore || publish?.dataset.cloudRestorePublish;
      withBusy(publish || restore, async () => {
        try { await restoreVersion(version, Boolean(publish)); } catch (error) { console.error(error); toast(readableError(error)); }
      });
    });

    window.addEventListener('pluginmatch:auth-state', () => checkAccess());
    window.addEventListener('pluginmatch:studio-ready', () => {
      state.studioReady = true;
      if (state.admin) loadCloudModules({ importDrafts: true });
      else checkAccess();
    });
    window.addEventListener('pluginmatch:studio-module-change', updateCurrentStatus);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !els.historyModal?.hidden) closeHistory();
    });
  }

  bindEvents();
  setButtons(false);
  setGate('loading');
  checkAccess();
})();
