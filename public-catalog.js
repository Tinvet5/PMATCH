(function () {
  const Excel = window.PluginMatchExcelImporter;
  const DB = window.PluginMatchStudioDB;
  const bundled = window.PLUGIN_MATCH_EXCEL_CATALOG;
  const defaults = window.PLUGIN_MATCH_DEFAULTS;

  const FAMILY_DEFINITIONS = [
    { key: 'compresores', label: 'COMPRESORES', image: 'compressors.png' },
    { key: 'reverbs', label: 'REVERBS', image: 'reverbs.png' },
    { key: 'ecualizadores', label: 'ECUALIZADORES', image: 'eq.png' },
    { key: 'delays', label: 'DELAYS', image: 'delays.png' },
    { key: 'channel-strip', label: 'CHANNEL STRIP', image: 'channel-strip.png' },
    { key: 'limitadores', label: 'LIMITADORES', image: 'limiters.png' },
    { key: 'sintetizadores', label: 'SINTETIZADORES', image: 'synthesizers.png' },
    { key: 'instrumentos', label: 'INSTRUMENTOS', image: 'virtual-instruments.png' },
    { key: 'saturacion-distorsion', label: 'SATURACIÓN / DISTORSIÓN', image: 'saturators.png' },
    { key: 'modulacion', label: 'MODULACIÓN', image: 'phasers.png' },
    { key: 'lofi-texturas', label: 'LO-FI / TEXTURAS', image: 'lofi.png' },
    { key: 'preamps', label: 'PREAMPS / EQ', image: 'preamps.png' },
    { key: 'procesamiento-vocal', label: 'PROCESAMIENTO VOCAL', image: 'autotune.png' },
    { key: 'filtros', label: 'FILTROS', image: 'filters.png' },
    { key: 'procesamiento', label: 'PROCESAMIENTO', image: 'processing.png' },
    { key: 'otros', label: 'OTROS', image: 'others.png' }
  ];

  const FAMILY_MAP = new Map(FAMILY_DEFINITIONS.map(item => [item.key, item]));

  function normalize(value) {
    return String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function editDistance(a, b) {
    const left = normalize(a);
    const right = normalize(b);
    if (left === right) return 0;
    if (!left.length) return right.length;
    if (!right.length) return left.length;
    const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
    const current = new Array(right.length + 1);
    for (let i = 1; i <= left.length; i += 1) {
      current[0] = i;
      for (let j = 1; j <= right.length; j += 1) {
        const cost = left[i - 1] === right[j - 1] ? 0 : 1;
        current[j] = Math.min(
          current[j - 1] + 1,
          previous[j] + 1,
          previous[j - 1] + cost
        );
      }
      for (let j = 0; j <= right.length; j += 1) previous[j] = current[j];
    }
    return previous[right.length];
  }

  function fuzzyTokenMatch(token, candidate) {
    const query = normalize(token);
    const value = normalize(candidate);
    if (!query || !value) return null;
    if (value === query) return { score: 1, distance: 0 };
    if (value.startsWith(query)) return { score: .94, distance: 0 };
    if (value.includes(query)) return { score: .88, distance: 0 };
    if (query.length < 4) return null;
    const maxDistance = query.length >= 6 ? 2 : 1;
    const distance = editDistance(query, value);
    if (distance > maxDistance) return null;
    return { score: Math.max(.55, 1 - distance / Math.max(query.length, value.length)), distance };
  }

  function textMatchScore(value, query, weight = 1) {
    const text = normalize(value);
    const q = normalize(query);
    if (!text || !q) return 0;
    if (text === q) return 100 * weight;
    if (text.startsWith(q)) return 92 * weight;
    if (text.includes(q)) return 84 * weight;

    const queryTokens = q.split(/\s+/).filter(Boolean);
    const textTokens = text.split(/[^a-z0-9]+/).filter(Boolean);
    if (!queryTokens.length || !textTokens.length) return 0;
    let total = 0;
    for (const token of queryTokens) {
      let best = null;
      for (const candidate of textTokens) {
        const match = fuzzyTokenMatch(token, candidate);
        if (!match || (best && best.score >= match.score)) continue;
        best = match;
      }
      if (!best) return 0;
      total += best.score;
    }
    return (58 + 24 * (total / queryTokens.length)) * weight;
  }

  function familyKey(module) {
    const type = normalize(module.category || module.filters?.type);
    if (type.includes('compresor')) return 'compresores';
    if (type.includes('reverb')) return 'reverbs';
    if (type === 'eq' || type.includes('ecualizador')) return 'ecualizadores';
    if (type.includes('delay') || type.includes('echo')) return 'delays';
    if (type.includes('channel strip')) return 'channel-strip';
    if (type.includes('limitador') || type.includes('clipper')) return 'limitadores';
    if (type.includes('sintetizador')) return 'sintetizadores';
    if (type.includes('piano') || type.includes('libreria') || type.includes('contenedor')) return 'instrumentos';
    if (type.includes('satur') || type.includes('distors')) return 'saturacion-distorsion';
    if (type.includes('phaser') || type.includes('flanger') || type.includes('chorus') || type.includes('modulador')) return 'modulacion';
    if (type.includes('lo-fi') || type.includes('textura') || type.includes('imagen sonora')) return 'lofi-texturas';
    if (type.includes('preamplificador')) return 'preamps';
    if (type.includes('vocal') || type.includes('autotune') || type.includes('de esser') || type.includes('de-esser')) return 'procesamiento-vocal';
    if (type.includes('filtro')) return 'filtros';
    if (type.includes('excitador') || type.includes('bus') || type.includes('emulacion') || type.includes('gate')) return 'procesamiento';
    return 'otros';
  }

  function familyFor(module) {
    return FAMILY_MAP.get(familyKey(module)) || FAMILY_MAP.get('otros');
  }

  function fallbackImage(module) {
    return `assets/${familyFor(module).image}`;
  }

  function sameModule(a, b) {
    if (!a || !b) return false;
    if (a.sourceKey && b.sourceKey && a.sourceKey === b.sourceKey) return true;
    return normalize(a.name) === normalize(b.name) && normalize(a.developer) === normalize(b.developer);
  }

  function mergeVisual(base, saved) {
    if (!saved) return base;
    return {
      ...base,
      ...saved,
      name: saved.name || base.name,
      developer: saved.developer || base.developer,
      category: saved.category || base.category,
      subtype: saved.subtype || base.subtype,
      description: saved.description || base.description,
      idealFor: Array.isArray(saved.idealFor) && saved.idealFor.length ? saved.idealFor : base.idealFor,
      qualities: Array.isArray(saved.qualities) && saved.qualities.length ? saved.qualities : base.qualities,
      source: saved.source || base.source,
      filters: saved.filters || base.filters,
      image: saved.image?.src ? saved.image : base.image,
      controls: Array.isArray(saved.controls) && saved.controls.length ? saved.controls : base.controls,
      videos: Array.isArray(saved.videos) && saved.videos.length ? saved.videos : (base.videos || [])
    };
  }

  function bundledModules() {
    if (!Excel || !bundled) return [];
    const result = Excel.fromBundledCatalog(bundled);
    const sample = defaults?.sampleModule;
    return result.modules.map(module => {
      if (sample && sameModule(module, sample)) {
        return {
          ...module,
          id: sample.id,
          rating: sample.rating,
          formats: sample.formats,
          operatingSystems: sample.operatingSystems,
          downloadUrl: sample.downloadUrl,
          image: sample.image,
          controls: sample.controls
        };
      }
      return module;
    });
  }

  let publishedModulesPromise = null;

  async function loadPublishedModules() {
    if (publishedModulesPromise) return publishedModulesPromise;
    publishedModulesPromise = (async () => {
      try {
        const manifestResponse = await fetch('data/published-modules/index.json', { cache: 'no-store' });
        if (!manifestResponse.ok) return [];
        const manifest = await manifestResponse.json();
        const entries = Array.isArray(manifest.modules) ? manifest.modules : [];
        const loaded = await Promise.all(entries.map(async entry => {
          const file = typeof entry === 'string' ? entry : entry.file;
          if (!file) return null;
          const response = await fetch(`data/published-modules/${encodeURIComponent(file)}`, { cache: 'no-store' });
          if (!response.ok) return null;
          return response.json();
        }));
        return loaded.filter(Boolean);
      } catch (error) {
        console.warn('No se pudieron cargar los módulos publicados estáticos.', error);
        return [];
      }
    })();
    return publishedModulesPromise;
  }

  let cloudCatalogPromise = null;
  const CLOUD_CACHE_KEY = 'pluginMatchCloudCatalogCacheV160';

  function readCloudCache() {
    try {
      const parsed = JSON.parse(localStorage.getItem(CLOUD_CACHE_KEY) || 'null');
      return Array.isArray(parsed?.rows) ? parsed.rows : [];
    } catch (error) {
      return [];
    }
  }

  function writeCloudCache(rows) {
    try {
      localStorage.setItem(CLOUD_CACHE_KEY, JSON.stringify({ savedAt: new Date().toISOString(), rows }));
    } catch (error) {
      // Cache is only a resilience layer; quota/privacy restrictions must not break the catalogue.
    }
  }

  function cloudClient() {
    if (window.PluginMatchAuth?.client) return window.PluginMatchAuth.client;
    const config = window.PLUGIN_MATCH_SUPABASE;
    const lib = window.supabase;
    if (!config?.url || !config?.publishableKey || !lib?.createClient) return null;
    return lib.createClient(config.url, config.publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
  }

  async function loadCloudCatalogState() {
    if (cloudCatalogPromise) return cloudCatalogPromise;
    cloudCatalogPromise = (async () => {
      const client = cloudClient();
      if (!client) return readCloudCache();
      try {
        const { data, error } = await client.rpc('get_cloud_catalog_state');
        if (error) throw error;
        const rows = Array.isArray(data) ? data : [];
        writeCloudCache(rows);
        return rows;
      } catch (error) {
        const cached = readCloudCache();
        console.warn('Cloud Studio catalogue unavailable; using the last cloud snapshot when available, then static GitHub fallback.', error);
        return cached;
      }
    })();
    return cloudCatalogPromise;
  }

  function isStudioPreview() {
    try {
      return new URL(window.location.href).searchParams.get('studioPreview') === '1';
    } catch (error) {
      return false;
    }
  }

  async function mergeStudioPreview(base) {
    if (!isStudioPreview() || !DB?.getAll) return base;
    try {
      const saved = await DB.getAll();
      const merged = base.map(module => {
        const local = saved.find(item => sameModule(item, module));
        return mergeVisual(module, local);
      });
      saved.forEach(local => {
        if (merged.some(module => sameModule(module, local))) return;
        // studioPreview is an explicit private/local preview mode: even an Excel-backed
        // module that is currently unpublished must be previewable before republishing.
        merged.push(local);
      });
      return merged;
    } catch (error) {
      console.warn('Studio preview could not read IndexedDB.', error);
      return base;
    }
  }

  async function getModules() {
    const published = await loadPublishedModules();
    let base = bundledModules().map(module => {
      const publishedVersion = published.find(item => sameModule(item, module));
      return mergeVisual(module, publishedVersion);
    });
    published.forEach(module => {
      if (!base.some(item => sameModule(item, module))) base.push(module);
    });

    // Cloud Studio is authoritative only for modules it explicitly tracks.
    // * draft       -> keep the current GitHub/static version live
    // * published   -> cloud content overrides/adds the module immediately
    // * unpublished -> remove the module and block static fallback resurrection
    const cloudRows = await loadCloudCatalogState();
    for (const row of cloudRows) {
      const pluginId = String(row?.plugin_id || '').trim();
      if (!pluginId) continue;
      const index = base.findIndex(module => String(module.id || '').trim() === pluginId || sameModule(module, row?.content));
      if (row.status === 'unpublished') {
        if (index >= 0) base.splice(index, 1);
        continue;
      }
      if (row.status !== 'published' || !row.content || typeof row.content !== 'object') continue;
      const cloudModule = { ...row.content, id: pluginId };
      // A published Cloud Studio module is a complete authoritative snapshot.
      // Empty arrays/fields are meaningful edits and must not be repopulated from static JSON.
      if (index >= 0) base[index] = { ...base[index], ...cloudModule, id: pluginId };
      else base.push(cloudModule);
    }

    base = await mergeStudioPreview(base);
    return base.sort((a, b) => {
      const familyA = familyFor(a).label;
      const familyB = familyFor(b).label;
      return familyA.localeCompare(familyB, 'es') || String(a.name).localeCompare(String(b.name), 'es');
    });
  }

  async function getModule(id) {
    const modules = await getModules();
    return modules.find(module => module.id === id)
      || modules.find(module => normalize(module.id) === normalize(id))
      || null;
  }

  function familyStats(modules) {
    return FAMILY_DEFINITIONS
      .map(family => ({
        ...family,
        count: modules.filter(module => familyKey(module) === family.key).length
      }))
      .filter(family => family.count > 0);
  }

  function uniqueValues(modules, field) {
    const values = modules
      .map(module => {
        if (field === 'developer') return module.developer;
        if (field === 'type') return module.category;
        if (field === 'subgroup') return module.subtype;
        if (field === 'formats') return module.formats;
        if (field === 'operatingSystems') return module.operatingSystems;
        return '';
      })
      .filter(value => String(value || '').trim());
    return [...new Set(values)].sort((a, b) => String(a).localeCompare(String(b), 'es'));
  }

  function searchText(module) {
    return normalize([
      module.name,
      module.developer,
      module.category,
      module.subtype,
      module.formats,
      module.operatingSystems,
      module.description,
      ...(module.idealFor || []).flatMap(item => [item.title, item.description]),
      ...(module.qualities || []).flatMap(item => [item.title, item.description])
    ].join(' '));
  }

  function searchScore(module, query) {
    const q = normalize(query);
    if (!q) return 1;
    const fullText = searchText(module);
    let score = fullText.includes(q) ? 62 : 0;
    score = Math.max(score, textMatchScore(module.name, q, 1.35));
    score = Math.max(score, textMatchScore(module.developer, q, 1.08));
    score = Math.max(score, textMatchScore(module.category, q, 1));
    score = Math.max(score, textMatchScore(module.subtype, q, .96));
    score = Math.max(score, textMatchScore(module.formats, q, .74));
    score = Math.max(score, textMatchScore(module.operatingSystems, q, .7));
    score = Math.max(score, textMatchScore(module.description, q, .66));
    (module.idealFor || []).forEach(item => {
      score = Math.max(score, textMatchScore(`${item.title || ''} ${item.description || ''}`, q, .78));
    });
    (module.qualities || []).forEach(item => {
      score = Math.max(score, textMatchScore(`${item.title || ''} ${item.description || ''}`, q, .76));
    });
    return score;
  }

  function matchesSearch(module, query) {
    return searchScore(module, query) > 0;
  }

  window.PluginMatchPublicCatalog = {
    FAMILY_DEFINITIONS,
    familyFor,
    familyKey,
    familyStats,
    fallbackImage,
    getModule,
    getModules,
    normalize,
    editDistance,
    textMatchScore,
    searchScore,
    matchesSearch,
    searchText,
    uniqueValues,
    invalidateCloudCache() { cloudCatalogPromise = null; }
  };
})();
