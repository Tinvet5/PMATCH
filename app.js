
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

const featuredPlugins = [
  { name: 'EMISSARY 2001', meta: 'Amp Sim · High-Gain', image: 'featured/emissary-2001.webp', href: 'plugins.html?familia=otros' },
  { name: 'COFFEE THE PUN - ACUSTICA AUDIO', meta: 'Preamps / EQ · Acustica Audio', image: 'featured/coffee-the-pun.webp', href: 'plugins.html?familia=preamps' },
  { name: 'BLACKHOLE 2CH - FINE CLASSICS', meta: 'Lo-Fi / Texturas · Fine Classics', image: 'featured/blackhole-2ch.webp', href: 'plugins.html?familia=lofi-texturas' }
];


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
  const Catalog = window.PluginMatchPublicCatalog;
  const grid = $('#categoryGrid');
  if (!grid || !Catalog) return;

  const modules = await Catalog.getModules();
  let searchTerm = '';

  function cardMarkup(family) {
    return `
      <a class="category-card dynamic-category-card" href="plugins.html?familia=${encodeURIComponent(family.key)}" aria-label="Abrir ${family.label}">
        <img src="assets/${family.image}" alt="${family.label}" loading="lazy" />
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
          .filter(module => Catalog.searchText(module).includes(normalized))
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

  let featuredIndex = 0;
  const card = $('#featuredCard');
  const stage = $('#featuredStage');
  const image = $('#featuredImage');
  const name = $('#featuredName');
  const meta = $('#featuredMeta');
  const pagination = $('#featuredPagination');

  function commitFeatured() {
    const plugin = featuredPlugins[featuredIndex];
    image.src = `assets/${plugin.image}`;
    image.alt = plugin.name;
    name.textContent = plugin.name;
    meta.textContent = plugin.meta;
    card.dataset.href = plugin.href;
    renderPagination();
  }

  function renderPagination() {
    if (!pagination) return;
    pagination.innerHTML = featuredPlugins.map((plugin, index) => `
      <button type="button"
        class="${index === featuredIndex ? 'active' : ''}"
        aria-label="Ver ${plugin.name}"
        aria-current="${index === featuredIndex ? 'true' : 'false'}"
        data-featured-index="${index}"></button>
    `).join('');
    $$('[data-featured-index]', pagination).forEach(button => {
      button.addEventListener('click', () => {
        featuredIndex = Number(button.dataset.featuredIndex);
        renderFeatured();
      });
    });
  }

  function renderFeatured() {
    card.classList.add('is-changing');
    setTimeout(() => {
      commitFeatured();
      requestAnimationFrame(() => card.classList.remove('is-changing'));
    }, 100);
  }

  function shiftFeatured(direction) {
    featuredIndex = (featuredIndex + direction + featuredPlugins.length) % featuredPlugins.length;
    renderFeatured();
  }

  $('#featuredPrev')?.addEventListener('click', () => shiftFeatured(-1));
  $('#featuredNext')?.addEventListener('click', () => shiftFeatured(1));

  let dragStartX = null;
  stage?.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragStartX = event.clientX;
  });
  stage?.addEventListener('pointerup', event => {
    if (dragStartX === null) return;
    const delta = event.clientX - dragStartX;
    dragStartX = null;
    if (Math.abs(delta) < 42) return;
    shiftFeatured(delta > 0 ? -1 : 1);
  });
  stage?.addEventListener('pointercancel', () => { dragStartX = null; });

  card?.addEventListener('click', () => {
    if (card.dataset.href) location.href = card.dataset.href;
  });
  card?.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && card.dataset.href) {
      event.preventDefault();
      location.href = card.dataset.href;
    }
  });

  commitFeatured();
  renderPublicVideos();
}

if (document.body.dataset.page === 'home') {
  initHome().catch(error => {
    console.error(error);
    showToast('No se pudo cargar el catálogo público.');
  });
}
