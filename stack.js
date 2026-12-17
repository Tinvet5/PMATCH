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
    modal: $('#stackPreviewModal'), preview: $('#stackPreviewContent'), toast: $('#toast'),
    learning: $('#stackLearningShell'), learningIntro: $('#stackLearningIntro'), learningStages: $('#stackLearningStages'),
    inspector: $('#stackStageInspector')
  };

  function escapeHTML(value) { const div = document.createElement('div'); div.textContent = String(value ?? ''); return div.innerHTML; }
  function toast(message) { if (!els.toast) return; els.toast.textContent = message; els.toast.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => els.toast.classList.remove('show'), 2500); }
  async function waitForAuth() { if (Auth?.ready) return; await new Promise(resolve => { const done = () => { window.removeEventListener('pluginmatch:auth-state', done); resolve(); }; window.addEventListener('pluginmatch:auth-state', done, { once: true }); setTimeout(resolve, 1500); }); }
  function moduleFor(id) { const raw = String(id || ''); return moduleMap.get(raw) || modules.find(module => Catalog?.normalize?.(module.id) === Catalog?.normalize?.(raw)) || null; }
  function imageFor(module) { return module?.image?.src || Catalog?.fallbackImage?.(module) || 'assets/others.png'; }
  function metaFor(module) { return [module?.category, module?.subtype].filter(Boolean).join(' · ') || Catalog?.familyFor?.(module)?.label || 'PLUGIN'; }
  function dateLabel(value) { if (!value) return ''; try { return new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value)); } catch { return ''; } }

  const ROLE_LABELS = Object.freeze({
    'eq-correctiva':'EQ correctiva', 'eq-tonal':'EQ tonal', 'compresion':'Compresión', 'de-essing':'De-essing',
    'saturacion':'Saturación / color', 'distorsion':'Distorsión', 'transitorios':'Procesamiento de transitorios',
    'reverb':'Reverb / ambiente', 'delay':'Delay / eco', 'modulacion':'Modulación',
    'limitacion':'Limitación / control de picos', 'utilidad':'Utilidad / enrutamiento',
    'medicion':'Medición / análisis', 'otra':'Otra función'
  });
  const roleLabel = role => ROLE_LABELS[role] || '';
  const hasLearning = item => Boolean(roleLabel(item?.role) || item?.why || item?.tip || (Array.isArray(item?.alternatives) && item.alternatives.length));
  function learningButton(item,index) { return hasLearning(item) ? `<button type="button" class="stack-stage-learn-btn" data-stage-learn="${index}" aria-controls="stackStageInspector" aria-expanded="false">ENTENDER ETAPA <span aria-hidden="true">↗</span></button>` : ''; }

  function chainItem(item, index) {
    const module = moduleFor(item.pluginId);
    const pluginId = item.pluginId || '';
    if (!module) return `<div class="stack-chain-step"><div class="stack-step-number">${String(index + 1).padStart(2, '0')}</div><article class="stack-step-card"><div class="stack-step-copy"><span>PLUGIN</span><h3>Contenido no disponible</h3><small>${escapeHTML(pluginId)}</small>${item.note ? `<p class="stack-step-note">${escapeHTML(item.note)}</p>` : ''}</div>${learningButton(item,index)}</article></div>`;
    const comparing = Boolean(Compare?.has?.(module.id));
    return `<div class="stack-chain-step" data-stack-plugin="${escapeHTML(module.id)}">
      <div class="stack-step-number">${String(index + 1).padStart(2, '0')}</div>
      <article class="stack-step-card">
        <div class="stack-step-thumb"><img src="${escapeHTML(imageFor(module))}" alt="${escapeHTML(module.name || 'Plugin')}" loading="lazy"></div>
        <div class="stack-step-copy"><span>${escapeHTML(module.developer || 'DESARROLLADOR')}</span><h3>${escapeHTML(module.name || 'Plugin')}</h3><small>${escapeHTML(metaFor(module))}</small>${roleLabel(item.role) ? `<span class="stack-stage-role-public">${escapeHTML(roleLabel(item.role))}</span>` : ''}${item.note ? `<p class="stack-step-note">${escapeHTML(item.note)}</p>` : ''}</div>
        <div class="stack-step-actions"><button type="button" data-stack-preview="${escapeHTML(module.id)}">VISTA RÁPIDA</button><button type="button" data-stack-compare="${escapeHTML(module.id)}" aria-pressed="${comparing}">${comparing ? 'EN COMP. ✓' : 'COMPARAR +'}</button><a href="module.html?id=${encodeURIComponent(module.id)}">VER MÓDULO →</a></div>
        ${learningButton(item,index)}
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
    renderLearningOverview(items);
    els.page.hidden = false;
    updateSavedButton();
    requestAnimationFrame(updateChainArrows);
  }

  function renderLearningOverview(items) {
    const descriptions = String(row?.description || '').trim();
    const educational = items.some(hasLearning);
    els.learning.hidden = !descriptions && !educational;
    els.inspector.hidden = true;
    els.inspector.innerHTML = '';
    els.learningIntro.textContent = descriptions || 'Explora las funciones de cada etapa y consulta las explicaciones aportadas por su creador.';
    const roles = items.map((item,index) => roleLabel(item.role) ? `<span><b>${String(index+1).padStart(2,'0')}</b> ${escapeHTML(roleLabel(item.role))}</span>` : '').filter(Boolean);
    els.learningStages.innerHTML = roles.length ? roles.join('<span class="stack-role-flow-arrow" aria-hidden="true">→</span>') : '<small>Las funciones y los consejos son opcionales; no todas las cadenas incluyen información educativa.</small>';
  }
  function showStageEducation(index) {
    const item = row?.items?.[index]; if (!item || !hasLearning(item)) return;
    const alreadyOpen = !els.inspector.hidden && Number(els.inspector.dataset.stageIndex) === index;
    $$('[data-stage-learn]', els.chain).forEach(button => { button.classList.remove('is-active'); button.setAttribute('aria-expanded','false'); });
    if (alreadyOpen) { els.inspector.hidden = true; return; }
    const module = moduleFor(item.pluginId);
    const alts = (Array.isArray(item.alternatives) ? item.alternatives : []).map(moduleFor).filter(Boolean).slice(0,3);
    els.inspector.dataset.stageIndex = String(index);
    els.inspector.innerHTML = `<div class="stack-stage-inspector-top"><div><span>ETAPA ${String(index+1).padStart(2,'0')} · CONTEXTO DE PRODUCCIÓN</span><h3>${escapeHTML(module?.name || item.pluginId || 'Plugin')}</h3></div><button type="button" data-education-close aria-label="Cerrar explicación">×</button></div>
      ${roleLabel(item.role) ? `<div class="stack-stage-detail-group"><strong>FUNCIÓN EN LA CADENA</strong><p>${escapeHTML(roleLabel(item.role))}</p></div>` : ''}
      ${item.why ? `<div class="stack-stage-detail-group"><strong>¿POR QUÉ USARLO AQUÍ?</strong><p>${escapeHTML(item.why)}</p></div>` : ''}
      ${item.tip ? `<div class="stack-stage-detail-group"><strong>CONSEJO DE PRODUCCIÓN</strong><p>${escapeHTML(item.tip)}</p></div>` : ''}
      ${item.note ? `<div class="stack-stage-detail-group"><strong>NOTA DE LA ETAPA</strong><p>${escapeHTML(item.note)}</p></div>` : ''}
      ${alts.length ? `<div class="stack-stage-detail-group"><strong>ALTERNATIVAS SUGERIDAS · NO MODIFICAN LA CADENA</strong><div class="stack-stage-alternatives">${alts.map(alt => `<div><span>${escapeHTML(alt.developer || 'DESARROLLADOR')}</span><b>${escapeHTML(alt.name || 'Plugin')}</b><a href="module.html?id=${encodeURIComponent(alt.id)}">VER MÓDULO ↗</a><button type="button" data-education-preview="${escapeHTML(alt.id)}">VISTA RÁPIDA</button></div>`).join('')}</div></div>` : ''}`;
    els.inspector.hidden = false;
    const button = els.chain.querySelector(`[data-stage-learn="${index}"]`);
    if (button) { button.classList.add('is-active'); button.setAttribute('aria-expanded','true'); }
    els.inspector.scrollIntoView({ behavior:'smooth', block:'nearest' });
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
    $$('[data-stage-learn]', els.chain).forEach(button => button.addEventListener('click', () => showStageEducation(Number(button.dataset.stageLearn))));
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

  els.inspector?.addEventListener('click', event => {
    const close = event.target.closest('[data-education-close]');
    if (close) { els.inspector.hidden=true; $$('[data-stage-learn]',els.chain).forEach(button => {button.classList.remove('is-active'); button.setAttribute('aria-expanded','false');}); return; }
    const quick = event.target.closest('[data-education-preview]'); if (quick) renderPreview(moduleFor(quick.dataset.educationPreview));
  });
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
