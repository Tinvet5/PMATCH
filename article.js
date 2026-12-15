(() => {
  const Auth = window.PluginMatchAuth;
  const Catalog = window.PluginMatchPublicCatalog;
  const Compare = window.PluginMatchCompare;
  const CommunityRatings = window.PluginMatchCommunityRatings;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const slug = new URLSearchParams(location.search).get('slug') || '';

  let modules = [];
  let moduleMap = new Map();
  let communityRatings = new Map();
  let currentArticle = null;
  let previewPluginId = '';

  const escapeHTML = value => {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
  };

  async function waitForAuth() {
    if (Auth?.ready) return;
    await new Promise(resolve => {
      const done = () => {
        window.removeEventListener('pluginmatch:auth-state', done);
        resolve();
      };
      window.addEventListener('pluginmatch:auth-state', done, { once: true });
      setTimeout(resolve, 1400);
    });
  }

  function formatDate(value) {
    try {
      return new Intl.DateTimeFormat('es-CL', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(value));
    } catch {
      return '';
    }
  }

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2000);
  }

  function videoEmbed(url) {
    const raw = String(url || '').trim();
    if (!raw) return null;
    try {
      const parsed = new URL(raw);
      let id = '';
      if (parsed.hostname.includes('youtu.be')) id = parsed.pathname.split('/').filter(Boolean)[0] || '';
      else if (parsed.hostname.includes('youtube.com')) {
        if (parsed.pathname.startsWith('/shorts/')) id = parsed.pathname.split('/')[2] || '';
        else id = parsed.searchParams.get('v') || '';
      }
      if (id) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`;
      if (parsed.hostname.includes('vimeo.com')) {
        const vimeoId = parsed.pathname.split('/').filter(Boolean).find(value => /^\d+$/.test(value));
        if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}`;
      }
    } catch {}
    return null;
  }

  function thumbnailSettings(module) {
    const saved = module?.image?.thumbnail || {};
    const zoom = Math.max(0.4, Math.min(3, Number(saved.zoom) || 1));
    const offsetX = Math.max(-50, Math.min(50, Number(saved.offsetX) || 0));
    const offsetY = Math.max(-50, Math.min(50, Number(saved.offsetY) || 0));
    const fit = saved.fit === 'cover' ? 'cover' : 'contain';
    return { zoom, offsetX, offsetY, fit };
  }

  function thumbnailStyle(module) {
    const thumb = thumbnailSettings(module);
    return `--article-plugin-zoom:${thumb.zoom};object-fit:${thumb.fit};object-position:${50 + thumb.offsetX}% ${50 + thumb.offsetY}%`;
  }

  function moduleFor(id) {
    const raw = String(id || '').trim();
    if (!raw) return null;
    return moduleMap.get(raw)
      || modules.find(module => Catalog?.normalize?.(module.id) === Catalog?.normalize?.(raw))
      || null;
  }

  function pluginImage(module) {
    return module?.image?.src || Catalog?.fallbackImage?.(module) || '';
  }

  function pluginMeta(module) {
    return [module?.category, module?.subtype].filter(Boolean).join(' · ')
      || Catalog?.familyFor?.(module)?.label
      || 'PLUGIN';
  }

  function ratingMarkup(module) {
    const editorial = Math.max(0, Math.min(5, Number(module?.rating) || 0));
    const community = communityRatings.get(String(module?.id));
    return `<div class="article-plugin-ratings">
      ${editorial > 0 ? `<span title="Valoración editorial PLUGIN MATCH">PM ★ ${editorial.toFixed(1)}</span>` : ''}
      ${community?.count ? `<span title="Valoración de la comunidad">COM ★ ${community.average.toFixed(1)}</span>` : ''}
    </div>`;
  }

  function pluginCard(module, { inline = false } = {}) {
    if (!module) return '';
    const hasRealImage = Boolean(module.image?.src);
    const imageSrc = pluginImage(module);
    const comparing = Boolean(Compare?.has?.(module.id));
    return `<article class="article-plugin-card${inline ? ' is-inline' : ''}" data-article-plugin-card="${escapeHTML(module.id)}">
      <div class="article-plugin-visual${hasRealImage ? '' : ' uses-fallback'}">
        <img src="${escapeHTML(imageSrc)}" alt="${escapeHTML(hasRealImage ? `Interfaz de ${module.name}` : Catalog?.familyFor?.(module)?.label || 'Plugin')}" loading="lazy"${hasRealImage ? ` style="${thumbnailStyle(module)}"` : ''}>
      </div>
      <div class="article-plugin-copy">
        <div class="article-plugin-eyebrow">${escapeHTML(module.developer || 'DESARROLLADOR')}</div>
        <h3>${escapeHTML(module.name || 'Plugin')}</h3>
        <p>${escapeHTML(pluginMeta(module))}</p>
        ${ratingMarkup(module)}
        <div class="article-plugin-actions">
          <button type="button" data-article-preview="${escapeHTML(module.id)}">VISTA RÁPIDA</button>
          <button type="button" data-article-compare="${escapeHTML(module.id)}" class="${comparing ? 'is-selected' : ''}" aria-pressed="${comparing}">${comparing ? 'EN COMPARACIÓN ✓' : 'COMPARAR +'}</button>
          <a href="module.html?id=${encodeURIComponent(module.id)}">VER MÓDULO →</a>
        </div>
      </div>
    </article>`;
  }

  function renderBlock(block) {
    const type = block?.type || 'paragraph';
    if (type === 'heading') return `<h2 class="article-block article-block-heading">${escapeHTML(block.text || '')}</h2>`;
    if (type === 'quote') return `<blockquote class="article-block article-block-quote">${escapeHTML(block.text || '')}</blockquote>`;
    if (type === 'image') {
      const src = String(block.src || '').trim();
      if (!src) return '';
      return `<figure class="article-block article-block-image"><img src="${escapeHTML(src)}" alt="${escapeHTML(block.alt || block.caption || 'Imagen del artículo')}" loading="lazy">${block.caption ? `<figcaption class="article-media-caption">${escapeHTML(block.caption)}</figcaption>` : ''}</figure>`;
    }
    if (type === 'video') {
      const raw = String(block.url || '').trim();
      if (!raw) return '';
      const embed = videoEmbed(raw);
      return `<figure class="article-block article-block-video">${embed ? `<div class="article-video-wrap"><iframe src="${escapeHTML(embed)}" title="Video del artículo" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe></div>` : `<a class="article-video-link" href="${escapeHTML(raw)}" target="_blank" rel="noopener noreferrer"><span>VER VIDEO</span><strong>↗</strong></a>`}${block.caption ? `<figcaption class="article-media-caption">${escapeHTML(block.caption)}</figcaption>` : ''}</figure>`;
    }
    if (type === 'plugin') {
      const module = moduleFor(block.pluginId);
      if (!module) return `<div class="article-block article-plugin-unavailable"><span>PLUGIN</span><strong>Contenido no disponible actualmente</strong></div>`;
      return `<div class="article-block article-block-plugin"><div class="article-inline-plugin-kicker">PLUGIN MENCIONADO</div>${pluginCard(module, { inline: true })}</div>`;
    }
    const text = String(block.text || '').trim();
    return text ? `<p class="article-block article-block-paragraph">${escapeHTML(text).replace(/\n/g, '<br>')}</p>` : '';
  }

  function renderRelatedPlugins(content) {
    const section = $('#articleRelatedPlugins');
    const grid = $('#articleRelatedPluginsGrid');
    const compareAll = $('#articleComparePlugins');
    if (!section || !grid) return;
    const ids = [...new Set((Array.isArray(content.relatedPlugins) ? content.relatedPlugins : []).map(String))];
    const related = ids.map(moduleFor).filter(Boolean);
    section.hidden = related.length === 0;
    if (!related.length) {
      grid.innerHTML = '';
      return;
    }
    grid.innerHTML = related.map(module => pluginCard(module)).join('');
    if (compareAll) {
      const compareIds = related.slice(0, Compare?.maxItems || 3).map(module => module.id);
      compareAll.hidden = compareIds.length < 2;
      compareAll.href = Compare?.compareHref?.(compareIds) || `compare.html?ids=${encodeURIComponent(compareIds.join(','))}`;
      compareAll.textContent = `COMPARAR ${compareIds.length} PLUGINS →`;
    }
  }

  async function renderRelatedStacks(articleId) {
    const section = $('#articleRelatedStacks');
    const grid = $('#articleRelatedStacksGrid');
    if (!section || !grid || !articleId || !Auth?.client) return;
    try {
      const { data, error } = await Auth.client.rpc('get_published_stacks_for_article', { target_article_id: articleId });
      if (error) throw error;
      const rows = Array.isArray(data) ? data : [];
      section.hidden = rows.length === 0;
      if (!rows.length) { grid.innerHTML = ''; return; }
      grid.innerHTML = rows.map(row => `<a class="article-stack-card" href="stack.html?slug=${encodeURIComponent(row.slug)}">
        <div class="article-stack-card-meta"><strong>${row.is_editorial ? 'PLUGIN MATCH OFFICIAL' : 'COMMUNITY STACK'}</strong><span>${escapeHTML(row.category || 'MIXING')}</span></div>
        <h3>${escapeHTML(row.title || 'Stack')}</h3>
        <p>${escapeHTML(row.description || 'Cadena de señal relacionada con este artículo.')}</p>
        <div class="article-stack-card-footer"><span>${escapeHTML(row.owner_name || 'PLUGIN MATCH MEMBER')} · ${Number(row.item_count || 0)} PLUGINS</span><strong>VER STACK →</strong></div>
      </a>`).join('');
    } catch (error) {
      console.warn('PLUGIN MATCH article stacks:', error);
      section.hidden = true;
      grid.innerHTML = '';
    }
  }

  function renderQuickPreview(module) {
    const modal = $('#articleQuickPreview');
    const root = $('#articleQuickPreviewContent');
    if (!modal || !root || !module) return;
    const hasRealImage = Boolean(module.image?.src);
    const editorial = Math.max(0, Math.min(5, Number(module.rating) || 0));
    const community = communityRatings.get(String(module.id));
    root.innerHTML = `<div class="article-quick-preview-visual${hasRealImage ? '' : ' uses-fallback'}">
      <img src="${escapeHTML(pluginImage(module))}" alt="${escapeHTML(module.name || 'Plugin')}"${hasRealImage ? ` style="${thumbnailStyle(module)}"` : ''}>
    </div>
    <div class="article-quick-preview-copy">
      <span>${escapeHTML(module.developer || 'DESARROLLADOR')}</span>
      <h2>${escapeHTML(module.name || 'Plugin')}</h2>
      <p class="article-quick-preview-meta">${escapeHTML(pluginMeta(module))}</p>
      <div class="article-plugin-ratings">${editorial > 0 ? `<span>PM ★ ${editorial.toFixed(1)}</span>` : ''}${community?.count ? `<span>COM ★ ${community.average.toFixed(1)} · ${community.count}</span>` : ''}</div>
      <p>${escapeHTML(module.description || 'Aún no se ha añadido una descripción para este módulo.')}</p>
      <div class="article-quick-preview-actions"><button type="button" data-preview-modal-compare="${escapeHTML(module.id)}">${Compare?.has?.(module.id) ? 'QUITAR DE COMPARACIÓN' : 'COMPARAR +'}</button><a href="module.html?id=${encodeURIComponent(module.id)}">ABRIR MÓDULO →</a></div>
    </div>`;
    root.querySelector('[data-preview-modal-compare]')?.addEventListener('click', event => {
      toggleCompare(event.currentTarget.dataset.previewModalCompare);
      renderQuickPreview(module);
    });
    previewPluginId = module.id;
    modal.hidden = false;
    document.body.classList.add('article-preview-open');
  }

  function closeQuickPreview() {
    const modal = $('#articleQuickPreview');
    if (!modal) return;
    modal.hidden = true;
    previewPluginId = '';
    document.body.classList.remove('article-preview-open');
  }

  function refreshCompareButtons() {
    $$('[data-article-compare]').forEach(button => {
      const selected = Boolean(Compare?.has?.(button.dataset.articleCompare));
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
      button.textContent = selected ? 'EN COMPARACIÓN ✓' : 'COMPARAR +';
    });
  }

  function toggleCompare(pluginId) {
    if (!Compare) return;
    const result = Compare.toggle(pluginId);
    if (result.full) {
      showToast(`Puedes comparar un máximo de ${Compare.maxItems} plugins.`);
      return;
    }
    refreshCompareButtons();
    showToast(result.removed ? 'Plugin quitado de la comparación.' : 'Plugin añadido a la comparación.');
  }

  function bindPluginActions() {
    $$('[data-article-preview]').forEach(button => button.addEventListener('click', () => {
      const module = moduleFor(button.dataset.articlePreview);
      if (module) renderQuickPreview(module);
    }));
    $$('[data-article-compare]').forEach(button => button.addEventListener('click', () => toggleCompare(button.dataset.articleCompare)));
    $$('[data-article-preview-close]').forEach(button => button.addEventListener('click', closeQuickPreview));
  }

  function collectPluginIds(content) {
    const ids = new Set((Array.isArray(content.relatedPlugins) ? content.relatedPlugins : []).map(String));
    (Array.isArray(content.blocks) ? content.blocks : []).forEach(block => {
      if (block?.type === 'plugin' && block.pluginId) ids.add(String(block.pluginId));
    });
    return [...ids].filter(Boolean);
  }

  async function load() {
    if (!slug) {
      showError();
      return;
    }
    try {
      await waitForAuth();
      if (!Auth?.client) throw new Error('Supabase no disponible');

      const [{ data, error }, catalogModules] = await Promise.all([
        Auth.client.rpc('get_published_article', { target_slug: slug }),
        Catalog?.getModules?.() || Promise.resolve([])
      ]);
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row?.content) {
        showError();
        return;
      }

      modules = Array.isArray(catalogModules) ? catalogModules : [];
      moduleMap = new Map(modules.map(module => [String(module.id), module]));
      const content = row.content;
      const pluginIds = collectPluginIds(content);
      if (pluginIds.length && CommunityRatings?.fetchSummaries) {
        communityRatings = await CommunityRatings.fetchSummaries(pluginIds);
      }

      currentArticle = { id: row.article_id, slug: row.slug, content, publishedAt: row.published_at };
      document.title = `${content.title || 'Artículo'} · PLUGIN MATCH`;
      $('#articleCategory').textContent = String(content.category || 'GENERAL').toUpperCase();
      $('#articleTitle').textContent = content.title || 'Artículo';
      $('#articleSubtitle').textContent = content.subtitle || '';
      $('#articleExcerpt').textContent = content.excerpt || '';
      $('#articleAuthor').textContent = content.author || 'PLUGIN MATCH';
      $('#articleDate').textContent = formatDate(row.published_at);
      if (content.heroImage) {
        $('#articleHero').hidden = false;
        $('#articleHeroImage').src = content.heroImage;
        $('#articleHeroImage').alt = content.title || 'Imagen principal';
      }
      $('#articleBody').innerHTML = (Array.isArray(content.blocks) ? content.blocks : []).map(renderBlock).join('');
      renderRelatedPlugins(content);
      await renderRelatedStacks(row.article_id);
      $('#articleLoading').hidden = true;
      $('#articleContent').hidden = false;
      bindPluginActions();
      refreshCompareButtons();

      window.PluginMatchArticle = currentArticle;
      window.dispatchEvent(new CustomEvent('pluginmatch:article-ready', { detail: currentArticle }));
    } catch (error) {
      console.error('Article:', error);
      showError();
    }
  }

  function showError() {
    $('#articleLoading').hidden = true;
    $('#articleError').hidden = false;
  }

  window.addEventListener('pluginmatch:compare-change', () => {
    refreshCompareButtons();
    if (previewPluginId) {
      const module = moduleFor(previewPluginId);
      if (module && !$('#articleQuickPreview')?.hidden) renderQuickPreview(module);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !$('#articleQuickPreview')?.hidden) closeQuickPreview();
  });

  load();
})();
