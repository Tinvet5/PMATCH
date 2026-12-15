(() => {
  const Auth = window.PluginMatchAuth;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const state = { rows: [], filter: 'all', search: '', category: '', saved: new Set() };

  const els = {
    grid: $('#stackGrid'), empty: $('#stackEmpty'), summary: $('#stackSummary'),
    search: $('#stackHeaderSearch'), category: $('#stackCategoryFilter'), toast: $('#toast')
  };

  function escapeHTML(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
  }

  function toast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => els.toast.classList.remove('show'), 2400);
  }

  async function waitForAuth() {
    if (Auth?.ready) return;
    await new Promise(resolve => {
      const done = () => { window.removeEventListener('pluginmatch:auth-state', done); resolve(); };
      window.addEventListener('pluginmatch:auth-state', done, { once: true });
      setTimeout(resolve, 1500);
    });
  }

  async function loadSaved() {
    state.saved = new Set();
    if (!Auth?.client || !Auth.user) return;
    try {
      const { data, error } = await Auth.client.from('saved_stacks').select('stack_id').eq('user_id', Auth.user.id);
      if (error) throw error;
      state.saved = new Set((data || []).map(row => String(row.stack_id)));
    } catch (error) {
      console.warn('PLUGIN MATCH saved stacks:', error);
    }
  }

  function dateLabel(value) {
    if (!value) return '';
    try { return new Intl.DateTimeFormat('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value)); }
    catch { return ''; }
  }

  function card(row) {
    const official = row.is_editorial === true;
    const author = official ? 'PLUGIN MATCH' : (row.owner_name || row.owner_username || 'PLUGIN MATCH MEMBER');
    return `<a class="stack-card" href="stack.html?slug=${encodeURIComponent(row.slug)}" data-stack-id="${escapeHTML(row.stack_id)}">
      <div class="stack-card-top">
        <span class="stack-card-badge${official ? '' : ' community'}">${official ? 'PLUGIN MATCH OFFICIAL' : 'COMMUNITY STACK'}</span>
        <span class="stack-card-category">${escapeHTML(row.category || 'MIXING')}</span>
      </div>
      <h3>${escapeHTML(row.title || 'Stack sin título')}</h3>
      <p>${escapeHTML(row.description || 'Cadena de producción compartida en PLUGIN MATCH.')}</p>
      <div class="stack-card-footer">
        <div class="stack-card-author"><span>CREADO POR</span><strong>${escapeHTML(author)}</strong><small>${escapeHTML(dateLabel(row.published_at))}${state.saved.has(String(row.stack_id)) ? ' · GUARDADO ✓' : ''}</small></div>
        <div class="stack-card-count">${Number(row.item_count || 0)}<small>PLUGINS</small></div>
      </div>
    </a>`;
  }

  function matches(row) {
    if (state.filter === 'official' && !row.is_editorial) return false;
    if (state.filter === 'community' && row.is_editorial) return false;
    if (state.filter === 'saved' && !state.saved.has(String(row.stack_id))) return false;
    if (state.category && String(row.category || '') !== state.category) return false;
    const q = state.search.trim().toLowerCase();
    if (!q) return true;
    return `${row.title || ''} ${row.description || ''} ${row.category || ''} ${row.owner_name || ''} ${row.owner_username || ''}`.toLowerCase().includes(q);
  }

  function render() {
    const rows = state.rows.filter(matches);
    els.grid.innerHTML = rows.map(card).join('');
    els.empty.hidden = rows.length > 0;
    els.summary.textContent = `${rows.length} ${rows.length === 1 ? 'STACK' : 'STACKS'} · ${state.rows.length} PUBLICADOS`;
  }

  function fillCategories() {
    const values = [...new Set(state.rows.map(row => String(row.category || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
    els.category.innerHTML = '<option value="">TODAS LAS CATEGORÍAS</option>' + values.map(value => `<option value="${escapeHTML(value)}">${escapeHTML(value)}</option>`).join('');
  }

  async function load() {
    await waitForAuth();
    if (!Auth?.client) {
      els.summary.textContent = 'STACKS NO DISPONIBLES';
      els.empty.hidden = false;
      return;
    }
    try {
      const [{ data, error }] = await Promise.all([Auth.client.rpc('get_published_stacks'), loadSaved()]);
      if (error) throw error;
      state.rows = Array.isArray(data) ? data : [];
      fillCategories();
      render();
    } catch (error) {
      console.error(error);
      els.summary.textContent = 'NO PUDIMOS CARGAR LOS STACKS';
      els.empty.hidden = false;
      toast('No pudimos cargar los Stacks.');
    }
  }

  $$('[data-stack-filter]').forEach(button => button.addEventListener('click', () => {
    const next = button.dataset.stackFilter;
    if (next === 'saved' && !Auth?.user) {
      Auth?.open?.('signin');
      toast('Inicia sesión para ver tus Stacks guardados.');
      return;
    }
    state.filter = next;
    $$('[data-stack-filter]').forEach(item => item.classList.toggle('is-active', item === button));
    render();
  }));

  els.search?.addEventListener('input', () => { state.search = els.search.value; render(); });
  els.category?.addEventListener('change', () => { state.category = els.category.value; render(); });
  window.addEventListener('pluginmatch:auth-state', async () => { await loadSaved(); render(); });
  load();
})();
