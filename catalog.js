
(() => {
  const Catalog = window.PluginMatchPublicCatalog;
  const Activity = window.PluginMatchLocalActivity;
  const Compare = window.PluginMatchCompare;
  const Icons = window.PluginMatchIcons;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  let modules = [];
  let viewedIds = new Set();
  let savedIds = new Set();
  let compareIds = new Set();
  let quickPreviewModuleId = null;
  let quickPreviewTrigger = null;
  let communityRatings = new Map();

  const BRAND_THUMBNAILS = {
    'arturia': 'assets/brands/cards/arturia.webp',
    'baby audio': 'assets/brands/cards/baby-audio.webp',
    'fabfilter': 'assets/brands/cards/fabfilter.webp',
    'acustica audio': 'assets/brands/cards/acustica-audio.webp',
    'audio damage': 'assets/brands/cards/audio-damage.webp',
    'avid': 'assets/brands/cards/avid.webp',
    'izotope': 'assets/brands/cards/izotope.webp',
    'kilohearts': 'assets/brands/cards/kilohearts.webp',
    'valhalla': 'assets/brands/cards/valhalla.webp',
    'valhalla dsp': 'assets/brands/cards/valhalla.webp'
  };

  function developerBrandKey(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function developerBrandThumbnail(developer) {
    return BRAND_THUMBNAILS[developerBrandKey(developer)] || '';
  }

  const state = {
    q: '',
    family: '',
    type: '',
    subgroup: '',
    developer: '',
    sort: 'name',
    browserMode: 'family',
    savedOnly: false
  };

  function escapeHTML(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
  }

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 1800);
  }

  function highlightSearch(value) {
    const text = String(value ?? '');
    const terms = String(state.q || '').trim().split(/\s+/).filter(term => term.length > 1);
    if (!terms.length) return escapeHTML(text);
    const escapedTerms = terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const pattern = new RegExp(`(${escapedTerms.join('|')})`, 'ig');
    return text.split(pattern).map((part, index) => index % 2
      ? `<mark class="search-match-mark">${escapeHTML(part)}</mark>`
      : escapeHTML(part)).join('');
  }

  function optionMarkup(value, label = value) {
    return `<option value="${escapeHTML(value)}">${escapeHTML(label)}</option>`;
  }

  function hydrateFromURL() {
    const params = new URLSearchParams(location.search);
    state.q = params.get('q') || '';
    state.family = params.get('familia') || '';
    state.type = params.get('tipo') || '';
    state.subgroup = params.get('subgrupo') || '';
    state.developer = params.get('desarrollador') || '';
    state.savedOnly = params.get('guardados') === '1';
    if (state.savedOnly) state.browserMode = 'saved';
  }

  function syncURL() {
    const params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.family) params.set('familia', state.family);
    if (state.type) params.set('tipo', state.type);
    if (state.subgroup) params.set('subgrupo', state.subgroup);
    if (state.developer) params.set('desarrollador', state.developer);
    if (state.savedOnly) params.set('guardados', '1');
    const query = params.toString();
    history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`);
  }

  function populateFilters() {
    const familySelect = $('#familyFilter');
    familySelect.innerHTML = '<option value="">TODAS</option>' + Catalog.familyStats(modules)
      .map(item => optionMarkup(item.key, `${item.label} (${item.count})`)).join('');

    $('#typeFilter').innerHTML = '<option value="">TODOS</option>' + Catalog.uniqueValues(modules, 'type').map(value => optionMarkup(value)).join('');
    $('#subgroupFilter').innerHTML = '<option value="">TODOS</option>' + Catalog.uniqueValues(modules, 'subgroup').map(value => optionMarkup(value)).join('');
    $('#developerFilter').innerHTML = '<option value="">TODOS</option>' + Catalog.uniqueValues(modules, 'developer').map(value => optionMarkup(value)).join('');

    $('#catalogSearch').value = state.q;
    $('#catalogHeaderSearch').value = state.q;
    familySelect.value = state.family;
    $('#typeFilter').value = state.type;
    $('#subgroupFilter').value = state.subgroup;
    $('#developerFilter').value = state.developer;
    const savedButton = $('#savedOnlyFilter');
    if (savedButton) {
      savedButton.classList.toggle('active', state.savedOnly);
      savedButton.setAttribute('aria-pressed', String(state.savedOnly));
    }
  }

  function filterModules() {
    const q = Catalog.normalize(state.q);
    return modules.filter(module => {
      if (state.family && Catalog.familyKey(module) !== state.family) return false;
      if (state.type && module.category !== state.type) return false;
      if (state.subgroup && module.subtype !== state.subgroup) return false;
      if (state.developer && module.developer !== state.developer) return false;
      if (state.savedOnly && !savedIds.has(module.id)) return false;
      if (q && !Catalog.matchesSearch(module, q)) return false;
      return true;
    });
  }

  function sortModules(list) {
    const copy = [...list];
    const collator = new Intl.Collator('es', { sensitivity: 'base' });
    if (state.sort === 'developer') {
      return copy.sort((a, b) => collator.compare(a.developer, b.developer) || collator.compare(a.name, b.name));
    }
    if (state.sort === 'type') {
      return copy.sort((a, b) => collator.compare(a.category, b.category) || collator.compare(a.name, b.name));
    }
    return copy.sort((a, b) => collator.compare(a.name, b.name));
  }

  function moduleImage(module) {
    return module.image?.src || Catalog.fallbackImage(module);
  }

  function thumbnailSettings(module) {
    const saved = module?.image?.thumbnail || {};
    const zoom = Math.max(0.5, Math.min(2.5, Number(saved.zoom) || 1));
    const offsetX = Math.max(-50, Math.min(50, Number(saved.offsetX) || 0));
    const offsetY = Math.max(-50, Math.min(50, Number(saved.offsetY) || 0));
    const fit = saved.fit === 'cover' ? 'cover' : 'contain';
    return { zoom, offsetX, offsetY, fit };
  }

  function thumbnailStyle(module) {
    const thumb = thumbnailSettings(module);
    return `--thumbnail-zoom:${thumb.zoom};object-fit:${thumb.fit};object-position:${50 + thumb.offsetX}% ${50 + thumb.offsetY}%`;
  }

  function isFreeModule(module) {
    const text = Catalog.searchText(module);
    return /\bfree\b|gratis|gratuito|sin costo/.test(text);
  }

  function bookmarkIcon(saved = false) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.75 4.75A1.75 1.75 0 0 1 8.5 3h7A1.75 1.75 0 0 1 17.25 4.75V21L12 17.7 6.75 21V4.75Z"${saved ? ' fill="currentColor"' : ''}/></svg>`;
  }

  function smartBadges(module) {
    const badges = [];
    const rating = Math.max(0, Math.min(5, Number(module.rating) || 0));
    const controls = Array.isArray(module.controls) ? module.controls.length : 0;
    const videos = Array.isArray(module.videos) ? module.videos.length : 0;

    if (rating >= 4.5) badges.push({ label: 'RECOMENDADO', kind: 'recommended' });
    if (isFreeModule(module)) badges.push({ label: 'GRATIS', kind: 'free' });
    if (controls > 0) badges.push({ label: 'INTERACTIVO', kind: 'interactive' });
    if (videos > 0) badges.push({ label: 'VIDEO', kind: 'video' });

    return badges.slice(0, 3);
  }

  function smartBadgeMarkup(module) {
    const badges = smartBadges(module);
    if (!badges.length) return '';
    return `<div class="plugin-card-badges">${badges.map(badge => `
      <span class="plugin-smart-badge is-${badge.kind}">${escapeHTML(badge.label)}</span>
    `).join('')}</div>`;
  }

  function learningMeta(module) {
    const controls = Array.isArray(module.controls) ? module.controls.length : 0;
    const videos = Array.isArray(module.videos) ? module.videos.length : 0;
    const parts = [];
    if (controls) parts.push(`${controls} ${controls === 1 ? 'CONTROL' : 'CONTROLES'}`);
    if (videos) parts.push(`${videos} ${videos === 1 ? 'VIDEO' : 'VIDEOS'}`);
    return parts.join(' · ');
  }

  function browserItems() {
    if (state.browserMode === 'type') {
      return Catalog.uniqueValues(modules, 'type').map(type => {
        const sample = modules.find(module => module.category === type) || {};
        return { kind: 'type', key: type, label: type, image: moduleImage(sample), count: modules.filter(module => module.category === type).length };
      });
    }
    if (state.browserMode === 'developer') {
      return Catalog.uniqueValues(modules, 'developer').map(developer => {
        const sample = modules.find(module => module.developer === developer) || {};
        const brandThumbnail = developerBrandThumbnail(developer);
        return {
          kind: 'developer',
          key: developer,
          label: developer,
          image: brandThumbnail || moduleImage(sample),
          count: modules.filter(module => module.developer === developer).length,
          brandLogo: Boolean(brandThumbnail)
        };
      });
    }
    if (state.browserMode === 'free') {
      return sortModules(modules.filter(isFreeModule)).slice(0, 12).map(module => ({ kind: 'module', key: module.id, label: module.name, sub: module.developer, image: moduleImage(module), count: module.category, thumbnailStyle: thumbnailStyle(module) }));
    }
    if (state.browserMode === 'saved') {
      return Activity?.savedModules(modules, 12).map(({ module }) => ({ kind: 'module', key: module.id, label: module.name, sub: module.developer, image: moduleImage(module), count: module.category, thumbnailStyle: thumbnailStyle(module) })) || [];
    }
    return Catalog.familyStats(modules).map(item => ({ kind: 'family', key: item.key, label: item.label, image: `assets/${item.image}`, count: item.count }));
  }

  function visualCardMarkup(item) {
    if (item.kind === 'module') {
      return `
      <article class="catalog-visual-card is-module" data-browser-item="module" data-key="${escapeHTML(item.key)}" tabindex="0" role="link" aria-label="Abrir ${escapeHTML(item.label)}">
        <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.label)}" loading="lazy" style="${item.thumbnailStyle || ''}" />
        <div class="catalog-visual-title">${escapeHTML(item.label)}</div>
        <div class="catalog-visual-sub">${escapeHTML(item.sub || item.count || '')}</div>
      </article>`;
    }
    const extraClass = item.brandLogo ? ' is-brand' : '';
    return `
    <article class="catalog-visual-card${extraClass}" data-browser-item="${escapeHTML(item.kind)}" data-key="${escapeHTML(item.key)}" tabindex="0" role="button" aria-label="Filtrar por ${escapeHTML(item.label)}">
      <div class="catalog-visual-image-shell">
        <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.label)}" loading="lazy" />
      </div>
      <div class="catalog-visual-title">${escapeHTML(item.label)}</div>
      <div class="catalog-visual-meta">${escapeHTML(item.count)}</div>
    </article>`;
  }

  function renderBrowser() {
    const root = $('#catalogVisualGrid');
    if (!root) return;
    $$('.catalog-browser-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.browserMode === state.browserMode));
    const items = browserItems();
    root.innerHTML = items.length ? items.map(visualCardMarkup).join('') : '<div class="catalog-visual-empty">No hay elementos disponibles para esta vista del catálogo.</div>';
    root.querySelectorAll('[data-browser-item]').forEach(card => {
      const activate = () => {
        const kind = card.dataset.browserItem;
        const key = card.dataset.key;
        if (kind === 'module') {
          location.href = `module.html?id=${encodeURIComponent(key)}`;
          return;
        }
        if (kind === 'family') state.family = key;
        if (kind === 'type') state.type = key;
        if (kind === 'developer') state.developer = key;
        populateFilters();
        render();
        document.querySelector('.catalog-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      card.addEventListener('click', activate);
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          activate();
        }
      });
    });
  }

  function shortText(value, max = 120) {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    return text.length > max ? `${text.slice(0, max).trim()}…` : text;
  }

  function previewInfoCards(items = [], group = 'ideal') {
    const list = Array.isArray(items) ? items.slice(0, 3) : [];
    if (!list.length) return '<p class="quick-preview-empty">Aún no hay tarjetas añadidas.</p>';
    return list.map(item => {
      const title = item?.title || 'Sin título';
      const description = item?.description || '';
      const icon = Icons?.render(item?.icon, { group, title, description }) || '';
      return `<article class="quick-preview-info-card">
        <span class="quick-preview-info-icon">${icon}</span>
        <div><strong>${escapeHTML(title)}</strong>${description ? `<small>${escapeHTML(shortText(description, 86))}</small>` : ''}</div>
      </article>`;
    }).join('');
  }

  function moduleShareURL(module) {
    return new URL(`module.html?id=${encodeURIComponent(module.id)}`, location.href).href;
  }

  async function shareModule(module) {
    const url = moduleShareURL(module);
    const data = { title: `${module.name} · PLUGIN MATCH`, text: `Mira ${module.name} de ${module.developer || 'PLUGIN MATCH'}`, url };
    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(url);
      showToast('LINK COPIADO ✓');
    } catch (error) {
      if (error?.name === 'AbortError') return;
      try {
        const input = document.createElement('textarea');
        input.value = url;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.append(input);
        input.select();
        document.execCommand('copy');
        input.remove();
        showToast('LINK COPIADO ✓');
      } catch (_) {
        showToast('No se pudo copiar el enlace.');
      }
    }
  }

  function renderQuickPreview() {
    const shell = $('#quickPreview');
    const root = $('#quickPreviewContent');
    if (!shell || !root || !quickPreviewModuleId) return;
    const module = modules.find(item => item.id === quickPreviewModuleId);
    if (!module) {
      closeQuickPreview();
      return;
    }
    const family = Catalog.familyFor(module);
    const hasRealImage = Boolean(module.image?.src);
    const imageSrc = hasRealImage ? module.image.src : Catalog.fallbackImage(module);
    const rating = Math.max(0, Math.min(5, Number(module.rating) || 0));
    const controls = Array.isArray(module.controls) ? module.controls.length : 0;
    const videos = Array.isArray(module.videos) ? module.videos.length : 0;
    const saved = savedIds.has(module.id);
    const comparing = compareIds.has(module.id);
    $('#quickPreviewTitle').textContent = module.name || 'PLUGIN MATCH';
    root.innerHTML = `
      <div class="quick-preview-visual${hasRealImage ? '' : ' uses-fallback'}">
        <img src="${escapeHTML(imageSrc)}" alt="${escapeHTML(hasRealImage ? `Interfaz de ${module.name}` : family.label)}"${hasRealImage ? ` style="${thumbnailStyle(module)}"` : ''} />
        ${smartBadgeMarkup(module)}
        ${hasRealImage ? '' : '<span class="image-pending-badge">IMAGEN PENDIENTE</span>'}
      </div>
      <section class="quick-preview-summary">
        <div class="quick-preview-eyebrow">${escapeHTML(module.developer || 'DESARROLLADOR')}</div>
        <h2>${escapeHTML(module.name || 'Plugin')}</h2>
        <p class="quick-preview-meta">${escapeHTML([module.category, module.subtype].filter(Boolean).join(' · ') || family.label)}</p>
        <div class="quick-preview-stats">
          ${rating > 0 ? `<span title="Valoración editorial PLUGIN MATCH">PM ★ ${rating.toFixed(1)}</span>` : ''}
          ${communityRatings.get(module.id)?.count ? `<span class="quick-preview-community-rating" title="Valoración de la comunidad">COM ★ ${communityRatings.get(module.id).average.toFixed(1)} · ${communityRatings.get(module.id).count}</span>` : ''}
          ${controls ? `<span>${controls} ${controls === 1 ? 'CONTROL' : 'CONTROLES'}</span>` : ''}
          ${videos ? `<span>${videos} ${videos === 1 ? 'VIDEO' : 'VIDEOS'}</span>` : ''}
        </div>
        <p class="quick-preview-description">${escapeHTML(module.description || 'Aún no se ha añadido una descripción para este módulo.')}</p>
      </section>
      <section class="quick-preview-section">
        <div class="quick-preview-section-head"><span>IDEAL PARA</span></div>
        <div class="quick-preview-info-grid">${previewInfoCards(module.idealFor, 'ideal')}</div>
      </section>
      <section class="quick-preview-section">
        <div class="quick-preview-section-head"><span>CUALIDADES</span></div>
        <div class="quick-preview-info-grid">${previewInfoCards(module.qualities, 'quality')}</div>
      </section>
      <div class="quick-preview-actions">
        <button type="button" class="quick-preview-action${saved ? ' is-active' : ''}" data-preview-save="${escapeHTML(module.id)}" aria-pressed="${saved}">
          ${bookmarkIcon(saved)}<span>${saved ? 'GUARDADO' : 'GUARDAR'}</span>
        </button>
        <button type="button" class="quick-preview-action${comparing ? ' is-active' : ''}" data-preview-compare="${escapeHTML(module.id)}" aria-pressed="${comparing}">
          <span class="quick-preview-action-symbol">↔</span><span>${comparing ? 'EN COMPARACIÓN' : 'COMPARAR'}</span>
        </button>
        <button type="button" class="quick-preview-action" data-preview-share="${escapeHTML(module.id)}">
          <span class="quick-preview-action-symbol">↗</span><span>COMPARTIR</span>
        </button>
      </div>
      <a class="quick-preview-open-module" href="module.html?id=${encodeURIComponent(module.id)}">ABRIR MÓDULO →</a>`;

    root.querySelector('[data-preview-save]')?.addEventListener('click', buttonEvent => {
      Activity?.toggleSaved(buttonEvent.currentTarget.dataset.previewSave);
      render();
    });
    root.querySelector('[data-preview-compare]')?.addEventListener('click', buttonEvent => {
      if (!Compare) return;
      const result = Compare.toggle(buttonEvent.currentTarget.dataset.previewCompare);
      if (result.full) {
        showToast('Puedes comparar un máximo de 3 plugins.');
        return;
      }
      render();
    });
    root.querySelector('[data-preview-share]')?.addEventListener('click', () => shareModule(module));
  }

  function openQuickPreview(id, trigger = null) {
    const shell = $('#quickPreview');
    if (!shell || !modules.some(module => module.id === id)) return;
    quickPreviewModuleId = id;
    quickPreviewTrigger = trigger || document.activeElement;
    renderQuickPreview();
    shell.hidden = false;
    document.body.classList.add('quick-preview-open');
    requestAnimationFrame(() => {
      shell.classList.add('is-open');
      $('#quickPreviewClose')?.focus({ preventScroll: true });
    });
  }

  function closeQuickPreview() {
    const shell = $('#quickPreview');
    if (!shell || shell.hidden) {
      quickPreviewModuleId = null;
      return;
    }
    shell.classList.remove('is-open');
    document.body.classList.remove('quick-preview-open');
    const restore = quickPreviewTrigger;
    quickPreviewModuleId = null;
    quickPreviewTrigger = null;
    setTimeout(() => {
      shell.hidden = true;
      if (restore?.isConnected) restore.focus({ preventScroll: true });
    }, 190);
  }

  function cardMarkup(module) {
    const family = Catalog.familyFor(module);
    const viewed = viewedIds.has(module.id);
    const hasRealImage = Boolean(module.image?.src);
    const imageSrc = hasRealImage ? module.image.src : Catalog.fallbackImage(module);
    const meta = [module.category, module.subtype].filter(Boolean).join(' · ');
    const description = String(module.description || '').trim();
    const learning = learningMeta(module);
    const rating = Math.max(0, Math.min(5, Number(module.rating) || 0));
    const community = communityRatings.get(module.id);
    return `
      <article class="plugin-catalog-card plugin-catalog-card-refined${viewed ? ' is-viewed' : ''}${savedIds.has(module.id) ? ' is-saved' : ''}">
        <button class="plugin-card-save" type="button" data-save-plugin="${escapeHTML(module.id)}" aria-pressed="${savedIds.has(module.id) ? 'true' : 'false'}" aria-label="${savedIds.has(module.id) ? 'Quitar' : 'Guardar'} ${escapeHTML(module.name)}" title="${savedIds.has(module.id) ? 'Quitar de guardados' : 'Guardar plugin'}">
          ${bookmarkIcon(savedIds.has(module.id))}
        </button>
        <a class="plugin-card-visual" href="module.html?id=${encodeURIComponent(module.id)}" aria-label="Abrir ${escapeHTML(module.name)}">
          <div class="plugin-card-visual-stage">
            <img src="${escapeHTML(imageSrc)}" alt="${escapeHTML(hasRealImage ? `Interfaz de ${module.name}` : family.label)}" loading="lazy"${hasRealImage ? ` style="${thumbnailStyle(module)}"` : ''} />
          </div>
          ${smartBadgeMarkup(module)}
          ${hasRealImage ? '' : '<span class="image-pending-badge">IMAGEN PENDIENTE</span>'}
          <span class="plugin-card-open-cue" aria-hidden="true">ABRIR <strong>↗</strong></span>
        </a>
        <div class="plugin-card-copy">
          <div class="plugin-card-topline">
            <div class="plugin-card-eyebrow">${highlightSearch(module.developer || 'DESARROLLADOR')}</div>
            <div class="plugin-card-state-row">
              ${viewed ? '<span class="plugin-card-viewed"><span aria-hidden="true">✓</span> VISTO</span>' : ''}
              ${rating > 0 ? `<span class="plugin-card-rating" title="Valoración editorial PLUGIN MATCH">PM ★ ${rating.toFixed(1)}</span>` : ''}
              ${community?.count ? `<span class="plugin-card-rating catalog-community-rating" title="Valoración de la comunidad">COM ★ ${community.average.toFixed(1)}</span>` : ''}
            </div>
          </div>
          <h2><a href="module.html?id=${encodeURIComponent(module.id)}">${highlightSearch(module.name)}</a></h2>
          <p class="plugin-card-meta">${highlightSearch(meta || family.label)}</p>
          ${learning ? `<p class="plugin-card-learning">${escapeHTML(learning)}</p>` : ''}
          <p class="plugin-card-description">${escapeHTML(description)}</p>
          <div class="plugin-card-footer">
            <span class="plugin-card-family-chip">${escapeHTML(family.label)}</span>
            <div class="plugin-card-footer-actions">
              <button class="plugin-card-preview" type="button" data-preview-plugin="${escapeHTML(module.id)}">VISTA RÁPIDA</button>
              <button class="plugin-card-compare${compareIds.has(module.id) ? ' is-selected' : ''}" type="button" data-compare-plugin="${escapeHTML(module.id)}" aria-pressed="${compareIds.has(module.id) ? 'true' : 'false'}">${compareIds.has(module.id) ? 'EN COMPARACIÓN ✓' : 'COMPARAR +'}</button>
              <a class="plugin-card-primary-link" href="module.html?id=${encodeURIComponent(module.id)}">VER MÓDULO →</a>
            </div>
          </div>
        </div>
      </article>`;
  }

  function activeFilterEntries() {
    const family = Catalog.FAMILY_DEFINITIONS.find(item => item.key === state.family);
    return [
      state.q ? { key: 'q', label: `“${state.q}”` } : null,
      state.family ? { key: 'family', label: family?.label || state.family } : null,
      state.type ? { key: 'type', label: state.type } : null,
      state.subgroup ? { key: 'subgroup', label: state.subgroup } : null,
      state.developer ? { key: 'developer', label: state.developer } : null,
      state.savedOnly ? { key: 'savedOnly', label: 'SOLO GUARDADOS' } : null
    ].filter(Boolean);
  }

  function clearStateKey(key) {
    state[key] = '';
    if (key === 'q') {
      $('#catalogSearch').value = '';
      $('#catalogHeaderSearch').value = '';
    } else if (key === 'savedOnly') {
      state.savedOnly = false;
      if (state.browserMode === 'saved') state.browserMode = 'family';
      populateFilters();
    } else {
      const selectors = {
        family: '#familyFilter',
        type: '#typeFilter',
        subgroup: '#subgroupFilter',
        developer: '#developerFilter'
      };
      if (selectors[key]) $(selectors[key]).value = '';
    }
    render();
  }

  function clearAllFilters() {
    state.q = '';
    state.family = '';
    state.type = '';
    state.subgroup = '';
    state.developer = '';
    state.savedOnly = false;
    if (state.browserMode === 'saved') state.browserMode = 'family';
    populateFilters();
    render();
  }

  function renderActiveFilters() {
    const entries = activeFilterEntries();
    $('#mobileFilterCount').textContent = entries.length;
    const markup = entries.map(item => `
      <span class="active-filter-chip">
        ${escapeHTML(item.label)}
        <button type="button" data-clear-filter="${item.key}" aria-label="Quitar filtro ${escapeHTML(item.label)}">×</button>
      </span>
    `).join('');

    $$('[data-active-filter-chips]').forEach(chips => {
      chips.innerHTML = markup;
      chips.querySelectorAll('[data-clear-filter]').forEach(button => {
        button.addEventListener('click', () => clearStateKey(button.dataset.clearFilter));
      });
    });

    const status = $('#catalogFilterStatus');
    if (status) status.hidden = entries.length === 0;
  }

  function renderCompareTray() {
    if (!Compare) return;
    const tray = $('#compareTray');
    const itemsRoot = $('#compareTrayItems');
    const count = $('#compareTrayCount');
    const open = $('#openComparison');
    if (!tray || !itemsRoot || !count || !open) return;
    const selected = Compare.modulesFor(modules);
    tray.hidden = selected.length === 0;
    document.body.classList.toggle('has-compare-tray', selected.length > 0);
    count.textContent = `${selected.length} / ${Compare.maxItems}`;
    itemsRoot.innerHTML = selected.map(item => {
      const hasRealImage = Boolean(item.image?.src);
      const imageSrc = hasRealImage ? item.image.src : Catalog.fallbackImage(item);
      return `<div class="compare-tray-item">
        <div class="compare-tray-thumb${hasRealImage ? '' : ' uses-fallback'}"><img src="${escapeHTML(imageSrc)}" alt=""${hasRealImage ? ` style="${thumbnailStyle(item)}"` : ''}></div>
        <div class="compare-tray-copy"><strong>${escapeHTML(item.name)}</strong><span>${escapeHTML(item.developer || '')}</span></div>
        <button type="button" data-remove-compare="${escapeHTML(item.id)}" aria-label="Quitar ${escapeHTML(item.name)}">×</button>
      </div>`;
    }).join('');
    itemsRoot.querySelectorAll('[data-remove-compare]').forEach(button => button.addEventListener('click', () => {
      Compare.remove(button.dataset.removeCompare);
      render();
    }));
    const ready = selected.length >= 2;
    open.setAttribute('aria-disabled', String(!ready));
    open.href = ready ? Compare.compareHref(selected.map(item => item.id)) : '#';
    open.textContent = ready ? `COMPARAR ${selected.length} PLUGINS →` : 'SELECCIONA 2 PLUGINS';
  }

  function render() {
    viewedIds = new Set(Activity?.read().map(item => item.id) || []);
    savedIds = new Set(Activity?.readSaved().map(item => item.id) || []);
    compareIds = new Set(Compare?.read() || []);
    const savedCount = $('#savedFilterCount');
    if (savedCount) savedCount.textContent = savedIds.size;
    const savedButton = $('#savedOnlyFilter');
    if (savedButton) {
      savedButton.classList.toggle('active', state.savedOnly);
      savedButton.setAttribute('aria-pressed', String(state.savedOnly));
    }
    const filtered = sortModules(filterModules());
    $('#catalogResultCount').textContent = filtered.length;
    $('#pluginCatalogGrid').innerHTML = filtered.map(cardMarkup).join('');
    $$('[data-save-plugin]').forEach(button => {
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        Activity?.toggleSaved(button.dataset.savePlugin);
        render();
      });
    });
    $$('[data-preview-plugin]').forEach(button => {
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        openQuickPreview(button.dataset.previewPlugin, button);
      });
    });
    if (quickPreviewModuleId) renderQuickPreview();
    $$('[data-compare-plugin]').forEach(button => {
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        if (!Compare) return;
        const result = Compare.toggle(button.dataset.comparePlugin);
        if (result.full) {
          showToast('Puedes comparar un máximo de 3 plugins.');
          return;
        }
        render();
      });
    });
    $('#catalogEmpty').hidden = filtered.length !== 0;
    $('#catalogSummary').textContent = `${modules.length} módulos · ${Catalog.uniqueValues(modules, 'developer').length} desarrolladores · catálogo generado desde Excel`;
    renderActiveFilters();
    if ($('#catalogVisualGrid')) renderBrowser();
    renderCompareTray();
    syncURL();
  }

  function setMobileFilters(open) {
    const sidebar = $('#catalogSidebar');
    const button = $('#openMobileFilters');
    sidebar.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('catalog-filters-open', open);
    if (open) requestAnimationFrame(() => $('#catalogSearch')?.focus());
  }

  function bind() {
    const pairedSearch = [$('#catalogSearch'), $('#catalogHeaderSearch')];
    pairedSearch.forEach(input => input.addEventListener('input', event => {
      state.q = event.target.value;
      pairedSearch.forEach(other => { if (other !== event.target) other.value = state.q; });
      render();
    }));

    const mappings = [
      ['#familyFilter', 'family'],
      ['#typeFilter', 'type'],
      ['#subgroupFilter', 'subgroup'],
      ['#developerFilter', 'developer'],
      ['#sortCatalog', 'sort']
    ];
    mappings.forEach(([selector, key]) => $(selector).addEventListener('change', event => {
      state[key] = event.target.value;
      render();
    }));

    $('#savedOnlyFilter')?.addEventListener('click', () => {
      state.savedOnly = !state.savedOnly;
      if (!state.savedOnly && state.browserMode === 'saved') state.browserMode = 'family';
      render();
    });

    $('#clearCatalogFilters').addEventListener('click', clearAllFilters);
    $$('[data-clear-all-filters]').forEach(button => button.addEventListener('click', clearAllFilters));

    $('#openMobileFilters')?.addEventListener('click', () => setMobileFilters(true));
    $('#closeMobileFilters')?.addEventListener('click', () => setMobileFilters(false));
    $('#applyMobileFilters')?.addEventListener('click', () => setMobileFilters(false));

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (quickPreviewModuleId) {
        closeQuickPreview();
        return;
      }
      setMobileFilters(false);
    });

    $$('[data-quick-preview-close]').forEach(button => button.addEventListener('click', closeQuickPreview));
    $('#quickPreviewClose')?.addEventListener('click', closeQuickPreview);

    $('#catalogSidebar')?.addEventListener('click', event => {
      if (event.target === $('#catalogSidebar')) setMobileFilters(false);
    });

    $$('.catalog-browser-tab').forEach(tab => tab.addEventListener('click', () => {
      state.browserMode = tab.dataset.browserMode;
      if (state.browserMode === 'saved') state.savedOnly = true;
      render();
    }));

    $('#clearCompareTray')?.addEventListener('click', () => {
      Compare?.clear();
      render();
    });
    $('#openComparison')?.addEventListener('click', event => {
      if (event.currentTarget.getAttribute('aria-disabled') === 'true') event.preventDefault();
    });
    window.addEventListener('storage', event => {
      const activityKey = Activity && [Activity.recentStorageKey, Activity.savedStorageKey].includes(event.key);
      const compareKey = Compare && event.key === Compare.storageKey;
      if (!activityKey && !compareKey) return;
      render();
    });
    window.addEventListener('pluginmatch:compare-change', () => render());
    window.addEventListener('pluginmatch:activity-change', () => render());
    window.addEventListener('pageshow', () => render());
  }

  async function init() {
    await window.PluginMatchCloudLibrary?.waitUntilReady?.();
    hydrateFromURL();
    modules = await Catalog.getModules();
    populateFilters();
    bind();
    render();
    const Ratings = window.PluginMatchCommunityRatings;
    if (Ratings?.fetchSummaries) {
      communityRatings = await Ratings.fetchSummaries(modules.map(module => module.id));
      render();
    }
  }

  init().catch(error => {
    console.error(error);
    $('#catalogSummary').textContent = 'No se pudo cargar el catálogo.';
  });
})();
