(() => {
  const Auth = window.PluginMatchAuth;
  const root = document.querySelector('#articleCommunity');
  if (!root) return;

  let articleId = window.PluginMatchArticle?.id || null;
  const CATEGORY_LABELS = Object.freeze({
    general: 'GENERAL',
    opinion: 'OPINIÓN',
    pregunta: 'PREGUNTA',
    aporte: 'APORTE'
  });
  const REPORT_LABELS = Object.freeze({
    spam: 'Spam o publicidad',
    inapropiado: 'Contenido inapropiado',
    ofensivo: 'Contenido ofensivo',
    desinformacion: 'Información engañosa',
    otro: 'Otro motivo'
  });

  const state = {
    comments: [],
    counts: new Map(),
    ownReactions: new Set(),
    expandedThreads: new Set(),
    loading: false,
    reportCommentId: null,
    reloadRequested: false,
    replyComposer: null,
    isAdmin: false,
    adminUserId: null
  };

  const $ = (selector, scope = document) => scope.querySelector(selector);

  function escapeHTML(value) {
    const node = document.createElement('div');
    node.textContent = String(value ?? '');
    return node.innerHTML;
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
    if (message.includes('duplicate key') || message.includes('article_comment_reports_one_per_user')) return 'Ya reportaste este comentario.';
    if (message.includes('row-level security') || message.includes('permission')) return 'Tu sesión no tiene permiso para realizar esta acción.';
    if (message.includes('failed to fetch') || message.includes('network')) return 'No pudimos conectar con la comunidad.';
    if (message.includes('body_length') || message.includes('check constraint')) return 'Revisa el contenido antes de publicarlo.';
    if (message.includes('reply_parent')) return 'No pudimos vincular esa respuesta al hilo.';
    return error?.message || 'No pudimos completar la operación.';
  }

  function initials(profile, fallback = 'PM') {
    const source = profile?.display_name || profile?.username || fallback;
    const parts = String(source).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'PM';
    return (parts.length === 1 ? parts[0].slice(0, 2) : `${parts[0][0]}${parts.at(-1)[0]}`).toUpperCase();
  }

  function profileName(profile) {
    return profile?.display_name || profile?.username || 'PLUGIN MATCH MEMBER';
  }

  function usernameOf(profile) {
    return String(profile?.username || '').trim();
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('es-CL', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    }).format(date).replace('.', '');
  }

  function avatarStyle(profile) {
    const url = String(profile?.avatar_url || '').trim();
    return url ? ` style="background-image:url('${escapeHTML(url).replace(/'/g, '%27')}');color:transparent"` : '';
  }

  function userProfile() {
    return Auth?.profile || null;
  }

  function contributionCount() {
    return state.comments.filter(comment => !comment.is_deleted).length;
  }

  function buildShell() {
    root.innerHTML = `
      <div class="community-heading">
        <div>
          <span class="section-kicker">COMUNIDAD</span>
          <h2>CONVERSACIÓN</h2>
          <div class="community-heading-meta"><strong id="communityCommentCount">0</strong><span>APORTES</span></div>
        </div>
        <p>Comparte opiniones, preguntas, fuentes y aportes sobre esta publicación. Responde directamente para mantener cada conversación dentro de su hilo.</p>
      </div>

      <div id="communityComposerHost"></div>

      <div class="community-toolbar">
        <span>CONVERSACIONES RECIENTES</span>
        <button class="community-refresh" id="communityRefresh" type="button">ACTUALIZAR</button>
      </div>
      <div class="community-list" id="communityList" aria-live="polite">
        <div class="community-loading">Cargando conversación…</div>
      </div>

      <div class="community-report-modal" id="communityReportModal" hidden aria-hidden="true">
        <button class="community-report-backdrop" type="button" data-report-close aria-label="Cerrar reporte"></button>
        <section class="community-report-dialog" role="dialog" aria-modal="true" aria-labelledby="communityReportTitle">
          <span class="community-report-kicker">MODERACIÓN · REPORTE</span>
          <h3 id="communityReportTitle">REPORTAR COMENTARIO</h3>
          <p>Indica el motivo. El reporte quedará disponible para revisión administrativa.</p>
          <form id="communityReportForm">
            <div class="community-report-options">
              ${Object.entries(REPORT_LABELS).map(([value, label], index) => `
                <label class="community-report-option"><input type="radio" name="reason" value="${value}" ${index === 0 ? 'checked' : ''}><span>${label}</span></label>
              `).join('')}
            </div>
            <div class="community-report-status" id="communityReportStatus" aria-live="polite"></div>
            <div class="community-report-actions">
              <button class="community-report-cancel" type="button" data-report-close>CANCELAR</button>
              <button class="community-report-submit" type="submit">ENVIAR REPORTE</button>
            </div>
          </form>
        </section>
      </div>
    `;

    $('#communityRefresh')?.addEventListener('click', () => loadComments({ announce: true }));
    $('#communityReportForm')?.addEventListener('submit', submitReport);
    root.querySelectorAll('[data-report-close]').forEach(button => button.addEventListener('click', closeReport));
  }

  function renderComposer() {
    const host = $('#communityComposerHost');
    if (!host) return;

    if (!Auth?.user) {
      host.innerHTML = `
        <div class="community-guest-prompt">
          <div><strong>LEE COMO INVITADO · PARTICIPA CON TU CUENTA</strong><p>Inicia sesión para comentar, responder, reaccionar y reportar contenido.</p></div>
          <button class="community-login-button" type="button">INICIAR SESIÓN</button>
        </div>
      `;
      host.querySelector('button')?.addEventListener('click', () => Auth?.open?.('signin'));
      return;
    }

    const profile = userProfile();
    host.innerHTML = `
      <form class="community-composer" id="communityComposerForm">
        <div class="community-composer-top">
          <div class="community-identity">
            <div class="community-avatar"${avatarStyle(profile)}>${escapeHTML(initials(profile, Auth.user.email?.split('@')[0]))}</div>
            <div class="community-identity-copy"><strong>${escapeHTML(profileName(profile))}</strong><span>${profile?.username ? `@${escapeHTML(profile.username)}` : 'MIEMBRO'}</span></div>
          </div>
          <select class="community-category" name="category" aria-label="Categoría del comentario">
            ${Object.entries(CATEGORY_LABELS).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
          </select>
        </div>
        <textarea class="community-input" name="body" maxlength="1200" placeholder="Comparte una opinión, pregunta o aporte sobre el artículo…" required></textarea>
        <div class="community-composer-bottom">
          <span class="community-char-count" id="communityCharCount">0 / 1200</span>
          <button class="community-submit" type="submit">PUBLICAR</button>
        </div>
        <div class="community-form-status" id="communityComposerStatus" aria-live="polite"></div>
      </form>
    `;

    const form = $('#communityComposerForm');
    const textarea = form?.elements.body;
    textarea?.addEventListener('input', () => updateCharacterCount(textarea, $('#communityCharCount')));
    form?.addEventListener('submit', submitComment);
  }

  function updateCharacterCount(textarea, element) {
    if (!textarea || !element) return;
    const count = textarea.value.length;
    element.textContent = `${count} / 1200`;
    element.classList.toggle('is-near-limit', count >= 1080);
  }

  function actionButtons(comment, reactionCount, reacted, { deleted = false } = {}) {
    const own = Boolean(Auth?.user && Auth.user.id === comment.user_id);
    const replyLabel = deleted ? 'RESPONDER AL HILO' : 'RESPONDER';

    if (deleted) {
      return `<button class="community-action" type="button" data-action="reply">${replyLabel}</button>`;
    }

    if (own) {
      return `
        <button class="community-action is-static" type="button" disabled>ÚTIL <span class="community-action-count">${reactionCount}</span></button>
        <button class="community-action" type="button" data-action="reply">RESPONDER</button>
        <button class="community-action" type="button" data-action="edit">EDITAR</button>
        <button class="community-action is-danger" type="button" data-action="delete">ELIMINAR</button>
      `;
    }

    return `
      <button class="community-action ${reacted ? 'is-active' : ''}" type="button" data-action="react" aria-pressed="${reacted}">ÚTIL <span class="community-action-count">${reactionCount}</span></button>
      <button class="community-action" type="button" data-action="reply">RESPONDER</button>
      <button class="community-action" type="button" data-action="report">REPORTAR</button>
      ${state.isAdmin ? '<button class="community-action is-danger" type="button" data-action="admin-delete">ELIMINAR · ADMIN</button>' : ''}
    `;
  }

  function renderCommentCard(comment, { reply = false, rootId = null } = {}) {
    const deleted = Boolean(comment.is_deleted);
    const profile = deleted ? {} : (comment.profiles || {});
    const reacted = state.ownReactions.has(comment.id);
    const reactionCount = deleted ? 0 : Number(state.counts.get(comment.id) || 0);
    const edited = !deleted && comment.updated_at && comment.created_at && Math.abs(new Date(comment.updated_at) - new Date(comment.created_at)) > 1500;
    const targetProfile = comment.reply_to_profile || {};
    const targetUsername = usernameOf(targetProfile);
    const targetName = profileName(targetProfile);
    const targetMarkup = reply && !deleted && (targetUsername || comment.reply_to_user_id)
      ? `<span class="community-reply-target">↳ ${targetUsername ? `@${escapeHTML(targetUsername)}` : escapeHTML(targetName)}</span>`
      : '';
    const categoryMarkup = reply || deleted ? '' : `<span class="community-category-badge">${escapeHTML(CATEGORY_LABELS[comment.category] || 'GENERAL')}</span>`;
    const authorMarkup = deleted
      ? `<div class="community-author is-deleted"><strong>COMENTARIO ELIMINADO</strong><span>HILO CONSERVADO</span></div>`
      : `<div class="community-author"><strong>${escapeHTML(profileName(profile))}</strong>${profile.username ? `<span>@${escapeHTML(profile.username)}</span>` : ''}${categoryMarkup}</div>`;
    const bodyMarkup = deleted
      ? `<div class="community-comment-body is-deleted" data-comment-body>${comment.deleted_by_admin ? 'Comentario eliminado por moderación.' : 'Comentario eliminado por su autor.'}</div>`
      : `<div class="community-comment-body" data-comment-body>${targetMarkup}${escapeHTML(comment.body)}${edited ? '<span class="community-edited">· EDITADO</span>' : ''}</div>`;

    return `
      <article class="community-comment ${reply ? 'community-reply' : ''} ${deleted ? 'is-deleted' : ''}" data-comment-id="${comment.id}" data-root-id="${rootId || comment.id}">
        <div class="community-avatar ${deleted ? 'is-deleted' : ''}"${deleted ? '' : avatarStyle(profile)}>${deleted ? '—' : escapeHTML(initials(profile))}</div>
        <div class="community-comment-main">
          <div class="community-comment-head">
            ${authorMarkup}
            <time class="community-comment-time" datetime="${escapeHTML(comment.created_at)}">${escapeHTML(formatDate(comment.created_at))}</time>
          </div>
          ${bodyMarkup}
          <div class="community-comment-actions">
            ${actionButtons(comment, reactionCount, reacted, { deleted })}
          </div>
        </div>
      </article>
    `;
  }

  function renderComments() {
    const list = $('#communityList');
    const countEl = $('#communityCommentCount');
    if (!list || !countEl) return;
    countEl.textContent = String(contributionCount());

    const topLevel = state.comments
      .filter(comment => !comment.parent_comment_id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    if (!topLevel.length) {
      list.innerHTML = '<div class="community-empty"><strong>TODAVÍA NO HAY COMENTARIOS</strong>Sé el primero en abrir la conversación sobre este artículo.</div>';
      return;
    }

    const repliesByParent = new Map();
    state.comments.filter(comment => comment.parent_comment_id).forEach(comment => {
      if (!repliesByParent.has(comment.parent_comment_id)) repliesByParent.set(comment.parent_comment_id, []);
      repliesByParent.get(comment.parent_comment_id).push(comment);
    });
    repliesByParent.forEach(items => items.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)));

    list.innerHTML = topLevel.map(comment => {
      const replies = repliesByParent.get(comment.id) || [];
      const hasMany = replies.length > 2;
      const expanded = !hasMany || state.expandedThreads.has(comment.id);
      return `
        <section class="community-thread" data-thread-id="${comment.id}">
          ${renderCommentCard(comment, { rootId: comment.id })}
          ${replies.length ? `
            <div class="community-thread-control">
              ${hasMany ? `<button type="button" class="community-thread-toggle" data-thread-toggle="${comment.id}" aria-expanded="${expanded}">${expanded ? 'OCULTAR RESPUESTAS' : `VER ${replies.length} RESPUESTAS`}</button>` : `<span>${replies.length} ${replies.length === 1 ? 'RESPUESTA' : 'RESPUESTAS'}</span>`}
            </div>
            <div class="community-replies ${expanded ? '' : 'is-collapsed'}" data-replies-for="${comment.id}">
              ${replies.map(reply => renderCommentCard(reply, { reply: true, rootId: comment.id })).join('')}
            </div>
          ` : '<div class="community-replies" data-replies-for="' + comment.id + '"></div>'}
        </section>
      `;
    }).join('');

    list.querySelectorAll('[data-action]').forEach(button => {
      button.addEventListener('click', () => handleCommentAction(button));
    });
    list.querySelectorAll('[data-thread-toggle]').forEach(button => {
      button.addEventListener('click', () => toggleThread(button.dataset.threadToggle));
    });
  }

  function toggleThread(rootId) {
    if (state.expandedThreads.has(rootId)) state.expandedThreads.delete(rootId);
    else state.expandedThreads.add(rootId);
    closeReplyComposer();
    renderComments();
  }

  async function waitForClient() {
    if (Auth?.client) return Auth.client;
    await new Promise(resolve => {
      const deadline = Date.now() + 3500;
      const tick = () => {
        if (Auth?.client || Auth?.ready || Date.now() > deadline) return resolve();
        setTimeout(tick, 60);
      };
      tick();
    });
    return Auth?.client || null;
  }

  async function loadComments({ announce = false } = {}) {
    if (state.loading) {
      state.reloadRequested = true;
      return;
    }
    state.loading = true;
    state.reloadRequested = false;
    closeReplyComposer();
    const list = $('#communityList');
    if (list && !state.comments.length) list.innerHTML = '<div class="community-loading">Cargando conversación…</div>';

    try {
      const client = await waitForClient();
      if (!client) throw new Error('Supabase client unavailable');

      const [{ data: comments, error: commentsError }, { data: counts, error: countsError }] = await Promise.all([
        client
          .from('article_comments')
          .select('id,user_id,article_id,body,category,status,parent_comment_id,reply_to_user_id,is_deleted,deleted_by_admin,created_at,updated_at,profiles!article_comments_user_id_fkey(username,display_name,avatar_url),reply_to_profile:profiles!article_comments_reply_to_user_id_fkey(username,display_name,avatar_url)')
          .eq('article_id', articleId)
          .eq('status', 'visible')
          .order('created_at', { ascending: false }),
        client.rpc('get_article_comment_reaction_counts', { target_article_id: articleId })
      ]);
      if (commentsError) throw commentsError;
      if (countsError) throw countsError;

      state.comments = Array.isArray(comments) ? comments : [];
      state.counts = new Map((counts || []).map(row => [row.comment_id, Number(row.reaction_count || 0)]));
      state.ownReactions = new Set();

      if (Auth?.user && state.comments.length) {
        const ids = state.comments.filter(comment => !comment.is_deleted).map(comment => comment.id);
        if (ids.length) {
          const { data: own, error: ownError } = await client
            .from('article_comment_reactions')
            .select('comment_id')
            .in('comment_id', ids);
          if (ownError) throw ownError;
          state.ownReactions = new Set((own || []).map(row => row.comment_id));
        }
      }

      renderComments();
      if (announce) showToast('COMUNIDAD ACTUALIZADA');
    } catch (error) {
      console.warn('PLUGIN MATCH Article Community load:', error);
      if (list) list.innerHTML = `<div class="community-error">${escapeHTML(readableError(error))}<br>Si acabas de instalar Noticias, confirma que ejecutaste <strong>supabase-schema-v1.7.0.sql</strong>.</div>`;
    } finally {
      state.loading = false;
      if (state.reloadRequested) {
        state.reloadRequested = false;
        setTimeout(() => loadComments(), 0);
      }
    }
  }

  async function submitComment(event) {
    event.preventDefault();
    if (!Auth?.user) return Auth?.open?.('signin');
    const form = event.currentTarget;
    const body = String(form.elements.body.value || '').trim();
    const category = form.elements.category.value;
    const status = $('#communityComposerStatus');
    const submit = form.querySelector('[type="submit"]');

    status.className = 'community-form-status';
    if (body.length < 2) {
      status.textContent = 'Escribe al menos 2 caracteres.';
      status.classList.add('is-error');
      return;
    }

    submit.disabled = true;
    status.textContent = 'Publicando…';
    try {
      const { error } = await Auth.client.from('article_comments').insert({
        user_id: Auth.user.id,
        article_id: articleId,
        body,
        category,
        parent_comment_id: null,
        reply_to_user_id: null
      });
      if (error) throw error;
      form.reset();
      $('#communityCharCount').textContent = '0 / 1200';
      status.textContent = 'Comentario publicado.';
      status.classList.add('is-success');
      await loadComments();
      showToast('COMENTARIO PUBLICADO ✓');
    } catch (error) {
      status.textContent = readableError(error);
      status.classList.add('is-error');
    } finally {
      submit.disabled = false;
    }
  }

  async function handleCommentAction(button) {
    const article = button.closest('[data-comment-id]');
    const commentId = article?.dataset.commentId;
    const comment = state.comments.find(item => item.id === commentId);
    if (!comment) return;

    if (button.dataset.action === 'react') return toggleReaction(comment);
    if (button.dataset.action === 'reply') return startReply(comment, article);
    if (button.dataset.action === 'edit') return startEdit(comment, article);
    if (button.dataset.action === 'delete') return deleteComment(comment);
    if (button.dataset.action === 'admin-delete') return adminDeleteComment(comment);
    if (button.dataset.action === 'report') return openReport(comment.id);
  }

  function rootIdFor(comment) {
    return comment.parent_comment_id || comment.id;
  }

  function startReply(comment, article) {
    if (!Auth?.user) {
      showToast('INICIA SESIÓN PARA RESPONDER');
      Auth?.open?.('signin');
      return;
    }

    const rootId = rootIdFor(comment);
    state.expandedThreads.add(rootId);
    const thread = article?.closest('[data-thread-id]');
    const replies = thread?.querySelector(`[data-replies-for="${CSS.escape(rootId)}"]`);
    replies?.classList.remove('is-collapsed');
    const toggle = thread?.querySelector(`[data-thread-toggle="${CSS.escape(rootId)}"]`);
    if (toggle) {
      toggle.textContent = 'OCULTAR RESPUESTAS';
      toggle.setAttribute('aria-expanded', 'true');
    }

    closeReplyComposer();

    const profile = userProfile();
    const targetProfile = comment.is_deleted ? null : (comment.profiles || null);
    const targetUsername = usernameOf(targetProfile);
    const targetLabel = targetUsername ? `@${targetUsername}` : (targetProfile ? profileName(targetProfile) : 'este hilo');
    const composer = document.createElement('form');
    composer.className = 'community-reply-composer';
    composer.dataset.replyComposer = 'true';
    composer.innerHTML = `
      <div class="community-reply-composer-head">
        <div class="community-identity compact">
          <div class="community-avatar"${avatarStyle(profile)}>${escapeHTML(initials(profile, Auth.user.email?.split('@')[0]))}</div>
          <div class="community-identity-copy"><strong>RESPONDIENDO A ${escapeHTML(targetLabel)}</strong><span>La respuesta se mantendrá dentro de este hilo.</span></div>
        </div>
        <button type="button" class="community-reply-close" aria-label="Cancelar respuesta">×</button>
      </div>
      <textarea class="community-input" name="body" maxlength="1200" placeholder="Escribe tu respuesta…" required></textarea>
      <div class="community-composer-bottom">
        <span class="community-char-count">0 / 1200</span>
        <div class="community-reply-actions"><button type="button" class="community-action" data-reply-cancel>CANCELAR</button><button class="community-submit" type="submit">RESPONDER</button></div>
      </div>
      <div class="community-form-status" aria-live="polite"></div>
    `;

    article.after(composer);
    state.replyComposer = composer;
    const textarea = composer.elements.body;
    const count = composer.querySelector('.community-char-count');
    textarea.addEventListener('input', () => updateCharacterCount(textarea, count));
    composer.querySelector('.community-reply-close')?.addEventListener('click', closeReplyComposer);
    composer.querySelector('[data-reply-cancel]')?.addEventListener('click', closeReplyComposer);
    composer.addEventListener('submit', event => submitReply(event, comment, rootId));
    textarea.focus();
  }

  function closeReplyComposer() {
    state.replyComposer?.remove();
    state.replyComposer = null;
  }

  async function submitReply(event, targetComment, rootId) {
    event.preventDefault();
    if (!Auth?.user) return Auth?.open?.('signin');
    const form = event.currentTarget;
    const body = String(form.elements.body.value || '').trim();
    const status = form.querySelector('.community-form-status');
    const submit = form.querySelector('[type="submit"]');

    status.className = 'community-form-status';
    if (body.length < 2) {
      status.textContent = 'Escribe al menos 2 caracteres.';
      status.classList.add('is-error');
      return;
    }

    submit.disabled = true;
    status.textContent = 'Publicando respuesta…';
    try {
      const { error } = await Auth.client.from('article_comments').insert({
        user_id: Auth.user.id,
        article_id: articleId,
        body,
        category: 'general',
        parent_comment_id: rootId,
        reply_to_user_id: targetComment.is_deleted ? null : targetComment.user_id
      });
      if (error) throw error;
      state.expandedThreads.add(rootId);
      closeReplyComposer();
      await loadComments();
      showToast('RESPUESTA PUBLICADA ✓');
    } catch (error) {
      status.textContent = readableError(error);
      status.classList.add('is-error');
      submit.disabled = false;
    }
  }

  async function toggleReaction(comment) {
    if (!Auth?.user) {
      showToast('INICIA SESIÓN PARA REACCIONAR');
      Auth?.open?.('signin');
      return;
    }
    if (comment.is_deleted) return;
    const active = state.ownReactions.has(comment.id);
    try {
      const query = Auth.client.from('article_comment_reactions');
      const { error } = active
        ? await query.delete().eq('user_id', Auth.user.id).eq('comment_id', comment.id)
        : await query.insert({ user_id: Auth.user.id, comment_id: comment.id });
      if (error) throw error;
      if (active) {
        state.ownReactions.delete(comment.id);
        state.counts.set(comment.id, Math.max(0, Number(state.counts.get(comment.id) || 0) - 1));
      } else {
        state.ownReactions.add(comment.id);
        state.counts.set(comment.id, Number(state.counts.get(comment.id) || 0) + 1);
      }
      renderComments();
    } catch (error) {
      showToast(readableError(error));
    }
  }

  function startEdit(comment, article) {
    if (comment.is_deleted) return;
    closeReplyComposer();
    const main = article?.querySelector('.community-comment-main');
    const body = article?.querySelector('[data-comment-body]');
    if (!main || !body || main.querySelector('.community-edit-area')) return;
    body.hidden = true;
    const editor = document.createElement('div');
    editor.className = 'community-edit-area';
    editor.innerHTML = `
      <textarea class="community-input" maxlength="1200">${escapeHTML(comment.body)}</textarea>
      <div class="community-edit-actions">
        <button class="community-action" type="button" data-edit-cancel>CANCELAR</button>
        <button class="community-action is-active" type="button" data-edit-save>GUARDAR CAMBIOS</button>
      </div>
    `;
    body.after(editor);
    const textarea = editor.querySelector('textarea');
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    editor.querySelector('[data-edit-cancel]').addEventListener('click', () => { editor.remove(); body.hidden = false; });
    editor.querySelector('[data-edit-save]').addEventListener('click', async event => {
      const nextBody = textarea.value.trim();
      if (nextBody.length < 2) return showToast('EL COMENTARIO ES DEMASIADO CORTO');
      event.currentTarget.disabled = true;
      try {
        const { error } = await Auth.client.from('article_comments').update({ body: nextBody }).eq('id', comment.id);
        if (error) throw error;
        await loadComments();
        showToast(comment.parent_comment_id ? 'RESPUESTA ACTUALIZADA ✓' : 'COMENTARIO ACTUALIZADO ✓');
      } catch (error) {
        event.currentTarget.disabled = false;
        showToast(readableError(error));
      }
    });
  }

  async function deleteComment(comment) {
    if (!Auth?.user || Auth.user.id !== comment.user_id || comment.is_deleted) return;
    const isRoot = !comment.parent_comment_id;
    const replyCount = isRoot ? state.comments.filter(item => item.parent_comment_id === comment.id).length : 0;
    const message = replyCount
      ? `Este comentario tiene ${replyCount} ${replyCount === 1 ? 'respuesta' : 'respuestas'}. Al eliminarlo, conservaremos el hilo y mostraremos un marcador de comentario eliminado. ¿Continuar?`
      : `¿Eliminar esta ${isRoot ? 'publicación' : 'respuesta'}? Esta acción no se puede deshacer.`;
    if (!window.confirm(message)) return;

    try {
      const { data, error } = await Auth.client.rpc('remove_article_comment', { target_comment_id: comment.id });
      if (error) throw error;
      await loadComments();
      showToast(data === 'preserved' ? 'COMENTARIO ELIMINADO · HILO CONSERVADO' : (isRoot ? 'COMENTARIO ELIMINADO' : 'RESPUESTA ELIMINADA'));
    } catch (error) {
      showToast(readableError(error));
    }
  }


  async function adminDeleteComment(comment) {
    if (!Auth?.user || !state.isAdmin || comment.is_deleted) return;
    if (!window.confirm('¿Eliminar este comentario como administrador? El hilo se conservará.')) return;
    try {
      const { error } = await Auth.client.rpc('studio_moderate_comment', { p_source_kind: 'article', p_comment_id: comment.id, p_action: 'delete' });
      if (error) throw error;
      await loadComments();
      showToast('COMENTARIO ELIMINADO POR MODERACIÓN');
    } catch (error) { showToast(readableError(error)); }
  }

  function openReport(commentId) {
    if (!Auth?.user) {
      showToast('INICIA SESIÓN PARA REPORTAR');
      Auth?.open?.('signin');
      return;
    }
    const comment = state.comments.find(item => item.id === commentId);
    if (!comment || comment.is_deleted) return;
    state.reportCommentId = commentId;
    const modal = $('#communityReportModal');
    const status = $('#communityReportStatus');
    if (status) { status.textContent = ''; status.className = 'community-report-status'; }
    if (modal) {
      modal.hidden = false;
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeReport() {
    state.reportCommentId = null;
    const modal = $('#communityReportModal');
    if (modal) {
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }
  }

  async function submitReport(event) {
    event.preventDefault();
    if (!Auth?.user || !state.reportCommentId) return;
    const form = event.currentTarget;
    const reason = form.elements.reason.value;
    const status = $('#communityReportStatus');
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    status.textContent = 'Enviando…';
    status.className = 'community-report-status';
    try {
      const { error } = await Auth.client.from('article_comment_reports').insert({
        reporter_id: Auth.user.id,
        comment_id: state.reportCommentId,
        reason
      });
      if (error) throw error;
      closeReport();
      showToast('REPORTE ENVIADO ✓');
    } catch (error) {
      status.textContent = readableError(error);
      status.classList.add('is-error');
    } finally {
      submit.disabled = false;
    }
  }


  async function refreshAdminFlag() {
    const uid = Auth?.user?.id || null;
    if (!uid) { state.isAdmin = false; state.adminUserId = null; return; }
    if (!Auth?.client) return;
    if (state.adminUserId === uid) return;
    try {
      const { data, error } = await Auth.client.rpc('is_studio_admin');
      state.isAdmin = !error && data === true;
      state.adminUserId = uid;
    } catch (_) { state.isAdmin = false; state.adminUserId = null; }
  }

  async function handleAuthState() {
    if (!articleId) return;
    closeReplyComposer();
    await refreshAdminFlag();
    renderComposer();
    loadComments();
  }

  function startCommunity() {
    if (!articleId) articleId = window.PluginMatchArticle?.id || null;
    if (!articleId) return;
    buildShell();
    refreshAdminFlag().finally(() => { renderComposer(); loadComments(); });
  }

  if (articleId) startCommunity();
  else window.addEventListener('pluginmatch:article-ready', event => { articleId = event.detail?.id || null; startCommunity(); }, { once: true });
  window.addEventListener('pluginmatch:auth-state', handleAuthState);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!$('#communityReportModal')?.hidden) closeReport();
    else if (state.replyComposer) closeReplyComposer();
  });
})();
