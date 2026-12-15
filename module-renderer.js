
(() => {
  const Catalog = window.PluginMatchPublicCatalog;
  const Auth = window.PluginMatchAuth;
  const Activity = window.PluginMatchLocalActivity;
  const Compare = window.PluginMatchCompare;
  const Icons = window.PluginMatchIcons;
  const $ = s => document.querySelector(s);
  const root = $('#moduleRoot');
  const error = $('#moduleError');
  const stage = $('#generatedStage');
  const image = $('#generatedImage');
  const lines = $('#generatedLines');
  const controlsRoot = $('#generatedControls');
  const pendingBadge = $('#moduleImagePending');
  const mobileStrip = $('#mobileControlStrip');
  let module = null;
  let allModules = [];

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 1800);
  }

  function renderSaveState() {
    const button = $('#moduleSaveButton');
    const label = $('#moduleSaveLabel');
    if (!button || !label || !module) return;
    const saved = Boolean(Activity?.isSaved(module.id));
    button.classList.toggle('is-saved', saved);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', saved ? `Quitar ${module.name} de guardados` : `Guardar ${module.name}`);
    label.textContent = saved ? 'GUARDADO' : 'GUARDAR';
    const path = button.querySelector('path');
    if (path) {
      if (saved) path.setAttribute('fill', 'currentColor');
      else path.removeAttribute('fill');
    }
  }

  function bindSaveButton() {
    const button = $('#moduleSaveButton');
    if (!button || button.dataset.bound === 'true') return;
    button.dataset.bound = 'true';
    button.addEventListener('click', () => {
      if (!module || !Activity) return;
      const result = Activity.toggleSaved(module.id);
      renderSaveState();
      showToast(result.saved ? 'Plugin guardado en tu biblioteca.' : 'Plugin quitado de guardados.');
    });
  }

  function renderCompareState() {
    const button = $('#moduleCompareButton');
    const label = $('#moduleCompareLabel');
    if (!button || !label || !module || !Compare) return;
    const selected = Compare.has(module.id);
    button.classList.toggle('is-selected', selected);
    button.setAttribute('aria-pressed', String(selected));
    label.textContent = selected ? 'EN COMPARACIÓN' : 'COMPARAR';
  }

  function renderCompareTray() {
    if (!Compare || !allModules.length) return;
    const tray = $('#compareTray');
    const root = $('#compareTrayItems');
    const count = $('#compareTrayCount');
    const open = $('#openComparison');
    if (!tray || !root || !count || !open) return;
    const selected = Compare.modulesFor(allModules);
    tray.hidden = selected.length === 0;
    document.body.classList.toggle('has-compare-tray', selected.length > 0);
    count.textContent = `${selected.length} / ${Compare.maxItems}`;
    root.innerHTML = selected.map(item => {
      const hasReal = Boolean(item.image?.src);
      const imageSrc = hasReal ? item.image.src : Catalog.fallbackImage(item);
      return `<div class="compare-tray-item">
        <div class="compare-tray-thumb${hasReal ? '' : ' uses-fallback'}"><img src="${escapeHTML(imageSrc)}" alt=""${hasReal ? ` style="${thumbnailStyle(item)}"` : ''}></div>
        <div class="compare-tray-copy"><strong>${escapeHTML(item.name)}</strong><span>${escapeHTML(item.developer || '')}</span></div>
        <button type="button" data-remove-compare="${escapeHTML(item.id)}" aria-label="Quitar ${escapeHTML(item.name)}">×</button>
      </div>`;
    }).join('');
    root.querySelectorAll('[data-remove-compare]').forEach(button => button.addEventListener('click', () => {
      Compare.remove(button.dataset.removeCompare);
      renderCompareState();
      renderCompareTray();
    }));
    const ready = selected.length >= 2;
    open.setAttribute('aria-disabled', String(!ready));
    open.href = ready ? Compare.compareHref(selected.map(item => item.id)) : 'plugins.html';
    open.textContent = ready ? `COMPARAR ${selected.length} PLUGINS →` : 'AGREGAR OTRO PLUGIN →';
  }

  function bindCompareButton() {
    const button = $('#moduleCompareButton');
    if (!button || button.dataset.bound === 'true' || !Compare) return;
    button.dataset.bound = 'true';
    button.addEventListener('click', () => {
      const result = Compare.toggle(module.id);
      if (result.full) {
        showToast('Puedes comparar un máximo de 3 plugins.');
        return;
      }
      renderCompareState();
      renderCompareTray();
      showToast(result.removed ? 'Plugin quitado de la comparación.' : 'Plugin añadido a la comparación.');
    });
    $('#clearCompareTray')?.addEventListener('click', () => {
      Compare.clear();
      renderCompareState();
      renderCompareTray();
    });
  }

  function shareURL() {
    const url = new URL(window.location.href);
    url.hash = '';
    return url.href;
  }

  function shareTitle() {
    return [module?.name, module?.developer].filter(Boolean).join(' — ') || 'PLUGIN MATCH';
  }

  function shareText() {
    return `Mira ${shareTitle()} en PLUGIN MATCH`;
  }

  async function copyShareLink() {
    const url = shareURL();
    let copied = false;
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch (error) {
      const input = $('#moduleShareUrl');
      if (input) {
        input.focus();
        input.select();
        copied = document.execCommand?.('copy') || false;
        input.setSelectionRange?.(0, 0);
      }
    }

    const status = $('#moduleCopyLinkStatus');
    if (copied) {
      if (status) status.textContent = 'LINK COPIADO ✓';
      showToast('Link del módulo copiado.');
      clearTimeout(copyShareLink.timer);
      copyShareLink.timer = setTimeout(() => {
        if (status) status.textContent = 'Enlace directo al módulo';
      }, 1800);
    } else {
      showToast('No pudimos copiar el link automáticamente.');
    }
  }

  function openShareTarget(url) {
    window.open(url, '_blank', 'noopener,noreferrer,width=720,height=680');
  }

  function prepareSharePanel() {
    if (!module) return;
    const url = shareURL();
    $('#moduleShareDeveloper').textContent = module.developer || 'PLUGIN MATCH';
    $('#moduleShareTitle').textContent = module.name || 'Plugin';
    $('#moduleShareMeta').textContent = [module.category, module.subtype].filter(Boolean).join(' · ');
    $('#moduleShareUrl').value = url;

    const nativeButton = $('#moduleNativeShare');
    if (nativeButton) nativeButton.hidden = typeof navigator.share !== 'function';

    const qr = $('#moduleShareQrImage');
    const fallback = $('#moduleShareQrFallback');
    if (qr) {
      if (fallback) fallback.hidden = true;
      qr.hidden = false;
      qr.src = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&data=${encodeURIComponent(url)}`;
      qr.onerror = () => {
        qr.hidden = true;
        if (fallback) fallback.hidden = false;
      };
    }
  }

  function openSharePanel() {
    const modal = $('#moduleShareModal');
    if (!modal || !module) return;
    prepareSharePanel();
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('module-share-open');
    requestAnimationFrame(() => $('.module-share-close')?.focus());
  }

  function closeSharePanel() {
    const modal = $('#moduleShareModal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('module-share-open');
    $('#moduleShareButton')?.focus();
  }

  function bindShareControls() {
    const shareButton = $('#moduleShareButton');
    if (!shareButton || shareButton.dataset.bound === 'true') return;
    shareButton.dataset.bound = 'true';
    shareButton.addEventListener('click', openSharePanel);

    document.querySelectorAll('[data-share-close]').forEach(button => button.addEventListener('click', closeSharePanel));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !$('#moduleShareModal')?.hidden) closeSharePanel();
    });

    $('#moduleCopyLink')?.addEventListener('click', copyShareLink);
    $('#moduleShareUrl')?.addEventListener('click', event => event.currentTarget.select());

    $('#moduleNativeShare')?.addEventListener('click', async () => {
      if (typeof navigator.share !== 'function') return;
      try {
        await navigator.share({ title: shareTitle(), text: shareText(), url: shareURL() });
        closeSharePanel();
      } catch (error) {
        if (error?.name !== 'AbortError') showToast('No pudimos abrir el menú de compartir.');
      }
    });

    $('#moduleShareWhatsapp')?.addEventListener('click', () => {
      openShareTarget(`https://wa.me/?text=${encodeURIComponent(`${shareText()}\n${shareURL()}`)}`);
    });
    $('#moduleShareX')?.addEventListener('click', () => {
      openShareTarget(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText())}&url=${encodeURIComponent(shareURL())}`);
    });
    $('#moduleShareFacebook')?.addEventListener('click', () => {
      openShareTarget(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareURL())}`);
    });
  }

  function youtubeIdFromURL(value) {
    const text = String(value || '').trim();
    const direct = text.match(/^[A-Za-z0-9_-]{11}$/);
    if (direct) return direct[0];
    const match = text.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/i);
    return match ? match[1] : '';
  }

  function renderModuleVideos() {
    const section = $('#moduleVideoSection');
    const grid = $('#moduleVideoGrid');
    if (!section || !grid) return;
    const videos = Array.isArray(module?.videos) ? module.videos.filter(video => youtubeIdFromURL(video.id || video.url)) : [];
    section.hidden = videos.length === 0;
    if (!videos.length) {
      grid.innerHTML = '';
      return;
    }
    grid.innerHTML = videos.map((video, index) => {
      const id = youtubeIdFromURL(video.id || video.url);
      const url = video.url || `https://www.youtube.com/watch?v=${id}`;
      const title = video.title || `Video relacionado ${index + 1}`;
      const meta = [video.type, video.channel].filter(Boolean).join(' · ') || 'VIDEO';
      return `
        <article class="video-card">
          <div class="video-frame-shell">
            <iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0"
              title="${escapeHTML(title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
          </div>
          <div class="video-card-copy">
            <span>${escapeHTML(meta)}</span>
            <h3>${escapeHTML(title)}</h3>
            <a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">VER EN YOUTUBE ↗</a>
          </div>
        </article>`;
    }).join('');
  }

  function escapeHTML(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
  }


  function moduleHref(item) {
    return `module.html?id=${encodeURIComponent(item.id)}`;
  }

  function thumbnailSettings(item) {
    const saved = item?.image?.thumbnail || {};
    const zoom = Math.max(0.5, Math.min(2.5, Number(saved.zoom) || 1));
    const offsetX = Math.max(-50, Math.min(50, Number(saved.offsetX) || 0));
    const offsetY = Math.max(-50, Math.min(50, Number(saved.offsetY) || 0));
    const fit = saved.fit === 'cover' ? 'cover' : 'contain';
    return { zoom, offsetX, offsetY, fit };
  }

  function thumbnailStyle(item) {
    const thumb = thumbnailSettings(item);
    return `--thumbnail-zoom:${thumb.zoom};object-fit:${thumb.fit};object-position:${50 + thumb.offsetX}% ${50 + thumb.offsetY}%`;
  }

  function renderSequenceNavigation() {
    const nav = $('#moduleSequenceNav');
    if (!nav || !allModules.length) return;
    const currentIndex = allModules.findIndex(item => item.id === module.id);
    if (currentIndex < 0) {
      nav.hidden = true;
      return;
    }

    const prev = currentIndex > 0 ? allModules[currentIndex - 1] : null;
    const next = currentIndex < allModules.length - 1 ? allModules[currentIndex + 1] : null;
    const prevLink = $('#modulePrev');
    const nextLink = $('#moduleNext');

    if (prev) {
      prevLink.href = moduleHref(prev);
      $('#modulePrevName').textContent = prev.name || 'Módulo anterior';
      $('#modulePrevDeveloper').textContent = prev.developer || '';
      prevLink.hidden = false;
    } else {
      prevLink.hidden = true;
    }

    if (next) {
      nextLink.href = moduleHref(next);
      $('#moduleNextName').textContent = next.name || 'Módulo siguiente';
      $('#moduleNextDeveloper').textContent = next.developer || '';
      nextLink.hidden = false;
    } else {
      nextLink.hidden = true;
    }

    $('#moduleSequencePosition').textContent = `${currentIndex + 1} / ${allModules.length}`;
    nav.classList.toggle('has-only-one-side', !prev || !next);
    nav.hidden = !prev && !next;
  }

  function relationDetails(candidate) {
    const normalize = Catalog.normalize;
    const sameSubgroup = Boolean(module.subtype && candidate.subtype && normalize(module.subtype) === normalize(candidate.subtype));
    const sameType = Boolean(module.category && candidate.category && normalize(module.category) === normalize(candidate.category));
    const sameFamily = Catalog.familyKey(module) === Catalog.familyKey(candidate);
    const sameDeveloper = Boolean(module.developer && candidate.developer && normalize(module.developer) === normalize(candidate.developer));

    let score = 0;
    if (sameSubgroup) score += 120;
    if (sameType) score += 80;
    if (sameFamily) score += 40;
    if (sameDeveloper) score += 25;

    let reason = 'PARA SEGUIR EXPLORANDO';
    if (sameSubgroup) reason = 'MISMO SUBGRUPO';
    else if (sameType) reason = 'MISMO TIPO';
    else if (sameFamily) reason = 'MISMA FAMILIA';
    else if (sameDeveloper) reason = 'MISMO DESARROLLADOR';

    return { score, reason };
  }

  function relatedModules(limit = 4) {
    const currentIndex = allModules.findIndex(item => item.id === module.id);
    const ranked = allModules
      .filter(item => item.id !== module.id)
      .map((item, index) => ({ item, index, ...relationDetails(item) }))
      .sort((a, b) => b.score - a.score || String(a.item.name).localeCompare(String(b.item.name), 'es'));

    const related = ranked.filter(entry => entry.score > 0).slice(0, limit);
    if (related.length >= limit) return related;

    const used = new Set(related.map(entry => entry.item.id));
    const fallback = ranked
      .filter(entry => !used.has(entry.item.id))
      .sort((a, b) => {
        const da = currentIndex < 0 ? a.index : Math.abs(a.index - currentIndex);
        const db = currentIndex < 0 ? b.index : Math.abs(b.index - currentIndex);
        return da - db || String(a.item.name).localeCompare(String(b.item.name), 'es');
      });
    return [...related, ...fallback].slice(0, limit);
  }

  function renderRelatedPlugins() {
    const section = $('#relatedPluginsSection');
    const grid = $('#relatedPluginsGrid');
    if (!section || !grid) return;

    const related = relatedModules(4);
    section.hidden = related.length === 0;
    if (!related.length) {
      grid.innerHTML = '';
      return;
    }

    grid.innerHTML = related.map(({ item, reason }) => {
      const hasRealImage = Boolean(item.image?.src);
      const imageSrc = hasRealImage ? item.image.src : Catalog.fallbackImage(item);
      const meta = [item.category, item.subtype].filter(Boolean).join(' · ') || Catalog.familyFor(item).label;
      return `
        <a class="related-plugin-card" href="${moduleHref(item)}" aria-label="Abrir ${escapeHTML(item.name)}">
          <div class="related-plugin-visual${hasRealImage ? '' : ' uses-fallback'}">
            <img src="${escapeHTML(imageSrc)}" alt="${escapeHTML(hasRealImage ? `Interfaz de ${item.name}` : Catalog.familyFor(item).label)}" loading="lazy"${hasRealImage ? ` style="${thumbnailStyle(item)}"` : ''} />
            <span class="related-plugin-reason">${escapeHTML(reason)}</span>
          </div>
          <div class="related-plugin-copy">
            <span>${escapeHTML(item.developer || 'DESARROLLADOR')}</span>
            <h3>${escapeHTML(item.name || 'Plugin')}</h3>
            <p>${escapeHTML(meta)}</p>
            <strong>VER MÓDULO →</strong>
          </div>
        </a>`;
    }).join('');
  }

  function articleDate(value) {
    try {
      return new Intl.DateTimeFormat('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value));
    } catch (error) {
      return '';
    }
  }

  async function renderRelatedArticles() {
    const section = $('#relatedArticlesSection');
    const grid = $('#relatedArticlesGrid');
    if (!section || !grid || !module?.id || !Auth?.client) return;

    try {
      const { data, error: rpcError } = await Auth.client.rpc('get_published_articles_for_plugin', {
        target_plugin_id: String(module.id)
      });
      if (rpcError) throw rpcError;
      const rows = (Array.isArray(data) ? data : []).slice(0, 6);
      section.hidden = rows.length === 0;
      if (!rows.length) {
        grid.innerHTML = '';
        return;
      }

      grid.innerHTML = rows.map(row => {
        const content = row.content || {};
        const relationLabel = row.relationship_type === 'inline' ? 'MENCIONADO EN EL ARTÍCULO' : 'PLUGIN RELACIONADO';
        const hero = String(content.heroImage || '').trim();
        return `<a class="related-article-card" href="article.html?slug=${encodeURIComponent(row.slug)}">
          <div class="related-article-visual${hero ? '' : ' has-no-image'}">${hero ? `<img src="${escapeHTML(hero)}" alt="" loading="lazy">` : '<span>PLUGIN MATCH<br>EDITORIAL</span>'}</div>
          <div class="related-article-copy">
            <div class="related-article-meta"><span>${escapeHTML(String(content.category || 'EDITORIAL').toUpperCase())}</span><span>${escapeHTML(articleDate(row.published_at))}</span></div>
            <h3>${escapeHTML(content.title || 'Artículo')}</h3>
            <p>${escapeHTML(content.excerpt || content.subtitle || '')}</p>
            <div class="related-article-footer"><span>${escapeHTML(relationLabel)}</span><strong>LEER ARTÍCULO →</strong></div>
          </div>
        </a>`;
      }).join('');
    } catch (error) {
      console.warn('PLUGIN MATCH related articles:', error);
      section.hidden = true;
      grid.innerHTML = '';
    }
  }


  async function renderRelatedStacks() {
    const section = $('#relatedStacksSection');
    const grid = $('#relatedStacksGrid');
    if (!section || !grid || !module?.id || !Auth?.client) return;
    try {
      const { data, error: rpcError } = await Auth.client.rpc('get_published_stacks_for_plugin', {
        target_plugin_id: String(module.id)
      });
      if (rpcError) throw rpcError;
      const rows = (Array.isArray(data) ? data : []).slice(0, 6);
      section.hidden = rows.length === 0;
      if (!rows.length) { grid.innerHTML = ''; return; }
      grid.innerHTML = rows.map(row => {
        const official = row.is_editorial === true;
        const position = Number(row.plugin_position || 0) + 1;
        return `<a class="module-stack-card" href="stack.html?slug=${encodeURIComponent(row.slug)}">
          <div class="module-stack-card-top"><strong>${official ? 'PLUGIN MATCH OFFICIAL' : 'COMMUNITY STACK'}</strong><span>${escapeHTML(row.category || 'MIXING')}</span></div>
          <h3>${escapeHTML(row.title || 'Stack')}</h3>
          <p>${escapeHTML(row.plugin_note || row.description || 'Este plugin forma parte de la cadena de señal.')}</p>
          <div class="module-stack-card-footer"><span>${escapeHTML(row.owner_name || 'PLUGIN MATCH MEMBER')} · ${Number(row.item_count || 0)} PLUGINS</span><span class="module-stack-position">${String(position).padStart(2,'0')}</span><strong>VER STACK →</strong></div>
        </a>`;
      }).join('');
    } catch (error) {
      console.warn('PLUGIN MATCH related stacks:', error);
      section.hidden = true;
      grid.innerHTML = '';
    }
  }

  function imageBounds() {
    const stageRect = stage.getBoundingClientRect();
    const rect = image.getBoundingClientRect();
    return {
      left: rect.left - stageRect.left,
      top: rect.top - stageRect.top,
      width: rect.width,
      height: rect.height
    };
  }

  function pointToStage(control) {
    const b = imageBounds();
    return {
      x: b.left + b.width * control.x / 100,
      y: b.top + b.height * control.y / 100
    };
  }

  function calloutToStage(control) {
    const rect = stage.getBoundingClientRect();
    return {
      x: rect.width * control.labelX / 100,
      y: rect.height * control.labelY / 100
    };
  }

  function selectControl(id) {
    const control = module.controls.find(item => item.id === id);
    if (!control) return;

    document.querySelectorAll('.generated-hotspot,.generated-callout,.mobile-control-chip').forEach(el => {
      el.classList.toggle('active', el.dataset.controlId === id);
    });

    $('#controlReader').classList.add('has-selection');
    $('#controlReaderTitle').textContent = control.title || 'Control';
    $('#controlReaderBody').textContent = control.description || 'Aún no se ha añadido una descripción.';

    const activeChip = mobileStrip
      ? [...mobileStrip.querySelectorAll('[data-control-id]')].find(el => el.dataset.controlId === id)
      : null;
    activeChip?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  function renderMobileControlStrip() {
    if (!mobileStrip) return;
    if (!module.controls.length) {
      mobileStrip.innerHTML = '';
      mobileStrip.hidden = true;
      return;
    }
    mobileStrip.hidden = false;
    mobileStrip.innerHTML = module.controls.map(control => `
      <button type="button" class="mobile-control-chip" data-control-id="${escapeHTML(control.id)}">
        ${escapeHTML(control.title || 'CONTROL')}
      </button>
    `).join('');

    mobileStrip.querySelectorAll('.mobile-control-chip').forEach(button => {
      button.addEventListener('click', () => selectControl(button.dataset.controlId));
    });
  }

  function renderAnnotations() {
    if (!module || !image.complete || !image.naturalWidth) return;
    const rect = stage.getBoundingClientRect();
    lines.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
    lines.innerHTML = module.controls.map(control => {
      const p = pointToStage(control);
      const c = calloutToStage(control);
      return `<line x1="${p.x}" y1="${p.y}" x2="${c.x}" y2="${c.y}" />`;
    }).join('');

    controlsRoot.innerHTML = '';
    module.controls.forEach(control => {
      const p = pointToStage(control);
      const c = calloutToStage(control);

      const hotspot = document.createElement('button');
      hotspot.type = 'button';
      hotspot.className = 'generated-hotspot';
      hotspot.dataset.controlId = control.id;
      hotspot.style.left = `${p.x}px`;
      hotspot.style.top = `${p.y}px`;
      hotspot.setAttribute('aria-label', `Abrir ${control.title}`);
      hotspot.addEventListener('click', () => selectControl(control.id));

      const callout = document.createElement('button');
      callout.type = 'button';
      callout.className = 'generated-callout';
      callout.dataset.controlId = control.id;
      callout.style.left = `${c.x}px`;
      callout.style.top = `${c.y}px`;
      callout.textContent = control.title || 'Control';
      callout.addEventListener('click', () => selectControl(control.id));

      controlsRoot.append(hotspot, callout);
    });
  }

  function renderCards(target, items, group) {
    target.innerHTML = items.length ? items.map(item => {
      const displayIcon = Icons
        ? Icons.render(item.icon || '', { group, title: item.title, description: item.description })
        : escapeHTML(item.icon || (group === 'quality' ? '✦' : '◎'));
      return `
      <article class="info-card feature-card" data-card-group="${group}">
        <span class="icon-box">${displayIcon}</span>
        <h3>${escapeHTML(item.title)}</h3>
        <p>${escapeHTML(item.description || '')}</p>
      </article>`;
    }).join('') : '<p class="generated-empty-card">Aún no se han añadido tarjetas.</p>';
  }

  function render() {
    const family = Catalog.familyFor(module);
    document.title = `${module.name || 'Plugin'} · PLUGIN MATCH`;
    $('#moduleTitle').textContent = [module.name, module.developer].filter(Boolean).join(' - ');
    $('#moduleMeta').textContent = [module.category, module.subtype, module.formats, module.operatingSystems].filter(Boolean).join(' · ');
    bindSaveButton();
    renderSaveState();
    bindCompareButton();
    renderCompareState();
    renderCompareTray();
    bindShareControls();

    const download = $('#moduleDownload');
    if (module.downloadUrl) {
      download.href = module.downloadUrl;
      download.removeAttribute('aria-disabled');
      download.textContent = 'DESCARGAR';
      download.onclick = null;
    } else {
      download.href = '#';
      download.setAttribute('aria-disabled', 'true');
      download.textContent = 'ENLACE PENDIENTE';
      download.onclick = event => event.preventDefault();
    }

    $('#moduleDescription').textContent = module.description || 'Aún no se ha añadido una descripción.';

    const rating = Math.max(0, Math.min(5, Number(module.rating) || 0));
    $('#moduleRating').innerHTML = rating > 0
      ? `<strong>${rating.toFixed(1)}</strong><span aria-hidden="true">${'★'.repeat(Math.round(rating))}${'☆'.repeat(5 - Math.round(rating))}</span>`
      : '<strong>—</strong><span>Sin valoración editorial</span>';

    renderCards($('#idealForCards'), module.idealFor || [], 'ideal');
    renderCards($('#qualityCards'), module.qualities || [], 'quality');

    const hasRealImage = Boolean(module.image?.src);
    image.src = hasRealImage ? module.image.src : Catalog.fallbackImage(module);
    image.alt = hasRealImage ? `Interfaz de ${module.name}` : `Imagen de categoría ${family.label}`;
    pendingBadge.hidden = hasRealImage;
    stage.classList.toggle('uses-fallback-image', !hasRealImage);

    if (hasRealImage) {
      image.style.transform = `translate(calc(-50% + ${module.image?.offsetX || 0}px), calc(-50% + ${module.image?.offsetY || 0}px)) scale(${module.image?.zoom || 1})`;
    } else {
      image.style.transform = 'translate(-50%, -50%) scale(1)';
    }

    module.controls = hasRealImage && Array.isArray(module.controls) ? module.controls : [];
    renderMobileControlStrip();

    if (!module.controls.length) {
      $('#controlReader').classList.remove('has-selection');
      $('#controlReaderTitle').textContent = hasRealImage ? 'Sin controles etiquetados' : 'Imagen pendiente';
      $('#controlReaderBody').textContent = hasRealImage
        ? 'Este módulo todavía no tiene hotspots configurados en Studio.'
        : 'La información del módulo ya proviene del Excel. Sube su imagen en Studio para activar el diagrama interactivo.';
    }

    image.addEventListener('load', () => {
      renderAnnotations();
      if (module.controls.length && window.matchMedia('(max-width: 900px)').matches) {
        selectControl(module.controls[0].id);
      }
    }, { once: true });

    renderSequenceNavigation();
    renderRelatedPlugins();
    renderRelatedArticles();
    renderRelatedStacks();
    renderModuleVideos();
    root.hidden = false;
    requestAnimationFrame(() => {
      renderAnnotations();
      if (module.controls.length && window.matchMedia('(max-width: 900px)').matches) {
        selectControl(module.controls[0].id);
      }
    });
  }

  async function init() {
    await window.PluginMatchCloudLibrary?.waitUntilReady?.();
    const id = new URLSearchParams(location.search).get('id') || 'fet76-arturia';
    allModules = await Catalog.getModules();
    module = allModules.find(item => item.id === id)
      || allModules.find(item => Catalog.normalize(item.id) === Catalog.normalize(id))
      || null;

    if (!module) {
      error.hidden = false;
      return;
    }

    module.controls = Array.isArray(module.controls) ? module.controls : [];
    module.idealFor = Array.isArray(module.idealFor) ? module.idealFor : [];
    module.qualities = Array.isArray(module.qualities) ? module.qualities : [];
    module.videos = Array.isArray(module.videos) ? module.videos : [];
    Activity?.recordViewed(module.id);
    render();

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => requestAnimationFrame(renderAnnotations), 80);
    });
    window.addEventListener('pageshow', renderSaveState);
    window.addEventListener('storage', event => {
      if (Activity && event.key === Activity.savedStorageKey) renderSaveState();
      if (Compare && event.key === Compare.storageKey) {
        renderCompareState();
        renderCompareTray();
      }
    });
    window.addEventListener('pluginmatch:compare-change', () => {
      renderCompareState();
      renderCompareTray();
    });
    window.addEventListener('pluginmatch:activity-change', () => {
      renderSaveState();
    });
  }

  init().catch(err => {
    console.error(err);
    error.hidden = false;
  });
})();
