(() => {
  const Catalog = window.PluginMatchPublicCatalog;
  const Compare = window.PluginMatchCompare;
  const $ = selector => document.querySelector(selector);
  let allModules = [];
  let modules = [];
  let communityRatings = new Map();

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
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 1900);
  }

  function thumbnailSettings(module) {
    const saved = module?.image?.thumbnail || {};
    return {
      zoom: Math.max(.5, Math.min(2.5, Number(saved.zoom) || 1)),
      offsetX: Math.max(-50, Math.min(50, Number(saved.offsetX) || 0)),
      offsetY: Math.max(-50, Math.min(50, Number(saved.offsetY) || 0)),
      fit: saved.fit === 'cover' ? 'cover' : 'contain'
    };
  }

  function thumbnailStyle(module) {
    const thumb = thumbnailSettings(module);
    return `--thumbnail-zoom:${thumb.zoom};object-fit:${thumb.fit};object-position:${50 + thumb.offsetX}% ${50 + thumb.offsetY}%`;
  }

  function parsedIds() {
    const raw = new URLSearchParams(location.search).get('ids') || '';
    return raw.split(',').map(value => decodeURIComponent(value).trim()).filter(Boolean).slice(0, Compare.maxItems);
  }

  function syncURL() {
    const ids = modules.map(module => module.id);
    const url = new URL(location.href);
    if (ids.length) url.searchParams.set('ids', ids.join(','));
    else url.searchParams.delete('ids');
    history.replaceState(null, '', url);
  }

  function value(module, key) {
    if (key === 'developer') return module.developer || '—';
    if (key === 'family') return Catalog.familyFor(module).label || '—';
    if (key === 'type') return module.category || '—';
    if (key === 'subgroup') return module.subtype || '—';
    if (key === 'formats') return module.formats || '—';
    if (key === 'os') return module.operatingSystems || '—';
    if (key === 'controls') return String(Array.isArray(module.controls) ? module.controls.length : 0);
    if (key === 'videos') return String(Array.isArray(module.videos) ? module.videos.length : 0);
    return '—';
  }

  function listMarkup(items) {
    const clean = (Array.isArray(items) ? items : []).filter(item => item?.title || item?.description);
    if (!clean.length) return '<span class="compare-value">—</span>';
    return `<ul class="compare-list">${clean.map(item => `<li><strong>${escapeHTML(item.title || '')}</strong>${item.description ? ` · ${escapeHTML(item.description)}` : ''}</li>`).join('')}</ul>`;
  }

  function ratingMarkup(module, maxRating, maxCount) {
    const rating = Math.max(0, Math.min(5, Number(module.rating) || 0));
    if (!rating) return '<span class="compare-value">SIN VALORACIÓN</span>';
    const rounded = Math.round(rating);
    const highest = rating === maxRating && maxCount === 1;
    return `<div class="compare-rating${highest ? ' is-highest' : ''}">
      <span class="compare-rating-number">${rating.toFixed(1)}</span>
      <span class="compare-rating-stars" aria-hidden="true">${'★'.repeat(rounded)}${'☆'.repeat(5 - rounded)}</span>
      ${highest ? '<span class="compare-rating-badge">MÁS ALTA</span>' : ''}
    </div>`;
  }

  function communityRatingMarkup(module, maxRating, maxCount) {
    const summary = communityRatings.get(module.id);
    const rating = Number(summary?.average) || 0;
    const count = Number(summary?.count) || 0;
    if (!count) return '<span class="compare-value">SIN VALORACIONES</span>';
    const rounded = Math.max(0, Math.min(5, Math.round(rating)));
    const highest = rating === maxRating && maxCount === 1;
    return `<div class="compare-rating${highest ? ' is-highest' : ''}">
      <span class="compare-rating-number">${rating.toFixed(1)}</span>
      <span class="compare-rating-stars" aria-hidden="true">${'★'.repeat(rounded)}${'☆'.repeat(5 - rounded)}</span>
      <small class="compare-rating-count">${count.toLocaleString('es-CL')} ${count === 1 ? 'valoración' : 'valoraciones'}</small>
      ${highest ? '<span class="compare-rating-badge">MÁS ALTA</span>' : ''}
    </div>`;
  }

  function pluginHeader(module) {
    const hasReal = Boolean(module.image?.src);
    const image = hasReal ? module.image.src : Catalog.fallbackImage(module);
    const meta = [module.category, module.subtype].filter(Boolean).join(' · ') || Catalog.familyFor(module).label;
    return `<div class="compare-header-cell compare-cell">
      <button class="compare-remove" type="button" data-remove-compare="${escapeHTML(module.id)}" aria-label="Quitar ${escapeHTML(module.name)} de la comparación">×</button>
      <div class="compare-plugin-visual${hasReal ? '' : ' uses-fallback'}">
        <img src="${escapeHTML(image)}" alt="${escapeHTML(module.name)}"${hasReal ? ` style="${thumbnailStyle(module)}"` : ''} />
      </div>
      <div class="compare-plugin-copy">
        <span>${escapeHTML(module.developer || 'DESARROLLADOR')}</span>
        <h2>${escapeHTML(module.name || 'Plugin')}</h2>
        <p>${escapeHTML(meta)}</p>
        <a href="module.html?id=${encodeURIComponent(module.id)}">ABRIR MÓDULO →</a>
      </div>
    </div>`;
  }

  function render() {
    const shell = $('#compareShell');
    if (modules.length < 2) {
      shell.innerHTML = `<div class="compare-empty"><div><span>COMPARACIÓN</span><h2>SELECCIONA AL MENOS 2 PLUGINS</h2><p>Agrega plugins desde el catálogo usando el botón “Comparar”. Puedes mantener hasta tres seleccionados mientras navegas.</p><a href="plugins.html">IR AL CATÁLOGO →</a></div></div>`;
      $('#copyComparison').disabled = true;
      syncURL();
      return;
    }
    $('#copyComparison').disabled = false;
    const ratings = modules.map(module => Math.max(0, Math.min(5, Number(module.rating) || 0))).filter(Boolean);
    const maxRating = ratings.length ? Math.max(...ratings) : 0;
    const maxCount = ratings.filter(rating => rating === maxRating).length;
    const communityValues = modules.map(module => Number(communityRatings.get(module.id)?.average) || 0).filter(Boolean);
    const maxCommunityRating = communityValues.length ? Math.max(...communityValues) : 0;
    const maxCommunityCount = communityValues.filter(rating => rating === maxCommunityRating).length;
    const rows = [
      ['DESARROLLADOR', 'developer'], ['FAMILIA', 'family'], ['TIPO', 'type'], ['SUBGRUPO', 'subgroup'],
      ['VALORACIÓN PLUGIN MATCH', 'rating'], ['VALORACIÓN COMUNIDAD', 'communityRating'], ['FORMATOS', 'formats'], ['SISTEMAS OPERATIVOS', 'os'],
      ['CONTROLES INTERACTIVOS', 'controls'], ['VIDEOS', 'videos'], ['IDEAL PARA', 'idealFor'], ['CUALIDADES', 'qualities']
    ];
    const columns = modules.length;
    let html = `<div class="compare-grid" style="--compare-columns:${columns}"><div class="compare-cell compare-label">PLUGIN</div>${modules.map(pluginHeader).join('')}`;
    rows.forEach(([label, key]) => {
      html += `<div class="compare-cell compare-label">${label}</div>`;
      modules.forEach(module => {
        let content = '';
        if (key === 'rating') content = ratingMarkup(module, maxRating, maxCount);
        else if (key === 'communityRating') content = communityRatingMarkup(module, maxCommunityRating, maxCommunityCount);
        else if (key === 'idealFor') content = listMarkup(module.idealFor);
        else if (key === 'qualities') content = listMarkup(module.qualities);
        else content = `<span class="compare-value">${escapeHTML(value(module, key))}</span>`;
        html += `<div class="compare-cell">${content}</div>`;
      });
    });
    html += '</div>';
    shell.innerHTML = html;
    shell.querySelectorAll('[data-remove-compare]').forEach(button => button.addEventListener('click', () => {
      Compare.remove(button.dataset.removeCompare);
      modules = modules.filter(module => module.id !== button.dataset.removeCompare);
      syncURL();
      render();
    }));
    Compare.write(modules.map(module => module.id));
    syncURL();
  }

  async function copyComparison() {
    const url = location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Comparación copiada.');
    } catch (error) {
      const input = document.createElement('textarea');
      input.value = url;
      document.body.append(input);
      input.select();
      document.execCommand('copy');
      input.remove();
      showToast('Comparación copiada.');
    }
  }

  async function init() {
    allModules = await Catalog.getModules();
    const requested = parsedIds();
    const ids = requested.length ? requested : Compare.read();
    modules = Compare.modulesFor(allModules, ids);
    if (requested.length) Compare.write(modules.map(module => module.id));
    render();
    const Ratings = window.PluginMatchCommunityRatings;
    if (Ratings?.fetchSummaries && modules.length) {
      communityRatings = await Ratings.fetchSummaries(modules.map(module => module.id));
      render();
    }
    $('#copyComparison').addEventListener('click', copyComparison);
    $('#clearComparison').addEventListener('click', () => {
      Compare.clear();
      modules = [];
      render();
    });
    window.addEventListener('storage', event => {
      if (event.key !== Compare.storageKey) return;
      modules = Compare.modulesFor(allModules);
      render();
    });
  }

  init().catch(error => {
    console.error(error);
    $('#compareShell').innerHTML = '<div class="compare-empty"><div><h2>NO SE PUDO CARGAR LA COMPARACIÓN</h2><p>Vuelve al catálogo e inténtalo nuevamente.</p><a href="plugins.html">IR AL CATÁLOGO →</a></div></div>';
  });
})();
