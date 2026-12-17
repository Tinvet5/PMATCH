(() => {
  const Auth = window.PluginMatchAuth;
  const Catalog = window.PluginMatchPublicCatalog;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const state = { admin: false, stacks: [], modules: [], current: null, busy: false, search: '', slugTouched: false, dragIndex: null };

  const els = {
    gate: $('#stackBuilderGate'), gateTitle: $('#stackBuilderGateTitle'), gateText: $('#stackBuilderGateText'), gateAction: $('#stackBuilderGateAction'),
    list: $('#stackLibraryList'), listSearch: $('#stackLibrarySearch'), newBtn: $('#newStackBtn'),
    title: $('#stackTitleInput'), slug: $('#stackSlugInput'), category: $('#stackCategoryInput'), description: $('#stackDescriptionInput'),
    officialWrap: $('#stackOfficialWrap'), official: $('#stackOfficialInput'), pluginSearch: $('#stackPluginSearch'), pluginResults: $('#stackPluginResults'), chain: $('#stackChainEditor'), stepCount: $('#stackStepCount'), chainPrev: $('#builderChainPrev'), chainNext: $('#builderChainNext'),
    status: $('#stackStatusLabel'), meta: $('#stackStatusMeta'), save: $('#saveStackDraftBtn'), publish: $('#publishStackBtn'), unpublish: $('#unpublishStackBtn'), del: $('#deleteStackBtn'),
    previewTitle: $('#stackPreviewTitle'), previewMeta: $('#stackPreviewMeta'), publicLink: $('#stackPublicPreviewLink'), toast: $('#toast')
  };

  function escapeHTML(value) { const div = document.createElement('div'); div.textContent = String(value ?? ''); return div.innerHTML; }
  function toast(message) { if (!els.toast) return; els.toast.textContent = message; els.toast.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => els.toast.classList.remove('show'), 2500); }
  function slugify(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 180); }
  function tempKey() { return crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
  async function waitForAuth() { if (Auth?.ready) return; await new Promise(resolve => { const done = () => { window.removeEventListener('pluginmatch:auth-state', done); resolve(); }; window.addEventListener('pluginmatch:auth-state', done, { once: true }); setTimeout(resolve, 1500); }); }

  function setGate(mode, message = '') {
    if (mode === 'open') { els.gate.hidden = true; return; }
    els.gate.hidden = false; els.gateAction.hidden = true;
    if (mode === 'signedout') { els.gateTitle.textContent = 'Inicia sesión para crear Stacks'; els.gateText.textContent = 'Los Stacks de comunidad están vinculados a tu cuenta PLUGIN MATCH.'; els.gateAction.hidden = false; return; }
    if (mode === 'error') { els.gateTitle.textContent = 'Stack Builder no disponible'; els.gateText.textContent = message || 'No pudimos cargar tu espacio de trabajo.'; return; }
    els.gateTitle.textContent = 'Verificando cuenta'; els.gateText.textContent = 'Cargando tu biblioteca de Stacks.';
  }

  function blankStack() {
    return { stack_id: null, slug: '', title: '', description: '', category: 'MIXING', status: 'draft', is_editorial: false, source_stack_id: null, published_at: null, items: [] };
  }

  function moduleFor(id) { const raw = String(id || ''); return state.modules.find(module => String(module.id) === raw) || state.modules.find(module => Catalog?.normalize?.(module.id) === Catalog?.normalize?.(raw)) || null; }
  function moduleMeta(module) { return [module?.category, module?.subtype].filter(Boolean).join(' · ') || Catalog?.familyFor?.(module)?.label || 'PLUGIN'; }
  function moduleLabel(module) { return `${module?.name || 'Plugin'} · ${module?.developer || 'Desarrollador'}`; }
  function searchModules(query, limit = 10) {
    const q = String(query || '').trim();
    const source = state.modules;
    if (!q) return source.slice(0, limit);
    return source.map(module => ({ module, score: Catalog?.searchScore ? Catalog.searchScore(module, q) : 0 })).filter(entry => entry.score > 0).sort((a,b) => b.score-a.score || String(a.module.name).localeCompare(String(b.module.name),'es')).slice(0,limit).map(entry => entry.module);
  }

  function setBusy(value) { state.busy = Boolean(value); [els.save,els.publish,els.unpublish,els.del,els.newBtn].forEach(button => { if (button) button.disabled = value || (button !== els.newBtn && !state.current); }); }

  function updateStatus() {
    const current = state.current;
    if (!current) {
      els.status.textContent = 'SIN SELECCIÓN'; els.meta.textContent = 'Selecciona o crea un Stack';
      [els.save,els.publish,els.unpublish,els.del].forEach(button => { if (button) button.disabled = true; });
      return;
    }
    const published = current.status === 'published';
    els.status.textContent = `${(current.status || 'draft').toUpperCase()}${current.is_editorial ? ' · OFFICIAL' : ''}`;
    els.meta.textContent = published ? 'Los cambios guardados siguen privados hasta volver a publicar.' : (current.status === 'unpublished' ? 'Fuera del directorio público · el borrador se conserva.' : 'Borrador privado');
    els.save.disabled = state.busy; els.publish.disabled = state.busy; els.del.disabled = state.busy || !current.stack_id; els.unpublish.disabled = state.busy || !published;
    els.publicLink.hidden = !published || !current.slug;
    if (published && current.slug) els.publicLink.href = `stack.html?slug=${encodeURIComponent(current.slug)}`;
  }

  function updatePreview() {
    if (!state.current) return;
    const title = els.title.value.trim() || 'STACK SIN TÍTULO';
    const count = state.current.items?.length || 0;
    els.previewTitle.textContent = title.toUpperCase();
    els.previewMeta.textContent = `${count} ${count === 1 ? 'PLUGIN' : 'PLUGINS'} · ${els.category.value || 'MIXING'}`;
  }

  function renderLibrary() {
    const q = state.search.trim().toLowerCase();
    const rows = state.stacks.filter(stack => !q || `${stack.title || ''} ${stack.category || ''} ${stack.slug || ''}`.toLowerCase().includes(q));
    els.list.innerHTML = rows.length ? rows.map(stack => `<button class="stack-library-item${state.current?.stack_id === stack.stack_id ? ' is-active' : ''}" type="button" data-stack-id="${escapeHTML(stack.stack_id)}"><span>${escapeHTML((stack.status || 'draft').toUpperCase())}${stack.is_editorial ? ' · OFFICIAL' : ''}</span><strong>${escapeHTML(stack.title || 'Stack sin título')}</strong><small>${escapeHTML(stack.category || 'MIXING')} · ${Number(stack.item_count || 0)} pasos</small></button>`).join('') : '<div class="stack-chain-empty">No hay Stacks en esta biblioteca.</div>';
    $$('[data-stack-id]', els.list).forEach(button => button.addEventListener('click', () => loadStack(button.dataset.stackId)));
  }

  function renderPluginResults(query = '') {
    const matches = searchModules(query);
    els.pluginResults.innerHTML = matches.length ? matches.map(module => `<button type="button" data-add-plugin="${escapeHTML(module.id)}"><div><span>${escapeHTML(module.developer || 'DESARROLLADOR')}</span><strong>${escapeHTML(module.name || 'Plugin')}</strong></div><small>${escapeHTML(moduleMeta(module))}</small></button>`).join('') : '<div class="stack-chain-empty">Sin coincidencias.</div>';
    els.pluginResults.hidden = false;
    $$('[data-add-plugin]', els.pluginResults).forEach(button => button.addEventListener('click', () => {
      const module = moduleFor(button.dataset.addPlugin); if (!module || !state.current) return;
      state.current.items.push({ key: tempKey(), pluginId: String(module.id), note: '' });
      els.pluginSearch.value = ''; els.pluginResults.hidden = true; renderChain(); requestAnimationFrame(() => els.chain.scrollTo({ left: els.chain.scrollWidth, behavior: 'smooth' })); updatePreview();
    }));
  }

  function renderChain() {
    const items = state.current?.items || [];
    els.stepCount.textContent = `${items.length} ${items.length === 1 ? 'PASO' : 'PASOS'}`;
    if (!items.length) { els.chain.innerHTML = '<div class="stack-chain-empty">Busca un plugin arriba para comenzar tu cadena.<br>El flujo de señal avanza de izquierda a derecha.</div>'; updatePreview(); requestAnimationFrame(updateChainEditorArrows); return; }
    els.chain.innerHTML = items.map((item,index) => {
      const module = moduleFor(item.pluginId);
      return `<div class="stack-chain-editor-item" draggable="true" data-chain-index="${index}"><div class="stack-drag-handle" title="Arrastrar para reordenar">${String(index+1).padStart(2,'0')}</div><div class="stack-item-copy"><span>${escapeHTML(module?.developer || 'PLUGIN')}</span><strong>${escapeHTML(module?.name || item.pluginId)}</strong><small>${escapeHTML(module ? moduleMeta(module) : item.pluginId)}</small></div><div class="stack-item-actions"><button type="button" data-item-up="${index}" title="Mover a la izquierda" aria-label="Mover a la izquierda">←</button><button type="button" data-item-down="${index}" title="Mover a la derecha" aria-label="Mover a la derecha">→</button><button type="button" data-item-remove="${index}" title="Quitar">×</button></div><textarea class="stack-item-note" rows="2" maxlength="1200" data-item-note="${index}" placeholder="¿Qué hace este plugin en esta etapa?">${escapeHTML(item.note || '')}</textarea></div>`;
    }).join('');

    $$('[data-item-note]', els.chain).forEach(area => area.addEventListener('input', () => { const index = Number(area.dataset.itemNote); if (state.current?.items[index]) state.current.items[index].note = area.value; }));
    $$('[data-item-up]', els.chain).forEach(button => button.addEventListener('click', () => moveItem(Number(button.dataset.itemUp),-1)));
    $$('[data-item-down]', els.chain).forEach(button => button.addEventListener('click', () => moveItem(Number(button.dataset.itemDown),1)));
    $$('[data-item-remove]', els.chain).forEach(button => button.addEventListener('click', () => { state.current.items.splice(Number(button.dataset.itemRemove),1); renderChain(); }));

    $$('.stack-chain-editor-item', els.chain).forEach(item => {
      item.addEventListener('dragstart', event => { state.dragIndex = Number(item.dataset.chainIndex); item.classList.add('is-dragging'); event.dataTransfer.effectAllowed = 'move'; });
      item.addEventListener('dragend', () => { state.dragIndex = null; item.classList.remove('is-dragging'); });
      item.addEventListener('dragover', event => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; });
      item.addEventListener('drop', event => { event.preventDefault(); const target = Number(item.dataset.chainIndex); if (state.dragIndex === null || target === state.dragIndex) return; const moved = state.current.items.splice(state.dragIndex,1)[0]; state.current.items.splice(target,0,moved); state.dragIndex = null; renderChain(); });
    });
    updatePreview();
    requestAnimationFrame(updateChainEditorArrows);
  }

  function updateChainEditorArrows() {
    const track = els.chain;
    if (!track || !els.chainPrev || !els.chainNext) return;
    const remaining = track.scrollWidth - track.clientWidth;
    els.chainPrev.disabled = remaining < 3 || track.scrollLeft < 3;
    els.chainNext.disabled = remaining < 3 || track.scrollLeft >= remaining - 3;
  }
  function scrollChainEditor(direction) {
    const step = els.chain?.querySelector('.stack-chain-editor-item');
    const distance = step ? step.getBoundingClientRect().width + 34 : 320;
    els.chain?.scrollBy({ left: direction * distance, behavior: 'smooth' });
  }
  function moveItem(index,direction) {
    const target=index+direction;
    if (!state.current || target<0 || target>=state.current.items.length) return;
    [state.current.items[index],state.current.items[target]]=[state.current.items[target],state.current.items[index]];
    renderChain();
    requestAnimationFrame(() => els.chain?.querySelector(`[data-chain-index="${target}"]`)?.scrollIntoView({ behavior:'smooth', block:'nearest', inline:'nearest' }));
  }

  function fillForm() {
    const current = state.current; if (!current) return;
    els.title.value = current.title || ''; els.slug.value = current.slug || ''; els.category.value = current.category || 'MIXING'; els.description.value = current.description || '';
    if (els.official) els.official.checked = Boolean(current.is_editorial);
    if (els.officialWrap) els.officialWrap.hidden = !state.admin;
    state.slugTouched = Boolean(current.slug);
    renderChain(); updateStatus(); renderLibrary();
  }

  function readForm() {
    if (!state.current) return;
    state.current.title = els.title.value.trim(); state.current.slug = els.slug.value.trim(); state.current.category = els.category.value; state.current.description = els.description.value.trim(); state.current.is_editorial = Boolean(state.admin && els.official?.checked);
  }

  async function loadStacks() {
    const { data,error } = await Auth.client.rpc('list_my_stacks'); if (error) throw error;
    state.stacks = Array.isArray(data) ? data : []; renderLibrary();
  }

  async function loadStack(id) {
    if (!id) return;
    setBusy(true);
    try {
      const { data,error } = await Auth.client.rpc('get_editable_stack',{ target_stack_id:id }); if (error) throw error;
      const result = Array.isArray(data) ? data[0] : data; if (!result?.stack_id) throw new Error('Stack no disponible');
      state.current = { ...result, items: (Array.isArray(result.items)?result.items:[]).map(item => ({ key:tempKey(), pluginId:String(item.pluginId || ''), note:String(item.note || '') })) };
      fillForm();
    } catch(error){ console.error(error); toast(error.message || 'No pudimos abrir el Stack.'); }
    finally { setBusy(false); updateStatus(); }
  }

  function newStack() { state.current = blankStack(); state.slugTouched = false; fillForm(); els.title.focus(); }

  async function saveDraft({quiet=false}={}) {
    if (!state.current) return null;
    readForm();
    if (!state.current.slug) { state.current.slug = slugify(state.current.title); els.slug.value = state.current.slug; }
    if (!state.current.slug) { toast('Escribe un título o slug para guardar.'); return null; }
    setBusy(true);
    try {
      const items = state.current.items.map(item => ({ pluginId:item.pluginId, note:item.note || '' }));
      const { data,error } = await Auth.client.rpc('save_stack_draft',{ p_stack_id:state.current.stack_id || null, p_slug:state.current.slug, p_title:state.current.title, p_description:state.current.description, p_category:state.current.category, p_is_editorial:Boolean(state.current.is_editorial), p_items:items });
      if (error) throw error;
      const result = Array.isArray(data) ? data[0] : data;
      state.current.stack_id = result.stack_id; state.current.slug = result.slug; state.current.status = result.status; state.current.is_editorial = result.is_editorial;
      els.slug.value = result.slug;
      await loadStacks(); renderLibrary(); updateStatus();
      if (!quiet) toast('Borrador guardado ✓');
      return result;
    } catch(error){ console.error(error); toast(error.message || 'No pudimos guardar el Stack.'); return null; }
    finally { setBusy(false); updateStatus(); }
  }

  async function publish() {
    const saved = await saveDraft({quiet:true}); if (!saved || !state.current?.stack_id) return;
    setBusy(true);
    try {
      const { data,error } = await Auth.client.rpc('publish_stack',{ p_stack_id:state.current.stack_id }); if (error) throw error;
      const result = Array.isArray(data) ? data[0] : data; state.current.status='published'; state.current.published_at=result?.published_at || new Date().toISOString();
      await loadStacks(); renderLibrary(); toast('Stack publicado ✓');
    } catch(error){ console.error(error); toast(error.message || 'No pudimos publicar el Stack.'); }
    finally { setBusy(false); updateStatus(); }
  }

  async function unpublish() {
    if (!state.current?.stack_id || !confirm('¿Despublicar este Stack? El borrador se conservará.')) return;
    setBusy(true);
    try { const { error } = await Auth.client.rpc('unpublish_stack',{ p_stack_id:state.current.stack_id }); if (error) throw error; state.current.status='unpublished'; await loadStacks(); renderLibrary(); toast('Stack despublicado.'); }
    catch(error){ console.error(error); toast(error.message || 'No pudimos despublicarlo.'); }
    finally { setBusy(false); updateStatus(); }
  }

  async function deleteStack() {
    if (!state.current?.stack_id || !confirm('¿Eliminar definitivamente este Stack? Esta acción no se puede deshacer.')) return;
    setBusy(true);
    try { const { error } = await Auth.client.rpc('delete_stack',{ p_stack_id:state.current.stack_id }); if (error) throw error; state.current=null; await loadStacks(); if (state.stacks[0]) await loadStack(state.stacks[0].stack_id); else { newStack(); } toast('Stack eliminado.'); }
    catch(error){ console.error(error); toast(error.message || 'No pudimos eliminarlo.'); }
    finally { setBusy(false); updateStatus(); }
  }

  async function init() {
    setGate('loading'); await waitForAuth();
    if (!Auth?.client) { setGate('error','Supabase no está disponible.'); return; }
    if (!Auth.user) { setGate('signedout'); return; }
    try {
      const [{data:adminData}, modules] = await Promise.all([Auth.client.rpc('is_studio_admin'), Catalog?.getModules?.() || Promise.resolve([])]);
      state.admin = adminData === true; state.modules = Array.isArray(modules) ? modules : [];
      if (els.officialWrap) {
        els.officialWrap.hidden = !state.admin;
        if (!state.admin) els.officialWrap.remove();
      }
      await loadStacks(); setGate('open');
      const requested = new URLSearchParams(location.search).get('id');
      if (requested) await loadStack(requested); else if (state.stacks[0]) await loadStack(state.stacks[0].stack_id); else newStack();
    } catch(error){ console.error(error); setGate('error',error.message); }
  }

  els.chainPrev?.addEventListener('click', () => scrollChainEditor(-1));
  els.chainNext?.addEventListener('click', () => scrollChainEditor(1));
  els.chain?.addEventListener('scroll', updateChainEditorArrows, { passive:true });
  // While dragging a step, edge-hover pans the track so distant positions stay reachable.
  els.chain?.addEventListener('dragover', event => {
    if (state.dragIndex === null) return;
    const bounds = els.chain.getBoundingClientRect();
    const margin = Math.min(76, bounds.width * 0.23);
    if (event.clientX > bounds.right - margin) els.chain.scrollLeft += 18;
    else if (event.clientX < bounds.left + margin) els.chain.scrollLeft -= 18;
  });
  window.addEventListener('resize', updateChainEditorArrows);
  els.gateAction?.addEventListener('click',()=>Auth?.open?.('signin'));
  els.newBtn?.addEventListener('click',newStack);
  els.listSearch?.addEventListener('input',()=>{ state.search=els.listSearch.value; renderLibrary(); });
  els.title?.addEventListener('input',()=>{ if (!state.slugTouched) els.slug.value=slugify(els.title.value); updatePreview(); });
  els.slug?.addEventListener('input',()=>{ state.slugTouched=true; els.slug.value=slugify(els.slug.value); });
  els.category?.addEventListener('change',updatePreview);
  els.pluginSearch?.addEventListener('focus',()=>renderPluginResults(els.pluginSearch.value));
  els.pluginSearch?.addEventListener('input',()=>renderPluginResults(els.pluginSearch.value));
  document.addEventListener('click',event=>{ if(!event.target.closest('.stack-plugin-selector')) els.pluginResults.hidden=true; });
  els.save?.addEventListener('click',()=>saveDraft()); els.publish?.addEventListener('click',publish); els.unpublish?.addEventListener('click',unpublish); els.del?.addEventListener('click',deleteStack);
  window.addEventListener('pluginmatch:auth-state',()=>{ if(Auth?.user && els.gate && !els.gate.hidden) init(); });
  init();
})();
