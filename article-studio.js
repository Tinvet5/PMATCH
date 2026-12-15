(() => {
  const Auth = window.PluginMatchAuth;
  const Catalog = window.PluginMatchPublicCatalog;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  const state = {
    admin: false,
    articles: [],
    modules: [],
    stacks: [],
    current: null,
    busy: false,
    search: '',
    authUserId: null,
    recoveryHash: '',
    recoveryNote: '',
    recoveryBusy: false,
    dirty: false
  };

  const els = {
    gate: $('#articleStudioGate'),
    gateTitle: $('#articleStudioGateTitle'),
    gateText: $('#articleStudioGateText'),
    gateAction: $('#articleStudioGateAction'),
    list: $('#articleLibraryList'),
    search: $('#articleLibrarySearch'),
    newBtn: $('#newArticleBtn'),
    title: $('#articleTitleInput'),
    slug: $('#articleSlugInput'),
    subtitle: $('#articleSubtitleInput'),
    excerpt: $('#articleExcerptInput'),
    category: $('#articleCategoryInput'),
    author: $('#articleAuthorInput'),
    tags: $('#articleTagsInput'),
    heroInput: $('#heroImageInput'),
    heroPreview: $('#heroPreview'),
    blocks: $('#articleBlockList'),
    relatedSearch: $('#relatedPluginSearch'),
    relatedResults: $('#relatedPluginResults'),
    relatedList: $('#relatedPluginList'),
    relatedCount: $('#relatedPluginCount'),
    relatedStackSearch: $('#relatedStackSearch'),
    relatedStackResults: $('#relatedStackResults'),
    relatedStackList: $('#relatedStackList'),
    relatedStackCount: $('#relatedStackCount'),
    status: $('#articleStatusLabel'),
    meta: $('#articleStatusMeta'),
    recovery: $('#articleRecoveryStatus'),
    save: $('#saveArticleBtn'),
    publish: $('#publishArticleBtn'),
    unpublish: $('#unpublishArticleBtn'),
    history: $('#historyArticleBtn'),
    historyModal: $('#articleHistoryModal'),
    historyList: $('#articleHistoryList'),
    toast: $('#toast')
  };

  function toast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => els.toast.classList.remove('show'), 2600);
  }

  function escapeHTML(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
  }

  function slugify(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 180);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  const RECOVERY_DB = 'pluginMatchArticleRecoveryDB';
  const RECOVERY_STORE = 'drafts';
  const RECOVERY_VERSION = 1;

  function openRecoveryDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(RECOVERY_DB, RECOVERY_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(RECOVERY_STORE)) db.createObjectStore(RECOVERY_STORE, { keyPath: 'key' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function recoveryStore(mode, operation) {
    const db = await openRecoveryDB();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(RECOVERY_STORE, mode);
        const store = tx.objectStore(RECOVERY_STORE);
        const request = operation(store);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally { db.close(); }
  }

  function recoveryKey(article = state.current) {
    const uid = Auth?.user?.id || state.authUserId || 'unknown';
    return `${uid}:${article?.article_id ? `article:${article.article_id}` : 'new'}`;
  }

  function setRecoveryNote(message = '') {
    state.recoveryNote = message;
    if (els.recovery) els.recovery.textContent = message;
  }

  async function getRecovery(article) {
    try { return await recoveryStore('readonly', store => store.get(recoveryKey(article))); }
    catch (error) { console.warn('Article recovery read:', error); return null; }
  }

  async function deleteRecoveryByKey(key) {
    try { await recoveryStore('readwrite', store => store.delete(key)); }
    catch (error) { console.warn('Article recovery delete:', error); }
  }

  async function persistRecoveryNow() {
    if (!state.current || !Auth?.user || state.recoveryBusy) return;
    try {
      const content = readContent();
      if (!state.dirty) return;
      const signature = JSON.stringify({
        article_id: state.current.article_id || null,
        slug: els.slug.value.trim(),
        status: state.current.status || 'draft',
        version_number: state.current.version_number || 0,
        content
      });
      if (signature === state.recoveryHash) return;
      const snapshot = {
        key: recoveryKey(),
        article_id: state.current.article_id || null,
        slug: els.slug.value.trim(),
        status: state.current.status || 'draft',
        version_number: state.current.version_number || 0,
        content,
        savedAt: new Date().toISOString(),
        userId: Auth.user.id
      };
      state.recoveryBusy = true;
      await recoveryStore('readwrite', store => store.put(snapshot));
      state.recoveryHash = signature;
      setRecoveryNote(`RECUPERACIÓN LOCAL · ${new Date(snapshot.savedAt).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'})}`);
    } catch (error) {
      console.warn('Article recovery write:', error);
      setRecoveryNote('RECUPERACIÓN LOCAL NO DISPONIBLE');
    } finally { state.recoveryBusy = false; }
  }

  async function restoreRecoveryFor(article) {
    const local = await getRecovery(article);
    if (!local?.content) return article;
    const cloudTime = Date.parse(article?.updated_at || article?.created_at || '') || 0;
    const localTime = Date.parse(local.savedAt || '') || 0;
    if (article?.article_id && localTime <= cloudTime + 250) return article;
    const restored = clone(article || {});
    restored.article_id = local.article_id || restored.article_id || null;
    restored.slug = local.slug || restored.slug || '';
    restored.status = local.status || restored.status || 'draft';
    restored.version_number = local.version_number ?? restored.version_number ?? 0;
    restored.draft_content = normalizeContent(local.content);
    state.dirty = true;
    setRecoveryNote(`BORRADOR LOCAL RECUPERADO · ${new Date(local.savedAt).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'})}`);
    toast('BORRADOR LOCAL RECUPERADO ✓');
    return restored;
  }

  async function markCloudSynced(oldKey = null) {
    if (oldKey) await deleteRecoveryByKey(oldKey);
    await deleteRecoveryByKey(recoveryKey());
    state.recoveryHash = '';
    state.dirty = false;
    setRecoveryNote('SIN CAMBIOS LOCALES PENDIENTES');
  }


  async function waitForAuth() {
    if (Auth?.ready) return;
    await new Promise(resolve => {
      const done = () => {
        window.removeEventListener('pluginmatch:auth-state', done);
        resolve();
      };
      window.addEventListener('pluginmatch:auth-state', done, { once: true });
      setTimeout(resolve, 1500);
    });
  }

  function defaultContent() {
    return {
      title: '',
      subtitle: '',
      excerpt: '',
      category: 'PRODUCCIÓN MUSICAL',
      author: Auth?.profile?.display_name || Auth?.profile?.username || 'PLUGIN MATCH',
      tags: [],
      heroImage: '',
      blocks: [{ type: 'paragraph', text: '' }],
      relatedPlugins: [],
      relatedStacks: []
    };
  }

  function normalizeContent(content) {
    const base = defaultContent();
    const source = content && typeof content === 'object' ? content : {};
    return {
      ...base,
      ...source,
      tags: Array.isArray(source.tags) ? source.tags : [],
      blocks: Array.isArray(source.blocks) && source.blocks.length ? source.blocks : base.blocks,
      relatedPlugins: Array.isArray(source.relatedPlugins) ? source.relatedPlugins.map(String).filter(Boolean) : [],
      relatedStacks: Array.isArray(source.relatedStacks) ? source.relatedStacks.map(String).filter(Boolean) : []
    };
  }

  function setGate(mode, message = '') {
    if (mode === 'open') {
      els.gate.hidden = true;
      return;
    }
    els.gate.hidden = false;
    els.gateAction.hidden = true;
    if (mode === 'signedout') {
      els.gateTitle.textContent = 'Inicia sesión para continuar';
      els.gateText.textContent = 'Article Studio está reservado al equipo PLUGIN MATCH.';
      els.gateAction.hidden = false;
      els.gateAction.textContent = 'INICIAR SESIÓN';
      els.gateAction.dataset.action = 'signin';
      return;
    }
    if (mode === 'denied') {
      els.gateTitle.textContent = 'Cuenta sin permisos';
      els.gateText.textContent = 'Esta cuenta no está autorizada como Studio Admin.';
      return;
    }
    if (mode === 'error') {
      els.gateTitle.textContent = 'Article Studio no disponible';
      els.gateText.textContent = message || 'No pudimos validar el acceso.';
      return;
    }
    els.gateTitle.textContent = 'Verificando acceso';
    els.gateText.textContent = 'Comprobando tu cuenta y permisos de edición.';
  }

  function controls(enabled) {
    [els.save, els.publish, els.history].forEach(button => { if (button) button.disabled = !enabled; });
    if (els.unpublish) els.unpublish.disabled = !enabled || state.current?.status !== 'published';
  }

  function status() {
    const article = state.current;
    if (!article) {
      els.status.textContent = 'SIN SELECCIÓN';
      els.meta.textContent = 'Selecciona o crea un artículo';
      controls(false);
      return;
    }
    const pending = article.status === 'published'
      && ((Date.parse(article.updated_at || '') || 0) > (Date.parse(article.published_at || '') || 0) + 1000);
    els.status.textContent = `${(article.status || 'draft').toUpperCase()}${article.version_number ? ` · v${article.version_number}` : ''}${pending ? ' · CAMBIOS SIN PUBLICAR' : ''}`;
    els.meta.textContent = article.status === 'published'
      ? (article.published_at ? `Publicado ${new Date(article.published_at).toLocaleString('es-CL')}` : 'Publicado')
      : (article.status === 'unpublished' ? 'Artículo fuera de Noticias · el borrador se conserva' : 'Borrador editorial');
    controls(true);
  }

  async function loadModules() {
    if (!Catalog?.getModules) {
      state.modules = [];
      return;
    }
    try {
      state.modules = await Catalog.getModules();
    } catch (error) {
      console.warn('Article Studio plugin catalogue:', error);
      state.modules = [];
    }
  }

  async function loadStacks() {
    try {
      const { data, error } = await Auth.client.rpc('get_published_stacks');
      if (error) throw error;
      state.stacks = Array.isArray(data) ? data : [];
    } catch (error) {
      console.warn('Article Studio stack catalogue:', error);
      state.stacks = [];
    }
  }

  async function checkAccess() {
    setGate('loading');
    await waitForAuth();
    if (!Auth?.client) {
      setGate('error', 'Supabase no está disponible.');
      return;
    }
    if (!Auth.user) {
      setGate('signedout');
      return;
    }
    try {
      const { data, error } = await Auth.client.rpc('is_studio_admin');
      if (error) throw error;
      if (data !== true) {
        setGate('denied');
        return;
      }
      state.admin = true;
      state.authUserId = Auth.user.id;
      setGate('open');
      await Promise.all([loadModules(), loadStacks()]);
      await loadArticles();
      if (!state.current) {
        const recoveredNew = await getRecovery({ article_id: null });
        if (recoveredNew?.content) await newArticle();
      }
    } catch (error) {
      console.error(error);
      setGate('error', error.message);
    }
  }

  function articleSearchText(article) {
    const content = article.draft_content || {};
    return `${content.title || ''} ${content.category || ''} ${content.author || ''} ${article.slug || ''}`.toLowerCase();
  }

  function renderList() {
    const query = state.search.trim().toLowerCase();
    const rows = state.articles.filter(article => !query || articleSearchText(article).includes(query));
    els.list.innerHTML = rows.length ? rows.map(article => {
      const content = article.draft_content || {};
      return `<button class="article-library-item${state.current?.article_id === article.article_id ? ' is-active' : ''}" type="button" data-article-id="${article.article_id}">
        <span>${(article.status || 'draft').toUpperCase()}${article.version_number ? ` · v${article.version_number}` : ''}</span>
        <strong>${escapeHTML(content.title || 'Artículo sin título')}</strong>
        <small>${escapeHTML(content.category || 'SIN CATEGORÍA')} · ${escapeHTML(article.slug || '')}</small>
      </button>`;
    }).join('') : '<div class="article-library-item"><small>Sin artículos todavía.</small></div>';
    $$('[data-article-id]', els.list).forEach(button => button.addEventListener('click', () => selectArticle(button.dataset.articleId)));
  }

  async function loadArticles() {
    const { data, error } = await Auth.client.rpc('studio_list_articles');
    if (error) throw error;
    state.articles = Array.isArray(data) ? data : [];
    renderList();
    if (state.current) {
      const fresh = state.articles.find(article => article.article_id === state.current.article_id);
      if (fresh) {
        state.current = clone(fresh);
        state.current.draft_content = normalizeContent(state.current.draft_content);
        fillForm();
      }
    }
    status();
  }

  async function selectArticle(id) {
    await persistRecoveryNow();
    const row = state.articles.find(article => article.article_id === id);
    if (!row) return;
    let next = clone(row);
    next.draft_content = normalizeContent(next.draft_content);
    state.dirty = false;
    next = await restoreRecoveryFor(next);
    state.current = next;
    state.recoveryHash = '';
    fillForm();
    renderList();
    status();
  }

  async function newArticle({ forceBlank = false } = {}) {
    await persistRecoveryNow();
    state.dirty = false;
    if (forceBlank) await deleteRecoveryByKey(recoveryKey({ article_id: null }));
    const recovered = forceBlank ? null : await getRecovery({ article_id: null });
    if (recovered?.content) {
      state.current = await restoreRecoveryFor({ article_id: null, slug: recovered.slug || '', status: recovered.status || 'draft', draft_content: defaultContent(), version_number: recovered.version_number || 0 });
    } else {
      state.current = {
        article_id: null,
        slug: '',
        status: 'draft',
        draft_content: defaultContent(),
        version_number: 0
      };
      state.dirty = false;
      setRecoveryNote('NUEVO BORRADOR · RECUPERACIÓN ACTIVA');
    }
    state.recoveryHash = '';
    fillForm();
    renderList();
    status();
    els.title.focus();
  }

  function moduleById(id) {
    const raw = String(id || '').trim();
    if (!raw) return null;
    return state.modules.find(module => String(module.id) === raw)
      || state.modules.find(module => Catalog?.normalize?.(module.id) === Catalog?.normalize?.(raw))
      || null;
  }

  function moduleLabel(module) {
    if (!module) return '';
    return `${module.name || 'Plugin'}${module.developer ? ` — ${module.developer}` : ''}`;
  }

  function moduleMeta(module) {
    if (!module) return '';
    return [module.category, module.subtype].filter(Boolean).join(' · ') || Catalog?.familyFor?.(module)?.label || '';
  }

  function searchModules(query, excluded = new Set(), limit = 8) {
    const q = String(query || '').trim();
    const source = state.modules.filter(module => !excluded.has(String(module.id)));
    if (!q) return source.slice(0, limit);
    return source
      .map(module => ({ module, score: Catalog?.searchScore ? Catalog.searchScore(module, q) : 0 }))
      .filter(entry => entry.score > 0)
      .sort((a, b) => b.score - a.score || String(a.module.name).localeCompare(String(b.module.name), 'es'))
      .slice(0, limit)
      .map(entry => entry.module);
  }

  function fillForm() {
    const content = normalizeContent(state.current?.draft_content);
    state.current.draft_content = content;
    els.title.value = content.title || '';
    els.slug.value = state.current?.slug || slugify(content.title);
    els.subtitle.value = content.subtitle || '';
    els.excerpt.value = content.excerpt || '';
    els.category.value = content.category || 'PRODUCCIÓN MUSICAL';
    els.author.value = content.author || 'PLUGIN MATCH';
    els.tags.value = content.tags.join(', ');
    renderHero(content.heroImage || '');
    renderBlocks(content.blocks);
    renderRelatedPlugins(content.relatedPlugins);
    renderRelatedStacks(content.relatedStacks);
  }

  function readContent() {
    return {
      title: els.title.value.trim(),
      subtitle: els.subtitle.value.trim(),
      excerpt: els.excerpt.value.trim(),
      category: els.category.value,
      author: els.author.value.trim() || 'PLUGIN MATCH',
      tags: els.tags.value.split(',').map(value => value.trim()).filter(Boolean),
      heroImage: state.current?.draft_content?.heroImage || '',
      blocks: readBlocks(),
      relatedPlugins: readRelatedPlugins(),
      relatedStacks: readRelatedStacks()
    };
  }

  function renderHero(src) {
    els.heroPreview.innerHTML = src ? `<img src="${escapeHTML(src)}" alt="Hero preview">` : '<span>SIN IMAGEN</span>';
  }

  function inlinePluginBody(block) {
    const plugin = moduleById(block.pluginId);
    const label = plugin ? moduleLabel(plugin) : '';
    const preview = plugin ? `<div class="article-plugin-selected-card">
      <span>${escapeHTML(plugin.developer || 'DESARROLLADOR')}</span>
      <strong>${escapeHTML(plugin.name || 'Plugin')}</strong>
      <small>${escapeHTML(moduleMeta(plugin))}</small>
    </div>` : '<div class="article-plugin-selected-card is-empty"><strong>NINGÚN PLUGIN SELECCIONADO</strong><small>Busca por nombre, desarrollador o tipo.</small></div>';
    return `<div class="article-plugin-picker">
      <label><span>Plugin</span><input type="search" data-inline-plugin-search autocomplete="off" placeholder="Buscar plugin…" value="${escapeHTML(label)}"></label>
      <input type="hidden" data-block-field="pluginId" value="${escapeHTML(block.pluginId || '')}">
      <div class="article-plugin-search-results" data-inline-plugin-results hidden></div>
      <div data-inline-plugin-preview>${preview}</div>
    </div>`;
  }

  function blockTemplate(block, index) {
    const type = block.type || 'paragraph';
    const labels = {
      paragraph: 'PÁRRAFO',
      heading: 'TÍTULO',
      quote: 'CITA',
      image: 'IMAGEN',
      video: 'VIDEO',
      plugin: 'PLUGIN'
    };
    let body = '';
    if (['paragraph', 'heading', 'quote'].includes(type)) {
      body = `<textarea data-block-field="text" rows="${type === 'paragraph' ? 5 : 3}" placeholder="Escribe aquí…">${escapeHTML(block.text || '')}</textarea>`;
    }
    if (type === 'image') {
      body = `<div class="block-image-preview">${block.src ? `<img src="${escapeHTML(block.src)}" alt="">` : 'SIN IMAGEN'}</div>
        <label class="article-upload-zone"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-block-image hidden><strong>SUBIR IMAGEN</strong><span>Se alojará en article-media</span></label>
        <input data-block-field="caption" type="text" placeholder="Pie de imagen" value="${escapeHTML(block.caption || '')}">`;
    }
    if (type === 'video') {
      body = `<input data-block-field="url" type="url" placeholder="YouTube, Vimeo o URL externa" value="${escapeHTML(block.url || '')}">
        <input data-block-field="caption" type="text" placeholder="Pie del video" value="${escapeHTML(block.caption || '')}">`;
    }
    if (type === 'plugin') body = inlinePluginBody(block);

    return `<div class="article-editor-block" data-block-index="${index}" data-block-type="${type}">
      <div class="article-editor-block-head"><strong>${labels[type] || type.toUpperCase()}</strong><div class="article-editor-block-actions">
        <button type="button" data-block-up title="Subir">↑</button>
        <button type="button" data-block-down title="Bajar">↓</button>
        <button type="button" data-block-remove title="Eliminar">×</button>
      </div></div>${body}
    </div>`;
  }

  function renderBlocks(blocks) {
    const safeBlocks = Array.isArray(blocks) && blocks.length ? blocks : [{ type: 'paragraph', text: '' }];
    state.current.draft_content.blocks = safeBlocks;
    els.blocks.innerHTML = safeBlocks.map(blockTemplate).join('');
    bindBlockEvents();
  }

  function readBlocks() {
    return $$('.article-editor-block', els.blocks).map(element => {
      const type = element.dataset.blockType;
      if (['paragraph', 'heading', 'quote'].includes(type)) {
        return { type, text: element.querySelector('[data-block-field="text"]')?.value || '' };
      }
      if (type === 'image') {
        const existing = state.current?.draft_content?.blocks?.[Number(element.dataset.blockIndex)] || {};
        return {
          type,
          src: existing.src || '',
          caption: element.querySelector('[data-block-field="caption"]')?.value || ''
        };
      }
      if (type === 'video') {
        return {
          type,
          url: element.querySelector('[data-block-field="url"]')?.value || '',
          caption: element.querySelector('[data-block-field="caption"]')?.value || ''
        };
      }
      if (type === 'plugin') {
        return { type, pluginId: element.querySelector('[data-block-field="pluginId"]')?.value || '' };
      }
      return { type: 'paragraph', text: '' };
    });
  }

  function renderInlineSearchResults(blockElement, query) {
    const results = $('[data-inline-plugin-results]', blockElement);
    if (!results) return;
    const currentId = $('[data-block-field="pluginId"]', blockElement)?.value || '';
    const matches = searchModules(query, new Set(currentId ? [currentId] : []));
    results.innerHTML = matches.length ? matches.map(module => `<button type="button" data-inline-plugin-id="${escapeHTML(module.id)}">
      <span>${escapeHTML(module.developer || 'DESARROLLADOR')}</span>
      <strong>${escapeHTML(module.name || 'Plugin')}</strong>
      <small>${escapeHTML(moduleMeta(module))}</small>
    </button>`).join('') : '<div class="article-plugin-search-empty">Sin coincidencias.</div>';
    results.hidden = false;
    $$('[data-inline-plugin-id]', results).forEach(button => button.addEventListener('click', () => {
      const plugin = moduleById(button.dataset.inlinePluginId);
      const hidden = $('[data-block-field="pluginId"]', blockElement);
      const search = $('[data-inline-plugin-search]', blockElement);
      const preview = $('[data-inline-plugin-preview]', blockElement);
      if (!plugin || !hidden || !search || !preview) return;
      hidden.value = plugin.id;
      search.value = moduleLabel(plugin);
      preview.innerHTML = `<div class="article-plugin-selected-card"><span>${escapeHTML(plugin.developer || 'DESARROLLADOR')}</span><strong>${escapeHTML(plugin.name || 'Plugin')}</strong><small>${escapeHTML(moduleMeta(plugin))}</small></div>`;
      results.hidden = true;
    }));
  }

  function bindBlockEvents() {
    $$('.article-editor-block', els.blocks).forEach(element => {
      const index = Number(element.dataset.blockIndex);
      element.querySelector('[data-block-remove]')?.addEventListener('click', () => {
        const blocks = readBlocks();
        blocks.splice(index, 1);
        renderBlocks(blocks);
      });
      element.querySelector('[data-block-up]')?.addEventListener('click', () => moveBlock(index, -1));
      element.querySelector('[data-block-down]')?.addEventListener('click', () => moveBlock(index, 1));
      element.querySelector('[data-block-image]')?.addEventListener('change', async event => {
        const file = event.target.files?.[0];
        if (!file) return;
        const data = await readFile(file);
        const blocks = readBlocks();
        blocks[index] = { ...blocks[index], type: 'image', src: data, _fileName: file.name, _mime: file.type };
        renderBlocks(blocks);
      });
      const inlineSearch = element.querySelector('[data-inline-plugin-search]');
      if (inlineSearch) {
        inlineSearch.addEventListener('focus', () => renderInlineSearchResults(element, inlineSearch.value));
        inlineSearch.addEventListener('input', () => renderInlineSearchResults(element, inlineSearch.value));
      }
    });
  }

  document.addEventListener('click', event => {
    if (!event.target.closest('.article-plugin-picker')) {
      $$('[data-inline-plugin-results]').forEach(results => { results.hidden = true; });
    }
    if (!event.target.closest('.related-plugin-selector')) {
      if (els.relatedResults) els.relatedResults.hidden = true;
    }
    if (!event.target.closest('.related-stack-selector')) {
      if (els.relatedStackResults) els.relatedStackResults.hidden = true;
    }
  });

  function moveBlock(index, direction) {
    const blocks = readBlocks();
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    [blocks[index], blocks[target]] = [blocks[target], blocks[index]];
    renderBlocks(blocks);
  }

  function addBlock(type) {
    const blocks = readBlocks();
    if (type === 'image') blocks.push({ type, src: '', caption: '' });
    else if (type === 'video') blocks.push({ type, url: '', caption: '' });
    else if (type === 'plugin') blocks.push({ type, pluginId: '' });
    else blocks.push({ type, text: '' });
    renderBlocks(blocks);
    els.blocks.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function readRelatedPlugins() {
    return $$('[data-related-plugin-id]', els.relatedList).map(item => item.dataset.relatedPluginId).filter(Boolean);
  }

  function renderRelatedPlugins(ids = []) {
    const uniqueIds = [...new Set((ids || []).map(String).filter(Boolean))];
    if (state.current?.draft_content) state.current.draft_content.relatedPlugins = uniqueIds;
    if (els.relatedCount) els.relatedCount.textContent = `${uniqueIds.length} ${uniqueIds.length === 1 ? 'PLUGIN' : 'PLUGINS'}`;
    if (!uniqueIds.length) {
      els.relatedList.innerHTML = '<div class="related-plugin-editor-empty">Todavía no hay plugins relacionados. Usa el buscador para añadirlos.</div>';
      return;
    }
    els.relatedList.innerHTML = uniqueIds.map((id, index) => {
      const module = moduleById(id);
      return `<div class="related-plugin-editor-item" data-related-plugin-id="${escapeHTML(id)}">
        <div><span>${escapeHTML(module?.developer || 'PLUGIN')}</span><strong>${escapeHTML(module?.name || id)}</strong><small>${escapeHTML(module ? moduleMeta(module) : id)}</small></div>
        <div class="related-plugin-editor-actions">
          <button type="button" data-related-up="${index}" aria-label="Subir">↑</button>
          <button type="button" data-related-down="${index}" aria-label="Bajar">↓</button>
          <button type="button" data-related-remove="${index}" aria-label="Quitar">×</button>
        </div>
      </div>`;
    }).join('');
    $$('[data-related-up]', els.relatedList).forEach(button => button.addEventListener('click', () => moveRelated(Number(button.dataset.relatedUp), -1)));
    $$('[data-related-down]', els.relatedList).forEach(button => button.addEventListener('click', () => moveRelated(Number(button.dataset.relatedDown), 1)));
    $$('[data-related-remove]', els.relatedList).forEach(button => button.addEventListener('click', () => {
      const idsNow = readRelatedPlugins();
      idsNow.splice(Number(button.dataset.relatedRemove), 1);
      renderRelatedPlugins(idsNow);
    }));
  }

  function moveRelated(index, direction) {
    const ids = readRelatedPlugins();
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    renderRelatedPlugins(ids);
  }

  function renderRelatedSearch(query) {
    if (!els.relatedResults) return;
    if (!state.current) {
      els.relatedResults.innerHTML = '<div class="article-plugin-search-empty">Selecciona o crea un artículo primero.</div>';
      els.relatedResults.hidden = false;
      return;
    }
    const excluded = new Set(readRelatedPlugins());
    const matches = searchModules(query, excluded);
    els.relatedResults.innerHTML = matches.length ? matches.map(module => `<button type="button" data-related-result="${escapeHTML(module.id)}">
      <span>${escapeHTML(module.developer || 'DESARROLLADOR')}</span>
      <strong>${escapeHTML(module.name || 'Plugin')}</strong>
      <small>${escapeHTML(moduleMeta(module))}</small>
    </button>`).join('') : '<div class="article-plugin-search-empty">Sin coincidencias.</div>';
    els.relatedResults.hidden = false;
    $$('[data-related-result]', els.relatedResults).forEach(button => button.addEventListener('click', () => {
      const ids = readRelatedPlugins();
      ids.push(button.dataset.relatedResult);
      renderRelatedPlugins(ids);
      els.relatedSearch.value = '';
      els.relatedResults.hidden = true;
    }));
  }

  function readRelatedStacks() {
    return $$('[data-related-stack-id]', els.relatedStackList).map(item => item.dataset.relatedStackId).filter(Boolean);
  }

  function renderRelatedStacks(ids = []) {
    const uniqueIds = [...new Set((ids || []).map(String).filter(Boolean))];
    if (state.current?.draft_content) state.current.draft_content.relatedStacks = uniqueIds;
    if (els.relatedStackCount) els.relatedStackCount.textContent = `${uniqueIds.length} ${uniqueIds.length === 1 ? 'STACK' : 'STACKS'}`;
    if (!els.relatedStackList) return;
    if (!uniqueIds.length) {
      els.relatedStackList.innerHTML = '<div class="related-plugin-editor-empty">Todavía no hay Stacks relacionados. Usa el buscador para añadir cadenas publicadas.</div>';
      return;
    }
    els.relatedStackList.innerHTML = uniqueIds.map((id,index) => {
      const stack = state.stacks.find(item => String(item.stack_id) === String(id));
      return `<div class="related-plugin-editor-item" data-related-stack-id="${escapeHTML(id)}"><div><span>${stack?.is_editorial ? 'PLUGIN MATCH OFFICIAL' : 'STACK'}</span><strong>${escapeHTML(stack?.title || id)}</strong><small>${escapeHTML(stack ? `${stack.category || 'MIXING'} · ${Number(stack.item_count || 0)} plugins` : id)}</small></div><div class="related-plugin-editor-actions"><button type="button" data-stack-up="${index}" aria-label="Subir">↑</button><button type="button" data-stack-down="${index}" aria-label="Bajar">↓</button><button type="button" data-stack-remove="${index}" aria-label="Quitar">×</button></div></div>`;
    }).join('');
    $$('[data-stack-up]',els.relatedStackList).forEach(button=>button.addEventListener('click',()=>moveRelatedStack(Number(button.dataset.stackUp),-1)));
    $$('[data-stack-down]',els.relatedStackList).forEach(button=>button.addEventListener('click',()=>moveRelatedStack(Number(button.dataset.stackDown),1)));
    $$('[data-stack-remove]',els.relatedStackList).forEach(button=>button.addEventListener('click',()=>{ const idsNow=readRelatedStacks(); idsNow.splice(Number(button.dataset.stackRemove),1); renderRelatedStacks(idsNow); }));
  }

  function moveRelatedStack(index,direction) {
    const ids=readRelatedStacks(); const target=index+direction; if(target<0||target>=ids.length)return; [ids[index],ids[target]]=[ids[target],ids[index]]; renderRelatedStacks(ids);
  }

  function renderRelatedStackSearch(query) {
    if (!els.relatedStackResults) return;
    if (!state.current) { els.relatedStackResults.innerHTML='<div class="article-plugin-search-empty">Selecciona o crea un artículo primero.</div>'; els.relatedStackResults.hidden=false; return; }
    const excluded=new Set(readRelatedStacks()); const q=String(query||'').trim().toLowerCase();
    const matches=state.stacks.filter(stack=>!excluded.has(String(stack.stack_id))).filter(stack=>!q||`${stack.title||''} ${stack.category||''} ${stack.owner_name||''}`.toLowerCase().includes(q)).slice(0,8);
    els.relatedStackResults.innerHTML=matches.length?matches.map(stack=>`<button type="button" data-related-stack-result="${escapeHTML(stack.stack_id)}"><span>${stack.is_editorial?'PLUGIN MATCH OFFICIAL':'COMMUNITY STACK'}</span><strong>${escapeHTML(stack.title||'Stack')}</strong><small>${escapeHTML(`${stack.category||'MIXING'} · ${Number(stack.item_count||0)} plugins`)}</small></button>`).join(''):'<div class="article-plugin-search-empty">Sin coincidencias.</div>';
    els.relatedStackResults.hidden=false;
    $$('[data-related-stack-result]',els.relatedStackResults).forEach(button=>button.addEventListener('click',()=>{ const ids=readRelatedStacks(); ids.push(button.dataset.relatedStackResult); renderRelatedStacks(ids); els.relatedStackSearch.value=''; els.relatedStackResults.hidden=true; }));
  }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function dataUrlToBlob(dataUrl) {
    const match = /^data:([^;,]+);base64,(.+)$/i.exec(String(dataUrl || ''));
    if (!match) throw new Error('Formato de imagen inválido');
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: match[1] });
  }

  function extFor(mime) {
    if (mime === 'image/png') return 'png';
    if (mime === 'image/webp') return 'webp';
    if (mime === 'image/gif') return 'gif';
    return 'jpg';
  }

  async function uploadDataUrl(dataUrl, folder, label) {
    if (!String(dataUrl || '').startsWith('data:')) return dataUrl;
    const blob = dataUrlToBlob(dataUrl);
    const ext = extFor(blob.type);
    const path = `${slugify(folder || 'article')}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${slugify(label || 'image')}.${ext}`;
    const { error } = await Auth.client.storage.from('article-media').upload(path, blob, { contentType: blob.type, upsert: false });
    if (error) throw error;
    return Auth.client.storage.from('article-media').getPublicUrl(path).data.publicUrl;
  }

  async function prepareMedia(content) {
    const folder = els.slug.value.trim() || slugify(content.title) || 'article';
    content.heroImage = await uploadDataUrl(content.heroImage, folder, 'hero');
    for (let i = 0; i < content.blocks.length; i += 1) {
      const block = content.blocks[i];
      if (block.type === 'image' && block.src) block.src = await uploadDataUrl(block.src, folder, `block-${i + 1}`);
    }
    return content;
  }

  async function saveDraft({ silent = false } = {}) {
    if (!state.current || state.busy) return null;
    state.busy = true;
    controls(false);
    try {
      const previousRecoveryKey = recoveryKey();
      let content = readContent();
      if (!content.title) throw new Error('Añade un título antes de guardar.');
      const slug = slugify(els.slug.value || content.title);
      if (!slug) throw new Error('Añade un slug válido.');
      content = await prepareMedia(content);
      state.current.draft_content = content;
      els.slug.value = slug;
      const { data, error } = await Auth.client.rpc('studio_save_article_draft', {
        p_article_id: state.current.article_id || null,
        p_slug: slug,
        p_content: content
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (row) {
        state.current.article_id = row.article_id;
        state.current.slug = row.slug;
        state.current.status = row.status;
        state.current.version_number = row.version_number;
        state.current.updated_at = row.updated_at;
      }
      await markCloudSynced(previousRecoveryKey);
      if (!silent) toast('BORRADOR GUARDADO ✓');
      await loadArticles();
      return state.current;
    } catch (error) {
      console.error(error);
      toast(error.message || 'No pudimos guardar.');
      return null;
    } finally {
      state.busy = false;
      status();
    }
  }

  async function publish() {
    const saved = await saveDraft({ silent: true });
    if (!saved?.article_id) return;
    state.busy = true;
    controls(false);
    try {
      const { error } = await Auth.client.rpc('studio_publish_article', { p_article_id: saved.article_id });
      if (error) throw error;
      toast('ARTÍCULO PUBLICADO ✓');
      await loadArticles();
      const fresh = state.articles.find(article => article.article_id === saved.article_id);
      if (fresh) {
        state.current = clone(fresh);
        state.current.draft_content = normalizeContent(state.current.draft_content);
        fillForm();
        renderList();
        status();
      }
    } catch (error) {
      console.error(error);
      toast(error.message || 'No pudimos publicar.');
    } finally {
      state.busy = false;
      status();
    }
  }

  async function unpublish() {
    if (!state.current?.article_id || !confirm('¿Despublicar este artículo? El borrador se conservará.')) return;
    const { error } = await Auth.client.rpc('studio_unpublish_article', { p_article_id: state.current.article_id });
    if (error) return toast(error.message);
    toast('ARTÍCULO DESPUBLICADO');
    await loadArticles();
    selectArticle(state.current.article_id);
  }

  async function openHistory() {
    if (!state.current?.article_id) return;
    const { data, error } = await Auth.client.rpc('studio_article_history', { p_article_id: state.current.article_id });
    if (error) return toast(error.message);
    els.historyList.innerHTML = (data || []).map(version => `<div class="article-history-item">
      <strong>VERSIÓN ${version.version_number}</strong>
      <span>${new Date(version.published_at).toLocaleString('es-CL')}</span>
      <div class="article-history-actions"><button type="button" data-restore="${version.version_number}" data-republish="false">RESTAURAR BORRADOR</button><button type="button" data-restore="${version.version_number}" data-republish="true">RESTAURAR + PUBLICAR</button></div>
    </div>`).join('') || '<div class="article-history-item"><span>Aún no hay versiones publicadas.</span></div>';
    $$('[data-restore]', els.historyList).forEach(button => button.addEventListener('click', () => restoreVersion(Number(button.dataset.restore), button.dataset.republish === 'true')));
    els.historyModal.hidden = false;
  }

  async function restoreVersion(version, republish) {
    if (!state.current?.article_id) return;
    const { error } = await Auth.client.rpc('studio_restore_article_version', {
      p_article_id: state.current.article_id,
      p_version_number: version,
      p_republish: republish
    });
    if (error) return toast(error.message);
    els.historyModal.hidden = true;
    toast(republish ? 'VERSIÓN RESTAURADA Y PUBLICADA ✓' : 'VERSIÓN RESTAURADA COMO BORRADOR ✓');
    await loadArticles();
    selectArticle(state.current.article_id);
  }

  els.gateAction.addEventListener('click', () => Auth?.open?.('signin'));
  els.newBtn.addEventListener('click', () => newArticle({ forceBlank: true }));
  els.search.addEventListener('input', event => {
    state.search = event.target.value;
    renderList();
  });
  els.title.addEventListener('input', () => {
    if (!state.current?.article_id) els.slug.value = slugify(els.title.value);
  });
  els.heroInput.addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file || !state.current) return;
    const data = await readFile(file);
    state.current.draft_content.heroImage = data;
    renderHero(data);
  });
  $$('[data-add-block]').forEach(button => button.addEventListener('click', () => addBlock(button.dataset.addBlock)));
  els.relatedSearch?.addEventListener('focus', () => renderRelatedSearch(els.relatedSearch.value));
  els.relatedSearch?.addEventListener('input', () => renderRelatedSearch(els.relatedSearch.value));
  els.relatedStackSearch?.addEventListener('focus', () => renderRelatedStackSearch(els.relatedStackSearch.value));
  els.relatedStackSearch?.addEventListener('input', () => renderRelatedStackSearch(els.relatedStackSearch.value));
  els.save.addEventListener('click', () => saveDraft());
  els.publish.addEventListener('click', publish);
  els.unpublish.addEventListener('click', unpublish);
  els.history.addEventListener('click', openHistory);
  $$('[data-history-close]').forEach(button => button.addEventListener('click', () => { els.historyModal.hidden = true; }));
  window.addEventListener('pluginmatch:auth-state', () => {
    const nextUserId = Auth?.user?.id || null;
    if (nextUserId === state.authUserId) return;
    persistRecoveryNow();
    state.admin = false;
    state.current = null;
    state.authUserId = nextUserId;
    checkAccess();
  });

  document.querySelector('.article-editor')?.addEventListener('input', () => { state.dirty = true; }, true);
  document.querySelector('.article-editor')?.addEventListener('change', () => { state.dirty = true; }, true);
  document.querySelector('.article-editor')?.addEventListener('click', event => {
    if (event.target.closest('[data-add-block],[data-block-remove],[data-block-up],[data-block-down],[data-related-up],[data-related-down],[data-related-remove],[data-related-stack-up],[data-related-stack-down],[data-related-stack-remove]')) state.dirty = true;
  }, true);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persistRecoveryNow(); });
  window.addEventListener('pagehide', () => { persistRecoveryNow(); });
  setInterval(() => { if (document.visibilityState === 'visible') persistRecoveryNow(); }, 1800);

  checkAccess();
})();
