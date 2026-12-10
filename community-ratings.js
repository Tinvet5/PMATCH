(() => {
  const Auth = window.PluginMatchAuth;
  const moduleRoot = document.querySelector('[data-community-rating]');

  const api = window.PluginMatchCommunityRatings = {
    fetchSummaries,
    getSummary,
    getMyRating,
    setRating,
    clearRating
  };

  const state = {
    pluginId: '',
    summary: null,
    myRating: 0,
    hoverRating: 0,
    loading: false,
    saving: false
  };

  function escapeHTML(value) {
    const node = document.createElement('div');
    node.textContent = String(value ?? '');
    return node.innerHTML;
  }

  function showToast(message) {
    const toast = document.querySelector('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2300);
  }

  function readableError(error) {
    const message = String(error?.message || error || '').toLowerCase();
    if (message.includes('authentication required') || message.includes('jwt')) return 'Inicia sesión para valorar este plugin.';
    if (message.includes('between 1 and 5')) return 'Selecciona entre 1 y 5 estrellas.';
    if (message.includes('not eligible')) return 'Este plugin todavía no está habilitado para valoraciones.';
    if (message.includes('could not find the function') || message.includes('schema cache') || message.includes('plugin_ratings')) return 'Activa primero la migración v1.5.4 en Supabase.';
    if (message.includes('failed to fetch') || message.includes('network')) return 'No pudimos conectar con las valoraciones.';
    return error?.message || 'No pudimos completar la valoración.';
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

  async function rpc(name, args) {
    await waitForAuth();
    if (!Auth?.client) throw new Error('Supabase client unavailable');
    const response = args === undefined
      ? await Auth.client.rpc(name)
      : await Auth.client.rpc(name, args);
    if (response.error) throw response.error;
    return response.data;
  }

  async function getSummary(pluginId) {
    const data = await rpc('get_plugin_community_rating', { p_plugin_id: String(pluginId || '') });
    const row = Array.isArray(data) ? data[0] : data;
    return {
      average: Number(row?.average_rating) || 0,
      count: Number(row?.rating_count) || 0,
      distribution: [1, 2, 3, 4, 5].map(star => Number(row?.[`star_${star}`]) || 0)
    };
  }

  async function fetchSummaries(pluginIds) {
    const ids = [...new Set((pluginIds || []).map(id => String(id || '').trim()).filter(Boolean))].slice(0, 150);
    if (!ids.length) return new Map();
    try {
      const data = await rpc('get_community_rating_summaries', { p_plugin_ids: ids });
      const map = new Map();
      (Array.isArray(data) ? data : []).forEach(row => {
        map.set(String(row.plugin_id), {
          average: Number(row.average_rating) || 0,
          count: Number(row.rating_count) || 0
        });
      });
      return map;
    } catch (error) {
      console.warn('PLUGIN MATCH Community Ratings summaries:', error);
      return new Map();
    }
  }

  async function getMyRating(pluginId) {
    if (!Auth?.user) return 0;
    const data = await rpc('get_my_plugin_rating', { p_plugin_id: String(pluginId || '') });
    return Number(data) || 0;
  }

  async function setRating(pluginId, rating) {
    const value = Math.max(1, Math.min(5, Number(rating) || 0));
    return rpc('set_my_plugin_rating', {
      p_plugin_id: String(pluginId || ''),
      p_rating: value
    });
  }

  async function clearRating(pluginId) {
    return rpc('clear_my_plugin_rating', { p_plugin_id: String(pluginId || '') });
  }

  function starString(value) {
    const rounded = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
    return `${'★'.repeat(rounded)}${'☆'.repeat(5 - rounded)}`;
  }

  function ratingCountLabel(count) {
    return `${count.toLocaleString('es-CL')} ${count === 1 ? 'valoración' : 'valoraciones'}`;
  }

  function renderDistribution() {
    const summary = state.summary || { count: 0, distribution: [0, 0, 0, 0, 0] };
    if (!summary.count) return '<p class="community-rating-empty">Sé el primero en valorar este plugin.</p>';
    return `<div class="community-rating-distribution" aria-label="Distribución de valoraciones">
      ${[5, 4, 3, 2, 1].map(star => {
        const count = Number(summary.distribution?.[star - 1]) || 0;
        const pct = summary.count ? (count / summary.count) * 100 : 0;
        return `<div class="community-rating-bar-row"><span>${star}★</span><i><b style="width:${pct.toFixed(2)}%"></b></i><small>${count}</small></div>`;
      }).join('')}
    </div>`;
  }

  function renderModuleRating() {
    if (!moduleRoot) return;
    if (state.loading) {
      moduleRoot.innerHTML = `<article class="rating-source-card rating-source-community is-loading">
        <span class="rating-source-kicker">COMUNIDAD</span>
        <strong class="community-rating-loading">CARGANDO VALORACIONES…</strong>
      </article>`;
      return;
    }

    if (!state.summary) {
      moduleRoot.innerHTML = `<article class="rating-source-card rating-source-community is-unavailable">
        <span class="rating-source-kicker">COMUNIDAD</span>
        <strong>NO DISPONIBLE</strong>
        <p>Las valoraciones comunitarias no pudieron cargarse.</p>
      </article>`;
      return;
    }

    const average = state.summary.average;
    const count = state.summary.count;
    const displayRating = state.hoverRating || state.myRating;
    const prompt = Auth?.user
      ? (state.myRating ? `TU VALORACIÓN: ${state.myRating}/5` : 'ELIGE TU VALORACIÓN')
      : 'INICIA SESIÓN PARA VALORAR';

    moduleRoot.innerHTML = `<article class="rating-source-card rating-source-community${state.myRating ? ' has-my-rating' : ''}">
      <div class="rating-source-head">
        <span class="rating-source-kicker">COMUNIDAD</span>
        ${state.myRating ? '<span class="community-rating-saved">TU VOTO ✓</span>' : ''}
      </div>
      <div class="community-rating-summary">
        <strong>${count ? average.toFixed(1) : '—'}</strong>
        <div><span class="community-rating-average-stars" aria-hidden="true">${count ? starString(average) : '☆☆☆☆☆'}</span><small>${count ? ratingCountLabel(count) : 'Sin valoraciones todavía'}</small></div>
      </div>
      <div class="community-rating-picker" role="group" aria-label="Valorar este plugin de 1 a 5 estrellas">
        ${[1,2,3,4,5].map(star => `<button type="button" data-community-star="${star}" aria-label="${star} ${star === 1 ? 'estrella' : 'estrellas'}" aria-pressed="${state.myRating === star}" ${state.saving ? 'disabled' : ''}>${star <= displayRating ? '★' : '☆'}</button>`).join('')}
      </div>
      <div class="community-rating-userline">
        <span>${state.saving ? 'GUARDANDO…' : prompt}</span>
        ${state.myRating && !state.saving ? '<button type="button" data-community-clear>QUITAR</button>' : ''}
      </div>
      ${renderDistribution()}
      <p class="community-rating-note">La valoración de la comunidad es independiente de la puntuación editorial de PLUGIN MATCH.</p>
    </article>`;

    moduleRoot.querySelectorAll('[data-community-star]').forEach(button => {
      const star = Number(button.dataset.communityStar);
      button.addEventListener('mouseenter', () => {
        state.hoverRating = star;
        updatePickerVisual();
      });
      button.addEventListener('focus', () => {
        state.hoverRating = star;
        updatePickerVisual();
      });
      button.addEventListener('click', () => saveModuleRating(star));
    });
    const picker = moduleRoot.querySelector('.community-rating-picker');
    picker?.addEventListener('mouseleave', () => {
      state.hoverRating = 0;
      updatePickerVisual();
    });
    picker?.addEventListener('focusout', event => {
      if (picker.contains(event.relatedTarget)) return;
      state.hoverRating = 0;
      updatePickerVisual();
    });
    moduleRoot.querySelector('[data-community-clear]')?.addEventListener('click', clearModuleRating);
  }

  function updatePickerVisual() {
    if (!moduleRoot) return;
    const value = state.hoverRating || state.myRating;
    moduleRoot.querySelectorAll('[data-community-star]').forEach(button => {
      const star = Number(button.dataset.communityStar);
      button.textContent = star <= value ? '★' : '☆';
      button.classList.toggle('is-filled', star <= value);
    });
  }

  async function saveModuleRating(rating) {
    if (state.saving) return;
    if (!Auth?.user) {
      Auth?.open?.('signin');
      return;
    }
    state.saving = true;
    state.hoverRating = 0;
    renderModuleRating();
    try {
      await setRating(state.pluginId, rating);
      state.myRating = rating;
      state.summary = await getSummary(state.pluginId);
      showToast(`VALORACIÓN GUARDADA · ${rating}/5`);
    } catch (error) {
      console.error('PLUGIN MATCH Community Rating save:', error);
      showToast(readableError(error));
    } finally {
      state.saving = false;
      renderModuleRating();
    }
  }

  async function clearModuleRating() {
    if (state.saving || !Auth?.user) return;
    state.saving = true;
    renderModuleRating();
    try {
      await clearRating(state.pluginId);
      state.myRating = 0;
      state.summary = await getSummary(state.pluginId);
      showToast('VALORACIÓN ELIMINADA');
    } catch (error) {
      console.error('PLUGIN MATCH Community Rating clear:', error);
      showToast(readableError(error));
    } finally {
      state.saving = false;
      renderModuleRating();
    }
  }

  async function loadModuleRating() {
    if (!moduleRoot) return;
    state.pluginId = new URLSearchParams(location.search).get('id') || '';
    if (!state.pluginId) return;
    state.loading = true;
    renderModuleRating();
    try {
      await waitForAuth();
      state.summary = await getSummary(state.pluginId);
      state.myRating = Auth?.user ? await getMyRating(state.pluginId) : 0;
    } catch (error) {
      console.error('PLUGIN MATCH Community Ratings:', error);
      state.summary = null;
    } finally {
      state.loading = false;
      renderModuleRating();
    }
  }

  if (moduleRoot) {
    loadModuleRating();
    window.addEventListener('pluginmatch:auth-state', () => loadModuleRating());
  }
})();
