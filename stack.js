(() => {
  const Auth = window.PluginMatchAuth;
  const Catalog = window.PluginMatchPublicCatalog;
  const Compare = window.PluginMatchCompare;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const slug = new URLSearchParams(location.search).get('slug') || '';
  let row = null;
  let modules = [];
  let moduleMap = new Map();
  let saved = false;

  const els = {
    page: $('#stackPage'), error: $('#stackError'), badge: $('#stackBadge'), category: $('#stackCategory'), count: $('#stackCount'),
    title: $('#stackTitle'), description: $('#stackDescription'), author: $('#stackAuthor'), published: $('#stackPublished'), chain: $('#stackChain'),
    save: $('#saveStackBtn'), fork: $('#forkStackBtn'), share: $('#shareStackBtn'), edit: $('#editStackBtn'), origin: $('#stackForkOrigin'),
    modal: $('#stackPreviewModal'), preview: $('#stackPreviewContent'), toast: $('#toast')
  };

  function escapeHTML(value) { const div = document.createElement('div'); div.textContent = String(value ?? ''); return div.innerHTML; }
  function toast(message) { if (!els.toast) return; els.toast.textContent = message; els.toast.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => els.toast.classList.remove('show'), 2500); }
  async function waitForAuth() { if (Auth?.ready) return; await new Promise(resolve => { const done = () => { window.removeEventListener('pluginmatch:auth-state', done); resolve(); }; window.addEventListener('pluginmatch:auth-state', done, { once: true }); setTimeout(resolve, 1500); }); }
  function moduleFor(id) { const raw = String(id || ''); return moduleMap.get(raw) || modules.find(module => Catalog?.normalize?.(module.id) === Catalog?.normalize?.(raw)) || null; }
  function imageFor(module) { return module?.image?.src || Catalog?.fallbackImage?.(module) || 'assets/others.png'; }
  function metaFor(module) { return [module?.category, module?.subtype].filter(Boolean).join(' · ') || Catalog?.familyFor?.(module)?.label || 'PLUGIN'; }
  function dateLabel(value) { if (!value) return ''; try { return new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value)); } catch { return ''; } }

  function chainItem(item, index) {
    const module = moduleFor(item.pluginId);
    const pluginId = item.pluginId || '';
    if (!module) return `<div class="stack-chain-step"><div class="stack-step-number">${String(index + 1).padStart(2, '0')}</div><article class="stack-step-card"><div class="stack-step-copy"><span>PLUGIN</span><h3>Contenido no disponible</h3><small>${escapeHTML(pluginId)}</small>${item.note ? `<p class="stack-step-note">${escapeHTML(item.note)}</p>` : ''}</div></article></div>`;
    const comparing = Boolean(Compare?.has?.(module.id));
    return `<div class="stack-chain-step" data-stack-plugin="${escapeHTML(module.id)}">
      <div class="stack-step-number">${String(index + 1).padStart(2, '0')}</div>
      <article class="stack-step-card">
        <div class="stack-step-thumb"><img src="${escapeHTML(imageFor(module))}" alt="${escapeHTML(module.name || 'Plugin')}" loading="lazy"></div>
        <div class="stack-step-copy"><span>${escapeHTML(module.developer || 'DESARROLLADOR')}</span><h3>${escapeHTML(module.name || 'Plugin')}</h3><small>${escapeHTML(metaFor(module))}</small>${item.note ? `<p class="stack-step-note">${escapeHTML(item.note)}</p>` : ''}</div>
        <div class="stack-step-actions"><button type="button" data-stack-preview="${escapeHTML(module.id)}">VISTA RÁPIDA</button><button type="button" data-stack-compare="${escapeHTML(module.id)}" aria-pressed="${comparing}">${comparing ? 'EN COMP. ✓' : 'COMPARAR +'}</button><a href="module.html?id=${encodeURIComponent(module.id)}">VER MÓDULO →</a></div>
      </article>
    </div>`;
  }

  function render() {
    const items = Array.isArray(row?.items) ? row.items : [];
    document.title = `${row.title || 'Stack'} · PLUGIN MATCH`;
    els.badge.textContent = row.is_editorial ? 'PLUGIN MATCH OFFICIAL' : 'COMMUNITY STACK';
    els.category.textContent = row.category || 'MIXING';
    els.count.textContent = `${items.length} ${items.length === 1 ? 'PLUGIN' : 'PLUGINS'}`;
    els.title.textContent = row.title || 'Stack sin título';
    els.description.textContent = row.description || 'Cadena de producción compartida en PLUGIN MATCH.';
    els.author.textContent = row.is_editorial ? 'PLUGIN MATCH' : (row.owner_name || row.owner_username || 'PLUGIN MATCH MEMBER');
    els.published.textContent = dateLabel(row.published_at);
    els.origin.hidden = !row.source_stack_id;
    if (row.source_stack_id) els.origin.innerHTML = row.source_slug ? `BASADO EN <a href="stack.html?slug=${encodeURIComponent(row.source_slug)}">${escapeHTML(row.source_title || 'STACK ORIGINAL')} →</a>` : 'BASADO EN UN STACK EXISTENTE';
    els.chain.innerHTML = items.map(chainItem).join('');
    els.chain.scrollLeft = 0;
    bindChainActions();
    els.page.hidden = false;
    updateSavedButton();
    requestAnimationFrame(updateChainArrows);
  }

  function updateChainArrows() {
    const track = els.chain;
    const left = document.getElementById('stackChainPrev');
    const right = document.getElementById('stackChainNext');
    if (!track || !left || !right) return;
    const remaining = track.scrollWidth - track.clientWidth;
    left.disabled = remaining < 3 || track.scrollLeft < 3;
    right.disabled = remaining < 3 || track.scrollLeft >= remaining - 3;
  }

  function scrollChain(direction) {
    const step = els.chain?.querySelector('.stack-chain-step');
    const distance = step ? step.getBoundingClientRect().width + 34 : 300;
    els.chain?.scrollBy({ left: direction * distance, behavior: 'smooth' });
  }

  function updateSavedButton() {
    if (!els.save) return;
    els.save.classList.toggle('is-saved', saved);
    els.save.textContent = saved ? '♥ STACK GUARDADO' : '♡ GUARDAR STACK';
  }

  function renderPreview(module) {
    if (!module || !els.modal) return;
    els.preview.innerHTML = `<div class="stack-preview-visual"><img src="${escapeHTML(imageFor(module))}" alt="${escapeHTML(module.name || 'Plugin')}"></div><div class="stack-preview-content"><span>${escapeHTML(module.developer || 'DESARROLLADOR')} · ${escapeHTML(metaFor(module))}</span><h2>${escapeHTML(module.name || 'Plugin')}</h2><p>${escapeHTML(module.description || 'Explora este plugin dentro del catálogo PLUGIN MATCH.')}</p><a href="module.html?id=${encodeURIComponent(module.id)}">VER MÓDULO COMPLETO →</a></div>`;
    els.modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closePreview() { if (!els.modal) return; els.modal.hidden = true; document.body.style.overflow = ''; }

  function refreshCompare() {
    $$('[data-stack-compare]').forEach(button => {
      const active = Boolean(Compare?.has?.(button.dataset.stackCompare));
      button.setAttribute('aria-pressed', String(active));
      button.textContent = active ? 'EN COMP. ✓' : 'COMPARAR +';
    });
  }
  function toggleCompare(id) {
    if (!Compare) return;
    const result = Compare.toggle(id);
    if (result.full) { toast(`Puedes comparar un máximo de ${Compare.maxItems} plugins.`); return; }
    refreshCompare();
    toast(result.removed ? 'Plugin quitado de la comparación.' : 'Plugin añadido a la comparación.');
  }
  function bindChainActions() {
    $$('[data-stack-preview]').forEach(button => button.addEventListener('click', () => renderPreview(moduleFor(button.dataset.stackPreview))));
    $$('[data-stack-compare]').forEach(button => button.addEventListener('click', () => toggleCompare(button.dataset.stackCompare)));
  }

  async function loadSaved() {
    saved = false;
    if (!Auth?.user || !Auth?.client || !row?.stack_id) return;
    const { data, error } = await Auth.client.from('saved_stacks').select('stack_id').eq('user_id', Auth.user.id).eq('stack_id', row.stack_id).maybeSingle();
    if (!error && data) saved = true;
  }
  async function toggleSaved() {
    if (!Auth?.user) { Auth?.open?.('signin'); toast('Inicia sesión para guardar Stacks.'); return; }
    try {
      if (saved) {
        const { error } = await Auth.client.from('saved_stacks').delete().eq('user_id', Auth.user.id).eq('stack_id', row.stack_id); if (error) throw error; saved = false;
      } else {
        const { error } = await Auth.client.from('saved_stacks').insert({ user_id: Auth.user.id, stack_id: row.stack_id }); if (error) throw error; saved = true;
      }
      updateSavedButton(); toast(saved ? 'Stack guardado en tu biblioteca.' : 'Stack eliminado de guardados.');
    } catch (error) { console.error(error); toast('No pudimos actualizar tus guardados.'); }
  }

  async function forkStack() {
    if (!Auth?.user) { Auth?.open?.('signin'); toast('Inicia sesión para crear tu versión.'); return; }
    els.fork.disabled = true;
    try {
      const { data, error } = await Auth.client.rpc('fork_stack', { target_stack_id: row.stack_id });
      if (error) throw error;
      const result = Array.isArray(data) ? data[0] : data;
      if (!result?.stack_id) throw new Error('No se pudo crear el fork');
      location.href = `stack-builder.html?id=${encodeURIComponent(result.stack_id)}`;
    } catch (error) { console.error(error); toast(error.message || 'No pudimos crear tu versión.'); els.fork.disabled = false; }
  }

  async function shareStack() {
    const url = location.href;
    const data = { title: `${row.title} · PLUGIN MATCH`, text: `Mira este Stack en PLUGIN MATCH: ${row.title}`, url };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(url); toast('Enlace copiado ✓'); }
    } catch (error) { if (error?.name !== 'AbortError') toast('No pudimos compartir el Stack.'); }
  }

  async function updateEditAccess() {
    if (!Auth?.user || !row) { els.edit.hidden = true; return; }
    let canEdit = Auth.user.id === row.owner_id;
    if (!canEdit) {
      try { const { data } = await Auth.client.rpc('is_studio_admin'); canEdit = data === true; } catch {}
    }
    els.edit.hidden = !canEdit;
    if (canEdit) els.edit.href = `stack-builder.html?id=${encodeURIComponent(row.stack_id)}`;
  }

  async function load() {
    if (!slug) { els.error.hidden = false; return; }
    await waitForAuth();
    if (!Auth?.client) { els.error.hidden = false; return; }
    try {
      const [{ data, error }, catalog] = await Promise.all([Auth.client.rpc('get_published_stack', { target_slug: slug }), Catalog?.getModules?.() || Promise.resolve([])]);
      if (error) throw error;
      row = Array.isArray(data) ? data[0] : data;
      if (!row?.stack_id) { els.error.hidden = false; return; }
      modules = Array.isArray(catalog) ? catalog : [];
      moduleMap = new Map(modules.map(module => [String(module.id), module]));
      await loadSaved();
      render();
      await updateEditAccess();
    } catch (error) { console.error(error); els.error.hidden = false; }
  }

  document.getElementById('stackChainPrev')?.addEventListener('click', () => scrollChain(-1));
  document.getElementById('stackChainNext')?.addEventListener('click', () => scrollChain(1));
  els.chain?.addEventListener('scroll', updateChainArrows, { passive: true });
  window.addEventListener('resize', updateChainArrows);
  els.save?.addEventListener('click', toggleSaved);
  els.fork?.addEventListener('click', forkStack);
  els.share?.addEventListener('click', shareStack);
  $$('[data-stack-preview-close]').forEach(button => button.addEventListener('click', closePreview));
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closePreview(); });
  window.addEventListener('pluginmatch:auth-state', async () => { await loadSaved(); updateSavedButton(); await updateEditAccess(); });
  load();
})();
