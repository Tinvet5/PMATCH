
(() => {
  const Catalog = window.PluginMatchPublicCatalog;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  let modules = [];

  const BRAND_LOGOS = {
    'Arturia': 'assets/brands/arturia.png',
    'Baby Audio': 'assets/brands/baby-audio.jpg',
    'FabFilter': 'assets/brands/fabfilter.png',
    'Acustica audio': 'assets/brands/acustica-audio.jpg'
  };

  const state = {
    q: '',
    family: '',
    type: '',
    subgroup: '',
    developer: '',
    sort: 'name',
    browserMode: 'family'
  };

  function escapeHTML(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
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
  }

  function syncURL() {
    const params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.family) params.set('familia', state.family);
    if (state.type) params.set('tipo', state.type);
    if (state.subgroup) params.set('subgrupo', state.subgroup);
    if (state.developer) params.set('desarrollador', state.developer);
    const query = params.toString();
    history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`);
  }

  function populateFilters() {
    const familySelect = $('#familyFilter');
    familySelect.innerHTML = '<option value="">TODAS</option>' + Catalog.familyStats(modules)
      .map(item => optionMarkup(item.key, `${item.label} (${item.count})`)).join('');

    $('#typeFilter').innerHTML = '<option value="">TODOS</option>' + Catalog.uniqueValues(modules, 'type').map(optionMarkup).join('');
    $('#subgroupFilter').innerHTML = '<option value="">TODOS</option>' + Catalog.uniqueValues(modules, 'subgroup').map(optionMarkup).join('');
    $('#developerFilter').innerHTML = '<option value="">TODOS</option>' + Catalog.uniqueValues(modules, 'developer').map(optionMarkup).join('');

    $('#catalogSearch').value = state.q;
    $('#catalogHeaderSearch').value = state.q;
    familySelect.value = state.family;
    $('#typeFilter').value = state.type;
    $('#subgroupFilter').value = state.subgroup;
    $('#developerFilter').value = state.developer;
  }

  function filterModules() {
    const q = Catalog.normalize(state.q);
    return modules.filter(module => {
      if (state.family && Catalog.familyKey(module) !== state.family) return false;
      if (state.type && module.category !== state.type) return false;
      if (state.subgroup && module.subtype !== state.subgroup) return false;
      if (state.developer && module.developer !== state.developer) return false;
      if (q && !Catalog.searchText(module).includes(q)) return false;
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

  function isFreeModule(module) {
    const text = Catalog.searchText(module);
    return /\bfree\b|gratis|gratuito|sin costo/.test(text);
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
        return {
          kind: 'developer',
          key: developer,
          label: developer,
          image: BRAND_LOGOS[developer] || moduleImage(sample),
          count: modules.filter(module => module.developer === developer).length,
          brandLogo: Boolean(BRAND_LOGOS[developer])
        };
      });
    }
    if (state.browserMode === 'free') {
      return sortModules(modules.filter(isFreeModule)).slice(0, 12).map(module => ({ kind: 'module', key: module.id, label: module.name, sub: module.developer, image: moduleImage(module), count: module.category }));
    }
    return Catalog.familyStats(modules).map(item => ({ kind: 'family', key: item.key, label: item.label, image: `assets/${item.image}`, count: item.count }));
  }

  function visualCardMarkup(item) {
    if (item.kind === 'module') {
      return `
      <article class="catalog-visual-card is-module" data-browser-item="module" data-key="${escapeHTML(item.key)}" tabindex="0" role="link" aria-label="Abrir ${escapeHTML(item.label)}">
        <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.label)}" loading="lazy" />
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

  function cardMarkup(module) {
    const family = Catalog.familyFor(module);
    const hasRealImage = Boolean(module.image?.src);
    const imageSrc = hasRealImage ? module.image.src : Catalog.fallbackImage(module);
    const meta = [module.category, module.subtype].filter(Boolean).join(' · ');
    const description = String(module.description || '').trim();
    return `
      <article class="plugin-catalog-card">
        <a class="plugin-card-visual" href="module.html?id=${encodeURIComponent(module.id)}" aria-label="Abrir ${escapeHTML(module.name)}">
          <img src="${escapeHTML(imageSrc)}" alt="${escapeHTML(hasRealImage ? `Interfaz de ${module.name}` : family.label)}" loading="lazy" />
          ${hasRealImage ? '' : '<span class="image-pending-badge">IMAGEN PENDIENTE</span>'}
        </a>
        <div class="plugin-card-copy">
          <div class="plugin-card-eyebrow">${escapeHTML(module.developer || 'DESARROLLADOR')}</div>
          <h2><a href="module.html?id=${encodeURIComponent(module.id)}">${escapeHTML(module.name)}</a></h2>
          <p class="plugin-card-meta">${escapeHTML(meta || family.label)}</p>
          <p class="plugin-card-description">${escapeHTML(description)}</p>
          <div class="plugin-card-footer">
            <span>${escapeHTML(family.label)}</span>
            <a href="module.html?id=${encodeURIComponent(module.id)}">VER MÓDULO →</a>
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
      state.developer ? { key: 'developer', label: state.developer } : null
    ].filter(Boolean);
  }

  function clearStateKey(key) {
    state[key] = '';
    if (key === 'q') {
      $('#catalogSearch').value = '';
      $('#catalogHeaderSearch').value = '';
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

  function renderActiveFilters() {
    const entries = activeFilterEntries();
    $('#mobileFilterCount').textContent = entries.length;
    const chips = $('#activeFilterChips');
    chips.innerHTML = entries.map(item => `
      <span class="active-filter-chip">
        ${escapeHTML(item.label)}
        <button type="button" data-clear-filter="${item.key}" aria-label="Quitar filtro ${escapeHTML(item.label)}">×</button>
      </span>
    `).join('');
    chips.querySelectorAll('[data-clear-filter]').forEach(button => {
      button.addEventListener('click', () => clearStateKey(button.dataset.clearFilter));
    });
  }

  function render() {
    const filtered = sortModules(filterModules());
    $('#catalogResultCount').textContent = filtered.length;
    $('#pluginCatalogGrid').innerHTML = filtered.map(cardMarkup).join('');
    $('#catalogEmpty').hidden = filtered.length !== 0;
    $('#catalogSummary').textContent = `${modules.length} módulos · ${Catalog.uniqueValues(modules, 'developer').length} desarrolladores · catálogo generado desde Excel`;
    renderActiveFilters();
    if ($('#catalogVisualGrid')) renderBrowser();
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

    $('#clearCatalogFilters').addEventListener('click', () => {
      state.q = '';
      state.family = '';
      state.type = '';
      state.subgroup = '';
      state.developer = '';
      populateFilters();
      render();
    });

    $('#openMobileFilters')?.addEventListener('click', () => setMobileFilters(true));
    $('#closeMobileFilters')?.addEventListener('click', () => setMobileFilters(false));
    $('#applyMobileFilters')?.addEventListener('click', () => setMobileFilters(false));

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') setMobileFilters(false);
    });

    $('#catalogSidebar')?.addEventListener('click', event => {
      if (event.target === $('#catalogSidebar')) setMobileFilters(false);
    });

    $$('.catalog-browser-tab').forEach(tab => tab.addEventListener('click', () => {
      state.browserMode = tab.dataset.browserMode;
      renderBrowser();
    }));
  }

  async function init() {
    hydrateFromURL();
    modules = await Catalog.getModules();
    populateFilters();
    bind();
    render();
  }

  init().catch(error => {
    console.error(error);
    $('#catalogSummary').textContent = 'No se pudo cargar el catálogo.';
  });
})();
