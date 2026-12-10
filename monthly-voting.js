(() => {
  const Auth = window.PluginMatchAuth;
  const Catalog = window.PluginMatchPublicCatalog;
  const homeRoot = document.querySelector('[data-monthly-home]');
  const moduleRoot = document.querySelector('[data-monthly-module]');
  if ((!homeRoot && !moduleRoot) || !Catalog) return;

  const state = {
    status: null,
    modules: [],
    moduleMap: new Map(),
    top3: [],
    myVotes: [],
    awards: [],
    archive: [],
    ready: false,
    modalSelection: [],
    modalSearch: '',
    loading: false
  };

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  function escapeHTML(value) {
    const node = document.createElement('div');
    node.textContent = String(value ?? '');
    return node.innerHTML;
  }

  function normalize(value) {
    return String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  function readableError(error) {
    const message = String(error?.message || error || '').toLowerCase();
    if (message.includes('voting is closed')) return 'La votación de este mes ya está cerrada.';
    if (message.includes('up to 3') || message.includes('select up to')) return 'Puedes elegir un máximo de 3 plugins.';
    if (message.includes('authentication required') || message.includes('jwt')) return 'Inicia sesión para votar.';
    if (message.includes('could not find the function') || message.includes('schema cache') || message.includes('monthly_votes')) return 'Activa primero la migración v1.5.3 en Supabase.';
    if (message.includes('failed to fetch') || message.includes('network')) return 'No pudimos conectar con la votación.';
    return error?.message || 'No pudimos completar la operación.';
  }

  function monthLabel(dateValue, { uppercase = true } = {}) {
    const date = new Date(`${String(dateValue).slice(0, 10)}T12:00:00`);
    const text = new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric' }).format(date);
    return uppercase ? text.toLocaleUpperCase('es-CL') : text;
  }

  function shortMonthLabel(dateValue) {
    const date = new Date(`${String(dateValue).slice(0, 10)}T12:00:00`);
    return new Intl.DateTimeFormat('es-CL', { month: 'short', year: 'numeric' })
      .format(date)
      .replace('.', '')
      .toLocaleUpperCase('es-CL');
  }

  function pluginImage(module) {
    return module?.image?.src || Catalog.fallbackImage(module || {});
  }

  function thumbnailStyle(module) {
    const saved = module?.image?.thumbnail || {};
    const zoom = Math.max(0.5, Math.min(2.5, Number(saved.zoom) || 1));
    const offsetX = Math.max(-50, Math.min(50, Number(saved.offsetX) || 0));
    const offsetY = Math.max(-50, Math.min(50, Number(saved.offsetY) || 0));
    const fit = saved.fit === 'cover' ? 'cover' : 'contain';
    return `--monthly-thumb-zoom:${zoom};object-fit:${fit};object-position:${50 + offsetX}% ${50 + offsetY}%`;
  }

  function pluginMeta(module) {
    if (!module) return 'PLUGIN MATCH';
    return [module.developer, module.category || Catalog.familyFor(module)?.label, module.subtype]
      .filter(Boolean)
      .join(' · ');
  }

  function rankMedal(position) {
    if (position === 1) return '01';
    if (position === 2) return '02';
    return '03';
  }

  async function waitForAuth() {
    if (!Auth) return;
    if (Auth.ready) return;
    await new Promise(resolve => {
      const timeout = setTimeout(resolve, 1800);
      window.addEventListener('pluginmatch:auth-state', () => {
        clearTimeout(timeout);
        resolve();
      }, { once: true });
    });
  }

  async function rpc(name, args = undefined) {
    if (!Auth?.client) throw new Error('Supabase client unavailable');
    const response = args === undefined
      ? await Auth.client.rpc(name)
      : await Auth.client.rpc(name, args);
    if (response.error) throw response.error;
    return response.data || [];
  }

  async function loadCore() {
    if (state.loading) return;
    state.loading = true;
    try {
      await waitForAuth();
      state.modules = await Catalog.getModules();
      state.moduleMap = new Map(state.modules.map(module => [String(module.id), module]));

      if (!Auth?.client) throw new Error('Supabase client unavailable');

      const [statusRows, topRows, archiveRows] = await Promise.all([
        rpc('get_monthly_voting_status'),
        rpc('get_monthly_top_plugins', { p_period: null }),
        rpc('get_monthly_top3_archive', { p_months: 6 })
      ]);
      state.status = Array.isArray(statusRows) ? statusRows[0] : statusRows;
      state.top3 = Array.isArray(topRows) ? topRows : [];
      state.archive = Array.isArray(archiveRows) ? archiveRows : [];

      if (Auth.user) {
        state.myVotes = await rpc('get_my_monthly_votes');
        state.myVotes = state.myVotes.map(row => row.plugin_id);
      } else {
        state.myVotes = [];
      }

      if (moduleRoot) {
        const pluginId = new URLSearchParams(location.search).get('id') || '';
        if (pluginId) state.awards = await rpc('get_plugin_monthly_awards', { p_plugin_id: pluginId });
      }

      state.ready = true;
      renderAll();
    } catch (error) {
      console.error('PLUGIN MATCH Monthly Voting:', error);
      renderFailure(readableError(error));
    } finally {
      state.loading = false;
    }
  }

  function renderFailure(message) {
    if (homeRoot) {
      homeRoot.innerHTML = `
        <div class="monthly-heading-row">
          <div><span class="section-kicker">COMUNIDAD</span><h2 class="section-title" id="monthlyTitle">TOP 3 · PLUGINS DEL MES</h2></div>
        </div>
        <div class="monthly-service-message"><strong>VOTACIÓN NO DISPONIBLE</strong><span>${escapeHTML(message)}</span></div>`;
    }
    if (moduleRoot) {
      moduleRoot.innerHTML = `<div class="module-monthly-card is-unavailable"><span class="section-kicker">TOP 3 · PLUGINS DEL MES</span><strong>VOTACIÓN NO DISPONIBLE</strong><p>${escapeHTML(message)}</p></div>`;
    }
  }

  function statusText() {
    if (!state.status) return '';
    if (state.status.is_open) {
      return `VOTACIÓN ABIERTA · HASTA EL 25 · ${monthLabel(state.status.voting_period)}`;
    }
    return `RESULTADO OFICIAL · ${monthLabel(state.status.voting_period)}`;
  }

  function topEntry(position) {
    return state.top3.find(row => Number(row.position) === position) || null;
  }

  function renderPodiumCard(position) {
    const row = topEntry(position);
    if (!row) {
      return `
        <article class="monthly-podium-card monthly-rank-${position} is-empty">
          <span class="monthly-rank-number">${rankMedal(position)}</span>
          <div class="monthly-empty-orb">${position}</div>
          <div class="monthly-podium-copy">
            <span>${position === 1 ? 'PLUGIN DEL MES' : `TOP ${position}`}</span>
            <h3>AÚN SIN POSICIÓN</h3>
            <p>Los votos de la comunidad definirán este puesto.</p>
          </div>
        </article>`;
    }
    const module = state.moduleMap.get(String(row.plugin_id));
    const name = module?.name || row.plugin_id;
    const href = `module.html?id=${encodeURIComponent(row.plugin_id)}`;
    return `
      <article class="monthly-podium-card monthly-rank-${position}">
        <span class="monthly-rank-number">${rankMedal(position)}</span>
        <a class="monthly-podium-visual" href="${href}" aria-label="Abrir ${escapeHTML(name)}">
          <img src="${escapeHTML(pluginImage(module))}" alt="${escapeHTML(name)}" loading="lazy"${module?.image?.src ? ` style="${thumbnailStyle(module)}"` : ''}>
        </a>
        <div class="monthly-podium-copy">
          <span>${position === 1 ? 'PLUGIN DEL MES' : `TOP ${position}`}${row.is_tied ? ' · EMPATE EN VOTOS' : ''}</span>
          <h3>${escapeHTML(name)}</h3>
          <p>${escapeHTML(pluginMeta(module))}</p>
          <div class="monthly-vote-total"><strong>${Number(row.vote_count).toLocaleString('es-CL')}</strong><small>${Number(row.vote_count) === 1 ? 'VOTO' : 'VOTOS'}</small></div>
        </div>
      </article>`;
  }

  function renderVoteChips() {
    if (!Auth?.user) return `<span class="monthly-ballot-empty">Inicia sesión para construir tu Top 3.</span>`;
    if (!state.myVotes.length) return `<span class="monthly-ballot-empty">Todavía no elegiste ningún plugin este mes.</span>`;
    return state.myVotes.map((id, index) => {
      const module = state.moduleMap.get(String(id));
      return `<a class="monthly-ballot-chip" href="module.html?id=${encodeURIComponent(id)}"><b>${index + 1}</b><span>${escapeHTML(module?.name || id)}</span></a>`;
    }).join('');
  }


  function renderArchive() {
    if (!state.archive.length) return '';
    const grouped = new Map();
    state.archive.forEach(row => {
      const period = String(row.voting_period).slice(0, 10);
      if (!grouped.has(period)) grouped.set(period, []);
      grouped.get(period).push(row);
    });
    return `
      <div class="monthly-archive">
        <div class="monthly-archive-head"><span>HISTORIAL · TOP 3 OFICIAL</span><small>Los resultados cerrados permanecen guardados por mes.</small></div>
        <div class="monthly-archive-grid">
          ${[...grouped.entries()].map(([period, rows]) => `
            <article class="monthly-archive-month">
              <strong>${escapeHTML(monthLabel(period))}</strong>
              <div>${rows.sort((a,b) => Number(a.position)-Number(b.position)).map(row => {
                const module = state.moduleMap.get(String(row.plugin_id));
                return `<a href="module.html?id=${encodeURIComponent(row.plugin_id)}"><b>#${row.position}</b><span>${escapeHTML(module?.name || row.plugin_id)}</span><small>${Number(row.vote_count).toLocaleString('es-CL')} ${Number(row.vote_count) === 1 ? 'voto' : 'votos'}</small></a>`;
              }).join('')}</div>
            </article>`).join('')}
        </div>
      </div>`;
  }

  function renderHome() {
    if (!homeRoot || !state.status) return;
    const open = Boolean(state.status.is_open);
    const authenticated = Boolean(Auth?.user);
    homeRoot.innerHTML = `
      <div class="monthly-heading-row">
        <div>
          <span class="section-kicker">VOTADO POR LA COMUNIDAD</span>
          <h2 class="section-title" id="monthlyTitle">TOP 3 · PLUGINS DEL MES</h2>
        </div>
        <div class="monthly-heading-copy">
          <span class="monthly-status-pill ${open ? 'is-open' : 'is-closed'}">${escapeHTML(statusText())}</span>
          <p>Cada cuenta puede elegir hasta tres plugins. Los tres reciben el mismo peso y tus elecciones pueden cambiar hasta el cierre.</p>
        </div>
      </div>

      <div class="monthly-podium" aria-label="Top 3 del mes">
        ${renderPodiumCard(2)}
        ${renderPodiumCard(1)}
        ${renderPodiumCard(3)}
      </div>

      <div class="monthly-ballot-bar">
        <div class="monthly-ballot-copy">
          <span>MI SELECCIÓN · ${state.myVotes.length} / 3</span>
          <div class="monthly-ballot-chips">${renderVoteChips()}</div>
        </div>
        <button class="monthly-ballot-button" type="button" data-monthly-open-ballot ${open ? '' : 'disabled'}>
          ${open ? (authenticated ? 'GESTIONAR MIS 3' : 'INICIAR SESIÓN PARA VOTAR') : 'VOTACIÓN CERRADA'}
        </button>
      </div>

      <div class="monthly-rules-strip">
        <span>01—25 · VOTACIÓN</span><span>26—FIN DE MES · RESULTADO OFICIAL</span><span>3 VOTOS IGUALES POR CUENTA</span>
      </div>
      ${renderArchive()}`;

    $('[data-monthly-open-ballot]', homeRoot)?.addEventListener('click', handleOpenBallot);
  }

  function currentPluginId() {
    return new URLSearchParams(location.search).get('id') || '';
  }

  function renderAwards() {
    if (!state.awards.length) return '';
    return `
      <div class="module-monthly-awards">
        <span>HISTORIAL</span>
        <div>${state.awards.slice(0, 5).map(award => `<span class="module-monthly-award">TOP ${award.position} · ${shortMonthLabel(award.voting_period)}</span>`).join('')}</div>
      </div>`;
  }

  function renderModule() {
    if (!moduleRoot || !state.status) return;
    const id = currentPluginId();
    const module = state.moduleMap.get(String(id));
    if (!id || !module) {
      moduleRoot.hidden = true;
      return;
    }
    moduleRoot.hidden = false;
    const top = state.top3.find(row => String(row.plugin_id) === String(id));
    const selected = state.myVotes.includes(id);
    const open = Boolean(state.status.is_open);
    const authenticated = Boolean(Auth?.user);
    let buttonLabel = 'VOTACIÓN CERRADA';
    if (open && !authenticated) buttonLabel = 'INICIAR SESIÓN PARA VOTAR';
    else if (open && selected) buttonLabel = 'QUITAR DE MIS 3';
    else if (open && state.myVotes.length < 3) buttonLabel = 'AÑADIR A MIS 3';
    else if (open) buttonLabel = 'GESTIONAR MIS 3';

    moduleRoot.innerHTML = `
      <div class="module-monthly-card ${top ? `is-ranked rank-${top.position}` : ''}">
        <div class="module-monthly-copy">
          <span class="section-kicker">COMUNIDAD · TOP 3 PLUGINS DEL MES</span>
          <div class="module-monthly-title-row">
            <h2>${top ? `#${top.position} ESTE MES` : 'VOTA ESTE PLUGIN'}</h2>
            ${selected ? '<span class="module-monthly-selected">TU VOTO ✓</span>' : ''}
          </div>
          <p>${top
            ? `${Number(top.vote_count).toLocaleString('es-CL')} ${Number(top.vote_count) === 1 ? 'voto' : 'votos'} · ${state.status.is_open ? 'posición provisional' : 'resultado oficial'}.`
            : (state.status.is_open ? 'Puede formar parte del Top 3 de este mes. Cada cuenta dispone de tres elecciones con el mismo peso.' : 'La votación de este mes ya finalizó.')}</p>
          ${renderAwards()}
        </div>
        <div class="module-monthly-action">
          <span>${escapeHTML(statusText())}</span>
          <button type="button" data-module-monthly-vote ${open ? '' : 'disabled'}>${buttonLabel}</button>
        </div>
      </div>`;

    $('[data-module-monthly-vote]', moduleRoot)?.addEventListener('click', handleModuleVote);
  }

  function buildModal() {
    if ($('#monthlyVoteModal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="monthly-vote-modal" id="monthlyVoteModal" hidden aria-hidden="true">
        <button class="monthly-vote-backdrop" type="button" data-monthly-close aria-label="Cerrar votación"></button>
        <section class="monthly-vote-dialog" role="dialog" aria-modal="true" aria-labelledby="monthlyVoteDialogTitle">
          <header class="monthly-vote-dialog-head">
            <div><span class="section-kicker">COMUNIDAD · ${escapeHTML(monthLabel(state.status?.voting_period || new Date().toISOString().slice(0, 10)))}</span><h2 id="monthlyVoteDialogTitle">ELIGE TUS 3 PLUGINS</h2></div>
            <button class="monthly-vote-close" type="button" data-monthly-close aria-label="Cerrar">×</button>
          </header>
          <div class="monthly-selected-strip" id="monthlySelectedStrip"></div>
          <label class="monthly-vote-search"><span aria-hidden="true">⌕</span><input id="monthlyVoteSearch" type="search" placeholder="BUSCAR PLUGIN, MARCA, TIPO…" autocomplete="off"></label>
          <div class="monthly-vote-list" id="monthlyVoteList"></div>
          <footer class="monthly-vote-dialog-foot">
            <div>
              <strong id="monthlySelectionCount">0 / 3</strong>
              <span>Todos los votos tienen el mismo peso.</span>
              <span class="monthly-save-status" id="monthlySaveStatus" role="status" aria-live="polite"></span>
            </div>
            <button type="button" id="monthlySaveVotes">GUARDAR MIS VOTOS</button>
          </footer>
        </section>
      </div>`);

    $$('[data-monthly-close]').forEach(button => button.addEventListener('click', closeModal));
    $('#monthlyVoteSearch')?.addEventListener('input', event => {
      state.modalSearch = event.target.value;
      renderModalList();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !$('#monthlyVoteModal')?.hidden) closeModal();
    });
  }

  function renderSelectedStrip() {
    const root = $('#monthlySelectedStrip');
    const count = $('#monthlySelectionCount');
    if (!root || !count) return;
    count.textContent = `${state.modalSelection.length} / 3`;
    root.innerHTML = Array.from({ length: 3 }, (_, index) => {
      const id = state.modalSelection[index];
      if (!id) return `<div class="monthly-selected-slot is-empty"><b>${index + 1}</b><span>ESPACIO DISPONIBLE</span></div>`;
      const module = state.moduleMap.get(String(id));
      return `<button class="monthly-selected-slot" type="button" data-remove-monthly="${escapeHTML(id)}"><b>${index + 1}</b><span>${escapeHTML(module?.name || id)}</span><i>×</i></button>`;
    }).join('');
    $$('[data-remove-monthly]', root).forEach(button => button.addEventListener('click', () => {
      state.modalSelection = state.modalSelection.filter(id => id !== button.dataset.removeMonthly);
      renderModal();
    }));
  }

  function renderModalList() {
    const root = $('#monthlyVoteList');
    if (!root) return;
    const query = normalize(state.modalSearch);
    let results = state.modules;
    if (query) results = results.filter(module => Catalog.matchesSearch(module, query));
    results = results.slice(0, query ? 40 : 24);

    root.innerHTML = results.length ? results.map(module => {
      const selected = state.modalSelection.includes(module.id);
      const top = state.top3.find(row => String(row.plugin_id) === String(module.id));
      return `
        <button class="monthly-vote-option ${selected ? 'is-selected' : ''}" type="button" data-monthly-option="${escapeHTML(module.id)}" aria-pressed="${selected}">
          <span class="monthly-vote-option-image"><img src="${escapeHTML(pluginImage(module))}" alt="" loading="lazy"${module?.image?.src ? ` style="${thumbnailStyle(module)}"` : ''}></span>
          <span class="monthly-vote-option-copy"><small>${escapeHTML(module.developer || 'PLUGIN MATCH')}</small><strong>${escapeHTML(module.name)}</strong><em>${escapeHTML([module.category, module.subtype].filter(Boolean).join(' · ') || Catalog.familyFor(module).label)}</em></span>
          ${top ? `<span class="monthly-option-rank">#${top.position}<small>${top.vote_count} ${Number(top.vote_count) === 1 ? 'VOTO' : 'VOTOS'}</small></span>` : ''}
          <span class="monthly-option-check">${selected ? '✓' : '+'}</span>
        </button>`;
    }).join('') : `<div class="monthly-vote-empty">No encontramos plugins con esa búsqueda.</div>`;

    $$('[data-monthly-option]', root).forEach(button => button.addEventListener('click', () => toggleModalChoice(button.dataset.monthlyOption)));
  }

  function renderModal() {
    renderSelectedStrip();
    renderModalList();
  }

  function toggleModalChoice(id) {
    if (state.modalSelection.includes(id)) {
      state.modalSelection = state.modalSelection.filter(value => value !== id);
    } else {
      if (state.modalSelection.length >= 3) {
        showToast('YA ELEGISTE TRES PLUGINS');
        return;
      }
      state.modalSelection.push(id);
    }
    renderModal();
  }

  function openModal({ preselect = null } = {}) {
    if (!state.status?.is_open) return showToast('LA VOTACIÓN DE ESTE MES ESTÁ CERRADA');
    if (!Auth?.user) {
      Auth?.open?.('signin');
      return;
    }
    buildModal();
    state.modalSelection = [...state.myVotes];
    if (preselect && !state.modalSelection.includes(preselect) && state.modalSelection.length < 3) state.modalSelection.push(preselect);
    state.modalSearch = '';
    const modal = $('#monthlyVoteModal');
    const search = $('#monthlyVoteSearch');
    if (search) search.value = '';
    renderModal();
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => search?.focus(), 50);
  }

  function closeModal() {
    const modal = $('#monthlyVoteModal');
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  async function saveVotes(ids) {
    const cleaned = [...new Set(ids)].slice(0, 3);
    const data = await rpc('set_monthly_votes', { p_plugin_ids: cleaned });
    state.myVotes = data.map(row => row.plugin_id);
    state.top3 = await rpc('get_monthly_top_plugins', { p_period: null });
    renderAll();
    window.dispatchEvent(new CustomEvent('pluginmatch:monthly-votes-change', { detail: { votes: [...state.myVotes] } }));
  }

  function setModalSaveStatus(message = '', kind = '') {
    const status = $('#monthlySaveStatus');
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('is-error', kind === 'error');
    status.classList.toggle('is-success', kind === 'success');
  }

  async function saveModalVotes() {
    const button = $('#monthlySaveVotes');
    if (!button || button.dataset.saving === '1') return;

    button.dataset.saving = '1';
    button.disabled = true;
    button.textContent = 'GUARDANDO…';
    setModalSaveStatus('Guardando tu selección…');

    try {
      await saveVotes(state.modalSelection);
      setModalSaveStatus('Votos guardados correctamente.', 'success');
      closeModal();
      showToast('TUS VOTOS FUERON GUARDADOS ✓');
    } catch (error) {
      const message = readableError(error);
      console.error('PLUGIN MATCH Monthly Voting — save:', error);
      setModalSaveStatus(message, 'error');
      showToast(message);
    } finally {
      button.dataset.saving = '0';
      button.disabled = false;
      button.textContent = 'GUARDAR MIS VOTOS';
    }
  }

  function handleOpenBallot() {
    if (!Auth?.user) return Auth?.open?.('signin');
    openModal();
  }

  async function handleModuleVote() {
    const id = currentPluginId();
    if (!state.status?.is_open) return;
    if (!Auth?.user) return Auth?.open?.('signin');
    const selected = state.myVotes.includes(id);
    if (!selected && state.myVotes.length >= 3) return openModal({ preselect: id });
    const next = selected ? state.myVotes.filter(value => value !== id) : [...state.myVotes, id];
    const button = $('[data-module-monthly-vote]', moduleRoot);
    if (button) button.disabled = true;
    try {
      await saveVotes(next);
      showToast(selected ? 'VOTO RETIRADO' : 'VOTO AÑADIDO A TU TOP 3 ✓');
    } catch (error) {
      showToast(readableError(error));
    } finally {
      if (button) button.disabled = false;
    }
  }

  function renderAll() {
    renderHome();
    renderModule();
  }

  window.PluginMatchMonthlyVoting = Object.freeze({
    reload: loadCore,
    openBallot: () => openModal(),
    get votes() { return [...state.myVotes]; },
    get top3() { return [...state.top3]; }
  });

  // Delegated save handler: remains valid even if the modal DOM is recreated.
  document.addEventListener('click', event => {
    const saveButton = event.target.closest?.('#monthlySaveVotes');
    if (!saveButton) return;
    event.preventDefault();
    saveModalVotes();
  });

  window.addEventListener('pluginmatch:auth-state', () => {
    if (state.ready) loadCore();
  });

  loadCore();
})();
