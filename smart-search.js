(() => {
  const Catalog = window.PluginMatchPublicCatalog;
  if (!Catalog) return;

  const STORAGE_KEY = 'pluginmatch_recent_searches_v1';
  const MAX_RECENT = 6;
  const MAX_MODULES = 5;
  let controllerCounter = 0;
  const $inputs = [...new Set([
    ...document.querySelectorAll('[data-catalog-search]'),
    document.querySelector('#catalogSearch')
  ].filter(Boolean))];
  if (!$inputs.length) return;

  const escapeHTML = value => {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
  };

  function readRecent() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter(item => typeof item === 'string' && item.trim()).slice(0, MAX_RECENT) : [];
    } catch (_) {
      return [];
    }
  }

  function writeRecent(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_RECENT)));
    } catch (_) {}
  }

  function remember(query) {
    const clean = String(query || '').trim();
    if (!clean) return;
    const normalized = Catalog.normalize(clean);
    const next = [clean, ...readRecent().filter(item => Catalog.normalize(item) !== normalized)];
    writeRecent(next);
  }

  function clearRecent() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
  }

  function thumbnail(module) {
    return module?.image?.src || Catalog.fallbackImage(module);
  }

  function thumbnailStyle(module) {
    const saved = module?.image?.thumbnail || {};
    const zoom = Math.max(.5, Math.min(2.5, Number(saved.zoom) || 1));
    const offsetX = Math.max(-50, Math.min(50, Number(saved.offsetX) || 0));
    const offsetY = Math.max(-50, Math.min(50, Number(saved.offsetY) || 0));
    const fit = saved.fit === 'cover' ? 'cover' : 'contain';
    return `--smart-search-zoom:${zoom};object-fit:${fit};object-position:${50 + offsetX}% ${50 + offsetY}%`;
  }

  function highlight(value, query) {
    const text = String(value ?? '');
    const terms = String(query || '').trim().split(/\s+/).filter(term => term.length > 1);
    if (!terms.length) return escapeHTML(text);
    const escapedTerms = terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const pattern = new RegExp(`(${escapedTerms.join('|')})`, 'ig');
    return text.split(pattern).map((part, index) => index % 2
      ? `<mark>${escapeHTML(part)}</mark>`
      : escapeHTML(part)).join('');
  }

  function uniqueEntitySuggestions(modules, field, query, kind, parameter, limit = 3) {
    const values = Catalog.uniqueValues(modules, field);
    return values
      .map(label => ({ label, score: Catalog.textMatchScore(label, query, 1) }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label, 'es'))
      .slice(0, limit)
      .map(item => ({
        kind,
        label: item.label,
        meta: kind === 'developer' ? 'DESARROLLADOR' : kind === 'type' ? 'TIPO' : 'SUBGRUPO',
        url: `plugins.html?${parameter}=${encodeURIComponent(item.label)}`,
        score: item.score
      }));
  }

  function buildSuggestions(modules, query) {
    const q = String(query || '').trim();
    if (!q) return [];

    const moduleSuggestions = modules
      .map(module => ({ module, score: Catalog.searchScore(module, q) }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score || String(a.module.name).localeCompare(String(b.module.name), 'es'))
      .slice(0, MAX_MODULES)
      .map(({ module, score }) => ({
        kind: 'module',
        id: module.id,
        label: module.name,
        meta: [module.developer, module.category, module.subtype].filter(Boolean).join(' · '),
        url: `module.html?id=${encodeURIComponent(module.id)}`,
        image: thumbnail(module),
        imageStyle: thumbnailStyle(module),
        score
      }));

    return [
      { group: 'PLUGINS', items: moduleSuggestions },
      { group: 'DESARROLLADORES', items: uniqueEntitySuggestions(modules, 'developer', q, 'developer', 'desarrollador') },
      { group: 'TIPOS', items: uniqueEntitySuggestions(modules, 'type', q, 'type', 'tipo') },
      { group: 'SUBGRUPOS', items: uniqueEntitySuggestions(modules, 'subgroup', q, 'subgroup', 'subgrupo') }
    ].filter(group => group.items.length);
  }

  function createController(input, modules) {
    const controllerId = ++controllerCounter;
    const panel = document.createElement('div');
    panel.className = 'smart-search-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'listbox');
    panel.setAttribute('aria-label', 'Sugerencias de búsqueda');
    document.body.append(panel);

    let flatItems = [];
    let activeIndex = -1;
    let open = false;

    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');

    function place() {
      if (!open) return;
      const rect = input.getBoundingClientRect();
      const viewportPadding = 12;
      const desired = Math.max(340, Math.min(560, rect.width + 120));
      const width = Math.min(desired, window.innerWidth - viewportPadding * 2);
      let left = rect.left;
      if (left + width > window.innerWidth - viewportPadding) left = window.innerWidth - viewportPadding - width;
      left = Math.max(viewportPadding, left);
      const spaceBelow = window.innerHeight - rect.bottom - 20;
      const spaceAbove = rect.top - 20;
      const openAbove = spaceBelow < 260 && spaceAbove > spaceBelow;
      const available = Math.max(180, openAbove ? spaceAbove : spaceBelow);
      panel.style.width = `${width}px`;
      panel.style.left = `${left}px`;
      panel.style.maxHeight = `${Math.min(520, available)}px`;
      panel.style.top = openAbove ? 'auto' : `${rect.bottom + 8}px`;
      panel.style.bottom = openAbove ? `${window.innerHeight - rect.top + 8}px` : 'auto';
    }

    function close() {
      open = false;
      activeIndex = -1;
      panel.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }

    function setActive(index) {
      const items = [...panel.querySelectorAll('[data-smart-search-index]')];
      if (!items.length) return;
      activeIndex = Math.max(0, Math.min(items.length - 1, index));
      items.forEach((item, itemIndex) => item.classList.toggle('is-active', itemIndex === activeIndex));
      const target = items[activeIndex];
      input.setAttribute('aria-activedescendant', target.id);
      target.scrollIntoView({ block: 'nearest' });
    }

    function recentMarkup() {
      const recent = readRecent();
      flatItems = recent.map(query => ({ kind: 'recent', label: query, meta: 'BÚSQUEDA RECIENTE', url: `plugins.html?q=${encodeURIComponent(query)}` }));
      if (!recent.length) return '';
      return `
        <div class="smart-search-group">
          <div class="smart-search-group-head">
            <span>BÚSQUEDAS RECIENTES</span>
            <button type="button" data-smart-search-clear>ELIMINAR</button>
          </div>
          ${recent.map((query, index) => `
            <button class="smart-search-item is-recent" id="smart-search-${controllerId}-${index}" type="button" role="option" data-smart-search-index="${index}">
              <span class="smart-search-recent-icon" aria-hidden="true">↺</span>
              <span class="smart-search-item-copy"><strong>${escapeHTML(query)}</strong><small>BÚSQUEDA RECIENTE</small></span>
              <span class="smart-search-arrow" aria-hidden="true">↗</span>
            </button>`).join('')}
        </div>`;
    }

    function resultMarkup(groups, query) {
      flatItems = [];
      let index = 0;
      const html = groups.map(group => {
        const items = group.items.map(item => {
          const currentIndex = index++;
          flatItems.push(item);
          return `
            <button class="smart-search-item is-${item.kind}" id="smart-search-${controllerId}-${currentIndex}" type="button" role="option" data-smart-search-index="${currentIndex}">
              ${item.kind === 'module'
                ? `<span class="smart-search-thumb"><img src="${escapeHTML(item.image)}" alt="" style="${item.imageStyle || ''}" /></span>`
                : `<span class="smart-search-entity-icon" aria-hidden="true">${item.kind === 'developer' ? 'D' : item.kind === 'type' ? 'T' : 'S'}</span>`}
              <span class="smart-search-item-copy">
                <strong>${highlight(item.label, query)}</strong>
                <small>${escapeHTML(item.meta || '')}</small>
              </span>
              <span class="smart-search-arrow" aria-hidden="true">↗</span>
            </button>`;
        }).join('');
        return `<div class="smart-search-group"><div class="smart-search-group-head"><span>${group.group}</span></div>${items}</div>`;
      }).join('');

      if (html) return html;
      flatItems = [{ kind: 'query', label: query, meta: 'BUSCAR EN EL CATÁLOGO', url: `plugins.html?q=${encodeURIComponent(query)}` }];
      return `
        <div class="smart-search-empty">
          <strong>NO HAY COINCIDENCIAS DIRECTAS</strong>
          <p>Podemos buscar “${escapeHTML(query)}” en todo el catálogo.</p>
          <button type="button" data-smart-search-index="0" id="smart-search-${controllerId}-0">BUSCAR EN CATÁLOGO →</button>
        </div>`;
    }

    function bindPanelActions() {
      panel.querySelector('[data-smart-search-clear]')?.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        clearRecent();
        render();
      });
      panel.querySelectorAll('[data-smart-search-index]').forEach(button => {
        button.addEventListener('mouseenter', () => setActive(Number(button.dataset.smartSearchIndex)));
        button.addEventListener('mousedown', event => event.preventDefault());
        button.addEventListener('click', event => {
          event.preventDefault();
          commit(flatItems[Number(button.dataset.smartSearchIndex)]);
        });
      });
    }

    function render() {
      const query = input.value.trim();
      activeIndex = -1;
      if (!query) panel.innerHTML = recentMarkup();
      else panel.innerHTML = resultMarkup(buildSuggestions(modules, query), query);

      if (!panel.innerHTML.trim()) {
        close();
        return;
      }
      open = true;
      panel.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      place();
      bindPanelActions();
    }

    function commit(item) {
      if (!item) return;
      const query = input.value.trim();
      if (query) remember(query);
      else if (item.kind === 'recent') remember(item.label);
      close();
      location.href = item.url;
    }

    input.addEventListener('focus', render);
    input.addEventListener('input', render);
    input.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown') {
        if (!open) render();
        if (flatItems.length) {
          event.preventDefault();
          event.stopImmediatePropagation();
          setActive(activeIndex < 0 ? 0 : activeIndex + 1);
        }
        return;
      }
      if (event.key === 'ArrowUp' && open && flatItems.length) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setActive(activeIndex <= 0 ? flatItems.length - 1 : activeIndex - 1);
        return;
      }
      if (event.key === 'Escape' && open) {
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
        return;
      }
      if (event.key !== 'Enter') return;
      const query = input.value.trim();
      if (activeIndex >= 0 && flatItems[activeIndex]) {
        event.preventDefault();
        event.stopImmediatePropagation();
        commit(flatItems[activeIndex]);
        return;
      }
      if (!query) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      remember(query);
      close();
      if (document.body.dataset.page !== 'catalog') {
        location.href = `plugins.html?q=${encodeURIComponent(query)}`;
      }
    });

    document.addEventListener('pointerdown', event => {
      if (!open || event.target === input || panel.contains(event.target)) return;
      close();
    });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
  }

  Catalog.getModules().then(modules => {
    $inputs.forEach(input => createController(input, modules));
  }).catch(error => console.warn('Smart Search no pudo cargar el catálogo.', error));

  window.PluginMatchSmartSearch = {
    storageKey: STORAGE_KEY,
    readRecent,
    remember,
    clearRecent
  };
})();
