
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function showToast(message) {
  const toast = $('#toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
}


function escapeHTML(value) {
  const div = document.createElement('div');
  div.textContent = String(value ?? '');
  return div.innerHTML;
}

function recentThumbnailStyle(module) {
  const saved = module?.image?.thumbnail || {};
  const zoom = Math.max(0.5, Math.min(2.5, Number(saved.zoom) || 1));
  const offsetX = Math.max(-50, Math.min(50, Number(saved.offsetX) || 0));
  const offsetY = Math.max(-50, Math.min(50, Number(saved.offsetY) || 0));
  const fit = saved.fit === 'cover' ? 'cover' : 'contain';
  return `--thumbnail-zoom:${zoom};object-fit:${fit};object-position:${50 + offsetX}% ${50 + offsetY}%`;
}

function bookmarkIcon(saved = false) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.75 4.75A1.75 1.75 0 0 1 8.5 3h7A1.75 1.75 0 0 1 17.25 4.75V21L12 17.7 6.75 21V4.75Z"${saved ? ' fill="currentColor"' : ''}/></svg>`;
}

function renderSavedPlugins(modules, Catalog) {
  const Activity = window.PluginMatchLocalActivity;
  const section = $('#savedSection');
  const grid = $('#savedGrid');
  if (!Activity || !section || !grid) return;

  const allSaved = Activity.savedModules(modules);
  const saved = allSaved.slice(0, 8);
  section.hidden = allSaved.length === 0;
  $('#savedHomeCount').textContent = `${allSaved.length} ${allSaved.length === 1 ? 'GUARDADO' : 'GUARDADOS'}`;

  if (!allSaved.length) {
    grid.innerHTML = '';
    return;
  }

  grid.innerHTML = saved.map(({ module }) => {
    const hasRealImage = Boolean(module.image?.src);
    const imageSrc = hasRealImage ? module.image.src : Catalog.fallbackImage(module);
    const meta = [module.category, module.subtype].filter(Boolean).join(' · ') || Catalog.familyFor(module).label;
    return `
      <article class="saved-module-card">
        <a class="saved-module-link" href="module.html?id=${encodeURIComponent(module.id)}" aria-label="Abrir ${escapeHTML(module.name)}">
          <div class="saved-module-visual${hasRealImage ? '' : ' uses-fallback'}">
            <img src="${escapeHTML(imageSrc)}" alt="${escapeHTML(hasRealImage ? `Interfaz de ${module.name}` : Catalog.familyFor(module).label)}" loading="lazy"${hasRealImage ? ` style="${recentThumbnailStyle(module)}"` : ''} />
            <span>GUARDADO</span>
          </div>
          <div class="saved-module-copy">
            <span>${escapeHTML(module.developer || 'DESARROLLADOR')}</span>
            <h3>${escapeHTML(module.name || 'Plugin')}</h3>
            <p>${escapeHTML(meta)}</p>
            <strong>VER MÓDULO →</strong>
          </div>
        </a>
        <button class="saved-module-remove" type="button" data-unsave-home="${escapeHTML(module.id)}" aria-label="Quitar ${escapeHTML(module.name)} de guardados" title="Quitar de guardados">
          ${bookmarkIcon(true)}
        </button>
      </article>`;
  }).join('');

  $$('[data-unsave-home]', grid).forEach(button => {
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      Activity.unsave(button.dataset.unsaveHome);
      renderSavedPlugins(modules, Catalog);
      showToast('Plugin quitado de guardados.');
    });
  });

  const clearButton = $('#clearSavedPlugins');
  if (clearButton) clearButton.onclick = () => {
    Activity.clearSaved();
    renderSavedPlugins(modules, Catalog);
    showToast('Plugins guardados borrados.');
  };
}

function renderRecentActivity(modules, Catalog) {
  const Activity = window.PluginMatchLocalActivity;
  const section = $('#recentSection');
  if (!Activity || !section) return;

  const recent = Activity.recentModules(modules, 6);
  section.hidden = recent.length === 0;
  if (!recent.length) return;

  const [{ module: latest }, ...older] = recent;
  const hasLatestImage = Boolean(latest.image?.src);
  const latestImage = hasLatestImage ? latest.image.src : Catalog.fallbackImage(latest);
  const latestMeta = [latest.category, latest.subtype, latest.developer].filter(Boolean).join(' · ');
  const latestDescription = String(latest.description || '').trim();

  const continueCard = $('#continueCard');
  continueCard.innerHTML = `
    <a class="continue-module-card" href="module.html?id=${encodeURIComponent(latest.id)}" aria-label="Continuar ${escapeHTML(latest.name)}">
      <div class="continue-module-visual${hasLatestImage ? '' : ' uses-fallback'}">
        <img src="${escapeHTML(latestImage)}" alt="${escapeHTML(hasLatestImage ? `Interfaz de ${latest.name}` : Catalog.familyFor(latest).label)}"${hasLatestImage ? ` style="${recentThumbnailStyle(latest)}"` : ''} />
        <span>ÚLTIMO MÓDULO</span>
      </div>
      <div class="continue-module-copy">
        <span>${escapeHTML(latest.developer || 'PLUGIN MATCH')}</span>
        <h3>${escapeHTML(latest.name || 'Plugin')}</h3>
        <p class="continue-module-meta">${escapeHTML(latestMeta || Catalog.familyFor(latest).label)}</p>
        ${latestDescription ? `<p class="continue-module-description">${escapeHTML(latestDescription)}</p>` : ''}
        <strong>CONTINUAR MÓDULO →</strong>
      </div>
    </a>`;

  const grid = $('#recentGrid');
  const subheading = $('#recentSubheading');
  const count = $('#recentCount');
  subheading.hidden = older.length === 0;
  count.textContent = older.length ? `${older.length} ${older.length === 1 ? 'MÓDULO' : 'MÓDULOS'}` : '';
  grid.innerHTML = older.map(({ module }) => {
    const hasRealImage = Boolean(module.image?.src);
    const imageSrc = hasRealImage ? module.image.src : Catalog.fallbackImage(module);
    const meta = [module.category, module.subtype].filter(Boolean).join(' · ') || Catalog.familyFor(module).label;
    return `
      <a class="recent-module-card" href="module.html?id=${encodeURIComponent(module.id)}" aria-label="Volver a ${escapeHTML(module.name)}">
        <div class="recent-module-visual${hasRealImage ? '' : ' uses-fallback'}">
          <img src="${escapeHTML(imageSrc)}" alt="${escapeHTML(hasRealImage ? `Interfaz de ${module.name}` : Catalog.familyFor(module).label)}" loading="lazy"${hasRealImage ? ` style="${recentThumbnailStyle(module)}"` : ''} />
          <span>VISTO</span>
        </div>
        <div class="recent-module-copy">
          <span>${escapeHTML(module.developer || 'DESARROLLADOR')}</span>
          <h3>${escapeHTML(module.name || 'Plugin')}</h3>
          <p>${escapeHTML(meta)}</p>
        </div>
      </a>`;
  }).join('');

  const clearButton = $('#clearRecentHistory');
  if (clearButton) clearButton.onclick = () => {
    Activity.clear();
    section.hidden = true;
    continueCard.innerHTML = '';
    grid.innerHTML = '';
    showToast('Historial local borrado.');
  };
}


function youtubeEmbedUrl(id) {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`;
}

function renderPublicVideos() {
  const content = window.PLUGIN_MATCH_SOCIAL_CONTENT;
  const root = $('#videoHubGrid');
  if (!root || !content?.youtube?.length) return;

  root.innerHTML = content.youtube.map((video, index) => `
    <article class="video-card">
      <div class="video-frame-shell">
        <iframe
          src="${youtubeEmbedUrl(video.id)}"
          title="${video.title || `Video recomendado ${index + 1}`}"
          loading="lazy"
          referrerpolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowfullscreen></iframe>
      </div>
      <div class="video-card-copy">
        <span>${video.label || 'VIDEO'}</span>
        <h3>${video.title || `Video recomendado ${index + 1}`}</h3>
        <a href="${video.url}" target="_blank" rel="noopener noreferrer">VER EN YOUTUBE ↗</a>
      </div>
    </article>
  `).join('');
}

async function initHome() {
  await window.PluginMatchCloudLibrary?.waitUntilReady?.();
  const Catalog = window.PluginMatchPublicCatalog;
  const grid = $('#categoryGrid');
  if (!grid || !Catalog) return;

  const modules = await Catalog.getModules();
  let searchTerm = '';

  function homeFamilyImage(family) {
    const overrides = {
      limitadores: 'limiters-card.png',
      preamps: 'preamps-card.png',
      otros: 'others-card.png'
    };
    return overrides[family.key] || family.image;
  }

  function cardMarkup(family) {
    return `
      <a class="category-card dynamic-category-card" data-family="${family.key}" href="plugins.html?familia=${encodeURIComponent(family.key)}" aria-label="Abrir ${family.label}">
        <img src="assets/${homeFamilyImage(family)}" alt="${family.label}" loading="lazy" />
        <div class="category-copy">
          <span class="category-label">${family.label}</span>
        </div>
        <span class="category-count">${family.count} módulos</span>
      </a>`;
  }

  function categoryColumnCount() {
    if (window.innerWidth <= 720) return 1;
    if (window.innerWidth <= 980) return 2;
    return 4;
  }

  function renderCategories() {
    const normalized = Catalog.normalize(searchTerm);
    let families = Catalog.familyStats(modules);
    if (normalized) {
      const matchingFamilyKeys = new Set(
        modules
          .filter(module => Catalog.matchesSearch(module, normalized))
          .map(Catalog.familyKey)
      );
      families = families.filter(
        family => matchingFamilyKeys.has(family.key) || Catalog.normalize(family.label).includes(normalized)
      );
    }

    const columns = Array.from({ length: categoryColumnCount() }, () => []);
    families.forEach((family, index) => columns[index % columns.length].push(family));
    grid.innerHTML = columns
      .filter(column => column.length)
      .map(column => `<div class="category-column">${column.map(cardMarkup).join('')}</div>`)
      .join('');
    $('#emptyState').hidden = families.length !== 0;
  }

  renderCategories();
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(renderCategories, 120);
  });

  const search = $('#globalSearch');
  search?.addEventListener('input', event => {
    searchTerm = event.target.value;
    renderCategories();
  });

  renderSavedPlugins(modules, Catalog);
  renderRecentActivity(modules, Catalog);
  window.addEventListener('pageshow', () => {
    renderSavedPlugins(modules, Catalog);
    renderRecentActivity(modules, Catalog);
  });
  window.addEventListener('pluginmatch:activity-change', () => {
    renderSavedPlugins(modules, Catalog);
    renderRecentActivity(modules, Catalog);
  });
  window.addEventListener('storage', event => {
    const Activity = window.PluginMatchLocalActivity;
    if (Activity && event.key === Activity.savedStorageKey) renderSavedPlugins(modules, Catalog);
  });
  renderPublicVideos();
}

if (document.body.dataset.page === 'home') {
  initHome().catch(error => {
    console.error(error);
    showToast('No se pudo cargar el catálogo público.');
  });
}
