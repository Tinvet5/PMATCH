(() => {
  const config = window.PLUGIN_MATCH_SUPABASE;
  const lib = window.supabase;
  const accountButtons = [...document.querySelectorAll('[data-account-placeholder]')];

  const api = window.PluginMatchAuth = {
    ready: false,
    client: null,
    session: null,
    user: null,
    profile: null,
    open: () => {},
    signOut: async () => {}
  };

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2500);
  }

  function escapeHTML(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
  }

  function readableError(error) {
    const message = String(error?.message || error || '').toLowerCase();
    if (message.includes('invalid login credentials')) return 'El correo o la contraseña no son correctos.';
    if (message.includes('email not confirmed')) return 'Confirma tu correo antes de iniciar sesión.';
    if (message.includes('user already registered')) return 'Ya existe una cuenta asociada a este correo.';
    if (message.includes('password should be at least')) return 'La contraseña no cumple el mínimo de seguridad.';
    if (message.includes('rate limit')) return 'Se realizaron demasiados intentos. Inténtalo nuevamente en unos minutos.';
    if (message.includes('duplicate key') || message.includes('profiles_username_unique')) return 'Ese nombre de usuario ya está ocupado.';
    if (message.includes('failed to fetch') || message.includes('network')) return 'No pudimos conectar con el servicio de cuentas.';
    return error?.message || 'No pudimos completar la operación.';
  }

  function initials(profile, user) {
    const source = profile?.display_name || profile?.username || user?.email?.split('@')[0] || 'PM';
    const parts = String(source).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'PM';
    return (parts.length === 1 ? parts[0].slice(0,2) : `${parts[0][0]}${parts.at(-1)[0]}`).toUpperCase();
  }

  function displayName(profile, user) {
    return profile?.display_name || profile?.username || user?.email?.split('@')[0] || 'PLUGIN MATCH MEMBER';
  }

  function basePageUrl(page = 'index.html') {
    const current = new URL(window.location.href);
    const directory = new URL('.', current);
    return new URL(page, directory);
  }

  function redirectUrl(kind) {
    const url = basePageUrl('index.html');
    url.searchParams.set('auth', kind);
    return url.href;
  }

  function buildUI() {
    if ($('#pmAccountModal')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="account-menu" id="pmAccountMenu" hidden>
        <div class="account-menu-profile">
          <div class="account-menu-avatar" id="pmAccountMenuAvatar">PM</div>
          <div class="account-menu-copy">
            <strong id="pmAccountMenuName">PLUGIN MATCH MEMBER</strong>
            <span id="pmAccountMenuUsername">CUENTA</span>
            <small id="pmAccountMenuEmail"></small>
          </div>
        </div>
        <div class="account-menu-actions">
          <button type="button" data-account-menu-profile>EDITAR PERFIL <span>→</span></button>
          <a href="plugins.html?guardados=1">MIS GUARDADOS <span>→</span></a>
          <button type="button" data-account-import-local hidden>IMPORTAR DATOS LOCALES <span>→</span></button>
          <button class="account-signout" type="button" data-account-signout>CERRAR SESIÓN <span>↗</span></button>
        </div>
      </div>

      <div class="account-modal" id="pmAccountModal" hidden>
        <button class="account-modal-backdrop" type="button" data-account-close aria-label="Cerrar cuenta"></button>
        <section class="account-dialog" role="dialog" aria-modal="true" aria-labelledby="pmAccountModalTitle">
          <header class="account-dialog-header">
            <div>
              <span class="account-dialog-kicker">PLUGIN MATCH · CUENTA</span>
              <h2 id="pmAccountModalTitle">INICIAR SESIÓN</h2>
            </div>
            <button class="account-dialog-close" type="button" data-account-close aria-label="Cerrar">×</button>
          </header>

          <div class="account-tabs" id="pmAccountTabs">
            <button class="account-tab is-active" type="button" data-account-mode="signin">INICIAR SESIÓN</button>
            <button class="account-tab" type="button" data-account-mode="signup">CREAR CUENTA</button>
          </div>

          <div class="account-panel" data-account-panel="signin">
            <form class="account-form" id="pmSignInForm">
              <label class="account-field"><span>Correo electrónico</span><input name="email" type="email" autocomplete="email" required></label>
              <label class="account-field"><span>Contraseña</span><input name="password" type="password" autocomplete="current-password" required></label>
              <div class="account-helper-row"><span></span><button type="button" data-account-mode="recovery">¿OLVIDASTE TU CONTRASEÑA?</button></div>
              <div class="account-form-status" data-auth-status="signin" aria-live="polite"></div>
              <button class="account-submit" type="submit">INICIAR SESIÓN</button>
            </form>
          </div>

          <div class="account-panel" data-account-panel="signup" hidden>
            <form class="account-form" id="pmSignUpForm">
              <label class="account-field"><span>Nombre de usuario</span><input name="username" type="text" autocomplete="username" minlength="3" maxlength="24" pattern="[a-zA-Z0-9_.]{3,24}" required><small class="account-field-hint">3–24 caracteres · letras, números, punto y guion bajo.</small></label>
              <label class="account-field"><span>Nombre visible</span><input name="display_name" type="text" autocomplete="name" maxlength="60" placeholder="Opcional"></label>
              <label class="account-field"><span>Correo electrónico</span><input name="email" type="email" autocomplete="email" required></label>
              <label class="account-field"><span>Contraseña</span><input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
              <label class="account-field"><span>Repetir contraseña</span><input name="confirm_password" type="password" autocomplete="new-password" minlength="8" required></label>
              <p class="account-auth-note">Usaremos esta cuenta para identidad, biblioteca y futuras funciones de comunidad. Tu correo no se mostrará públicamente.</p>
              <div class="account-form-status" data-auth-status="signup" aria-live="polite"></div>
              <button class="account-submit" type="submit">CREAR CUENTA</button>
            </form>
          </div>

          <div class="account-panel" data-account-panel="recovery" hidden>
            <form class="account-form" id="pmRecoveryForm">
              <p class="account-auth-note">Te enviaremos un enlace para recuperar el acceso a tu cuenta.</p>
              <label class="account-field"><span>Correo electrónico</span><input name="email" type="email" autocomplete="email" required></label>
              <div class="account-form-status" data-auth-status="recovery" aria-live="polite"></div>
              <button class="account-submit" type="submit">ENVIAR ENLACE DE RECUPERACIÓN</button>
              <button class="account-secondary-button" type="button" data-account-mode="signin">← VOLVER A INICIAR SESIÓN</button>
            </form>
          </div>

          <div class="account-panel" data-account-panel="reset" hidden>
            <form class="account-form" id="pmResetForm">
              <p class="account-auth-note">Introduce una contraseña nueva para tu cuenta.</p>
              <label class="account-field"><span>Nueva contraseña</span><input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
              <label class="account-field"><span>Repetir contraseña</span><input name="confirm_password" type="password" autocomplete="new-password" minlength="8" required></label>
              <div class="account-form-status" data-auth-status="reset" aria-live="polite"></div>
              <button class="account-submit" type="submit">ACTUALIZAR CONTRASEÑA</button>
            </form>
          </div>

          <div class="account-panel" data-account-panel="profile" hidden>
            <div class="account-profile-summary">
              <div class="account-profile-summary-avatar" id="pmProfileAvatar">PM</div>
              <div><strong id="pmProfileName">PLUGIN MATCH MEMBER</strong><span id="pmProfileEmail"></span></div>
            </div>
            <form class="account-form" id="pmProfileForm">
              <label class="account-field"><span>Nombre de usuario</span><input name="username" type="text" autocomplete="username" minlength="3" maxlength="24" pattern="[a-zA-Z0-9_.]{3,24}"><small class="account-field-hint">Será tu identidad pública cuando activemos comentarios y comunidad.</small></label>
              <label class="account-field"><span>Nombre visible</span><input name="display_name" type="text" autocomplete="name" maxlength="60"></label>
              <label class="account-field"><span>Correo de la cuenta</span><input name="email" type="email" readonly></label>
              <div class="account-form-status" data-auth-status="profile" aria-live="polite"></div>
              <button class="account-submit" type="submit">GUARDAR PERFIL</button>
            </form>
          </div>
        </section>
      </div>
    `);
  }

  let lastFocus = null;
  let currentMode = 'signin';

  function setStatus(mode, message = '', type = '') {
    const el = $(`[data-auth-status="${mode}"]`);
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('is-error', type === 'error');
    el.classList.toggle('is-success', type === 'success');
  }

  function clearStatuses() {
    $$('[data-auth-status]').forEach(el => {
      el.textContent = '';
      el.classList.remove('is-error', 'is-success');
    });
  }

  function setMode(mode) {
    currentMode = mode;
    clearStatuses();
    const titleMap = {
      signin: 'INICIAR SESIÓN',
      signup: 'CREAR CUENTA',
      recovery: 'RECUPERAR ACCESO',
      reset: 'NUEVA CONTRASEÑA',
      profile: 'MI PERFIL'
    };
    $('#pmAccountModalTitle').textContent = titleMap[mode] || 'MI CUENTA';
    $('#pmAccountTabs').hidden = !['signin', 'signup'].includes(mode);
    $$('[data-account-panel]').forEach(panel => { panel.hidden = panel.dataset.accountPanel !== mode; });
    $$('[data-account-mode]').forEach(tab => tab.classList.toggle('is-active', tab.dataset.accountMode === mode));
    if (mode === 'profile') populateProfileForm();
    requestAnimationFrame(() => $(`[data-account-panel="${mode}"] input:not([readonly])`)?.focus());
  }

  function openModal(mode = 'signin') {
    closeMenu();
    lastFocus = document.activeElement;
    $('#pmAccountModal').hidden = false;
    document.body.classList.add('account-modal-open');
    setMode(mode);
  }

  function closeModal() {
    $('#pmAccountModal').hidden = true;
    document.body.classList.remove('account-modal-open');
    lastFocus?.focus?.();
  }

  function positionMenu(button) {
    const menu = $('#pmAccountMenu');
    if (!menu || menu.hidden) return;
    const rect = button.getBoundingClientRect();
    const margin = 10;
    const width = Math.min(330, window.innerWidth - 24);
    let left = rect.right - width;
    left = Math.max(12, Math.min(left, window.innerWidth - width - 12));
    menu.style.left = `${left}px`;
    menu.style.top = `${Math.min(rect.bottom + margin, window.innerHeight - 20)}px`;
  }

  function openMenu(button) {
    const menu = $('#pmAccountMenu');
    menu.hidden = false;
    positionMenu(button);
  }

  function closeMenu() {
    const menu = $('#pmAccountMenu');
    if (menu) menu.hidden = true;
  }

  async function loadProfile(user) {
    if (!user || !api.client) return null;
    const { data, error } = await api.client
      .from('profiles')
      .select('id, username, display_name, avatar_url, created_at, updated_at')
      .eq('id', user.id)
      .maybeSingle();
    if (error) {
      console.warn('PLUGIN MATCH profile load:', error);
      return null;
    }
    return data || null;
  }

  function renderAccountState() {
    const authenticated = Boolean(api.user);
    const name = displayName(api.profile, api.user);
    const init = initials(api.profile, api.user);
    const avatarUrl = api.profile?.avatar_url || '';

    accountButtons.forEach(button => {
      button.classList.remove('account-loading');
      button.classList.toggle('is-authenticated', authenticated);
      button.classList.toggle('has-avatar', authenticated && Boolean(avatarUrl));
      button.setAttribute('aria-label', authenticated ? `Cuenta de ${name}` : 'Iniciar sesión');
      button.title = authenticated ? name : 'Iniciar sesión';
      let badge = $('.account-avatar-initials', button);
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'account-avatar-initials';
        button.append(badge);
      }
      badge.textContent = authenticated ? init : '';
      badge.style.backgroundImage = authenticated && avatarUrl ? `url("${String(avatarUrl).replace(/"/g, '%22')}")` : '';
    });

    if (!authenticated) return;
    $('#pmAccountMenuName').textContent = name;
    $('#pmAccountMenuUsername').textContent = api.profile?.username ? `@${api.profile.username}` : 'PERFIL SIN USERNAME';
    $('#pmAccountMenuEmail').textContent = api.user.email || '';
    const avatar = $('#pmAccountMenuAvatar');
    avatar.textContent = init;
    avatar.style.backgroundImage = avatarUrl ? `url("${String(avatarUrl).replace(/"/g, '%22')}")` : '';
    avatar.style.color = avatarUrl ? 'transparent' : '';
  }

  async function applySession(session, event = '') {
    api.session = session || null;
    api.user = session?.user || null;
    api.profile = api.user ? await loadProfile(api.user) : null;
    api.ready = true;
    renderAccountState();
    try {
      window.dispatchEvent(new CustomEvent('pluginmatch:auth-state', {
        detail: { event, session: api.session, user: api.user, profile: api.profile }
      }));
    } catch (error) {
      // Ignore custom event failures in restricted browser contexts.
    }

    const authParam = new URL(location.href).searchParams.get('auth');
    if (event === 'PASSWORD_RECOVERY' || (authParam === 'recovery' && api.user)) {
      openModal('reset');
    } else if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && authParam === 'confirmed' && api.user) {
      showToast('CUENTA CONFIRMADA ✓');
    }
    if (authParam && (api.user || authParam === 'confirmed')) {
      setTimeout(() => {
        const url = new URL(location.href);
        url.searchParams.delete('auth');
        history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }, 500);
    }
  }

  function populateProfileForm() {
    if (!api.user) return;
    const form = $('#pmProfileForm');
    form.elements.username.value = api.profile?.username || '';
    form.elements.display_name.value = api.profile?.display_name || '';
    form.elements.email.value = api.user.email || '';
    $('#pmProfileName').textContent = displayName(api.profile, api.user);
    $('#pmProfileEmail').textContent = api.user.email || '';
    const avatar = $('#pmProfileAvatar');
    avatar.textContent = initials(api.profile, api.user);
    avatar.style.backgroundImage = api.profile?.avatar_url ? `url("${String(api.profile.avatar_url).replace(/"/g, '%22')}")` : '';
    avatar.style.color = api.profile?.avatar_url ? 'transparent' : '';
  }

  function normalizeUsername(value) {
    return String(value || '').trim().toLowerCase();
  }

  async function usernameTaken(username, ownId = null) {
    if (!username) return false;
    let query = api.client.from('profiles').select('id').ilike('username', username).limit(1);
    const { data, error } = await query;
    if (error) throw error;
    return (data || []).some(row => row.id !== ownId);
  }

  async function setBusy(form, busy) {
    $$('button, input', form).forEach(el => { if (el.type !== 'button' || el.classList.contains('account-submit')) el.disabled = busy; });
    const submit = $('.account-submit', form);
    if (submit) submit.disabled = busy;
  }

  async function handleSignIn(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus('signin');
    await setBusy(form, true);
    try {
      const { error } = await api.client.auth.signInWithPassword({
        email: form.elements.email.value.trim(),
        password: form.elements.password.value
      });
      if (error) throw error;
      closeModal();
      showToast('SESIÓN INICIADA ✓');
    } catch (error) {
      setStatus('signin', readableError(error), 'error');
    } finally {
      await setBusy(form, false);
    }
  }

  async function handleSignUp(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus('signup');
    const username = normalizeUsername(form.elements.username.value);
    const display_name = form.elements.display_name.value.trim();
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    const confirm = form.elements.confirm_password.value;

    if (!/^[a-z0-9_.]{3,24}$/.test(username)) {
      setStatus('signup', 'El username debe tener 3–24 caracteres y usar solo letras, números, punto o guion bajo.', 'error');
      return;
    }
    if (password.length < 8) {
      setStatus('signup', 'Usa una contraseña de al menos 8 caracteres.', 'error');
      return;
    }
    if (password !== confirm) {
      setStatus('signup', 'Las contraseñas no coinciden.', 'error');
      return;
    }

    await setBusy(form, true);
    try {
      if (await usernameTaken(username)) {
        setStatus('signup', 'Ese nombre de usuario ya está ocupado.', 'error');
        return;
      }
      const { data, error } = await api.client.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectUrl('confirmed'),
          data: { username, display_name: display_name || username }
        }
      });
      if (error) throw error;
      if (data?.session) {
        setStatus('signup', 'Cuenta creada. Ya puedes usar tu perfil.', 'success');
      } else {
        setStatus('signup', 'Cuenta creada. Revisa tu correo y confirma tu dirección para continuar.', 'success');
      }
      form.elements.password.value = '';
      form.elements.confirm_password.value = '';
    } catch (error) {
      setStatus('signup', readableError(error), 'error');
    } finally {
      await setBusy(form, false);
    }
  }

  async function handleRecovery(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus('recovery');
    await setBusy(form, true);
    try {
      const { error } = await api.client.auth.resetPasswordForEmail(form.elements.email.value.trim(), {
        redirectTo: redirectUrl('recovery')
      });
      if (error) throw error;
      setStatus('recovery', 'Si existe una cuenta con ese correo, recibirás un enlace de recuperación.', 'success');
    } catch (error) {
      setStatus('recovery', readableError(error), 'error');
    } finally {
      await setBusy(form, false);
    }
  }

  async function handleReset(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const password = form.elements.password.value;
    const confirm = form.elements.confirm_password.value;
    setStatus('reset');
    if (password.length < 8) {
      setStatus('reset', 'Usa una contraseña de al menos 8 caracteres.', 'error');
      return;
    }
    if (password !== confirm) {
      setStatus('reset', 'Las contraseñas no coinciden.', 'error');
      return;
    }
    await setBusy(form, true);
    try {
      const { error } = await api.client.auth.updateUser({ password });
      if (error) throw error;
      setStatus('reset', 'Contraseña actualizada correctamente.', 'success');
      setTimeout(() => closeModal(), 850);
    } catch (error) {
      setStatus('reset', readableError(error), 'error');
    } finally {
      await setBusy(form, false);
    }
  }

  async function handleProfile(event) {
    event.preventDefault();
    if (!api.user) return;
    const form = event.currentTarget;
    const username = normalizeUsername(form.elements.username.value);
    const display_name = form.elements.display_name.value.trim();
    setStatus('profile');
    if (username && !/^[a-z0-9_.]{3,24}$/.test(username)) {
      setStatus('profile', 'El username debe tener 3–24 caracteres y usar solo letras, números, punto o guion bajo.', 'error');
      return;
    }
    await setBusy(form, true);
    try {
      if (username && await usernameTaken(username, api.user.id)) {
        setStatus('profile', 'Ese nombre de usuario ya está ocupado.', 'error');
        return;
      }
      const { data, error } = await api.client
        .from('profiles')
        .update({ username: username || null, display_name: display_name || username || 'PLUGIN MATCH MEMBER' })
        .eq('id', api.user.id)
        .select('id, username, display_name, avatar_url, created_at, updated_at')
        .single();
      if (error) throw error;
      api.profile = data;
      renderAccountState();
      populateProfileForm();
      setStatus('profile', 'Perfil actualizado ✓', 'success');
    } catch (error) {
      setStatus('profile', readableError(error), 'error');
    } finally {
      await setBusy(form, false);
    }
  }

  async function signOut() {
    closeMenu();
    try {
      const { error } = await api.client.auth.signOut();
      if (error) throw error;
      showToast('SESIÓN CERRADA');
    } catch (error) {
      showToast(readableError(error));
    }
  }

  function bindUI() {
    accountButtons.forEach(button => {
      button.classList.add('account-loading');
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        if (!api.ready) return;
        if (!api.client) {
          showToast('SERVICIO DE CUENTAS NO DISPONIBLE');
          return;
        }
        if (api.user) {
          const menu = $('#pmAccountMenu');
          const opening = menu.hidden;
          closeMenu();
          if (opening) openMenu(button);
        } else {
          openModal('signin');
        }
      });
    });

    document.addEventListener('click', event => {
      if (!event.target.closest('#pmAccountMenu') && !event.target.closest('[data-account-placeholder]')) closeMenu();
    });
    window.addEventListener('resize', () => {
      const menu = $('#pmAccountMenu');
      if (!menu?.hidden) {
        const button = accountButtons.find(btn => btn.matches(':hover')) || accountButtons[0];
        if (button) positionMenu(button);
      }
    });
    $$('[data-account-close]').forEach(button => button.addEventListener('click', closeModal));
    $$('[data-account-mode]').forEach(button => button.addEventListener('click', () => openModal(button.dataset.accountMode)));
    $('[data-account-menu-profile]')?.addEventListener('click', () => openModal('profile'));
    $('[data-account-signout]')?.addEventListener('click', signOut);
    $('#pmSignInForm')?.addEventListener('submit', handleSignIn);
    $('#pmSignUpForm')?.addEventListener('submit', handleSignUp);
    $('#pmRecoveryForm')?.addEventListener('submit', handleRecovery);
    $('#pmResetForm')?.addEventListener('submit', handleReset);
    $('#pmProfileForm')?.addEventListener('submit', handleProfile);
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (!$('#pmAccountModal').hidden) closeModal();
      else closeMenu();
    });
  }

  async function init() {
    buildUI();
    bindUI();
    api.open = openModal;
    api.signOut = signOut;

    if (!config?.url || !config?.publishableKey || !lib?.createClient) {
      api.ready = true;
      accountButtons.forEach(button => button.classList.remove('account-loading'));
      console.warn('PLUGIN MATCH Auth: Supabase configuration or library missing.');
      return;
    }

    api.client = lib.createClient(config.url, config.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });

    const { data } = api.client.auth.onAuthStateChange((event, session) => {
      setTimeout(() => applySession(session, event), 0);
    });
    api.subscription = data?.subscription || null;

    // Fallback in case INITIAL_SESSION is delayed by the environment.
    setTimeout(async () => {
      if (api.ready) return;
      const { data: sessionData } = await api.client.auth.getSession();
      await applySession(sessionData?.session || null, 'INITIAL_SESSION');
    }, 800);
  }

  init().catch(error => {
    console.error('PLUGIN MATCH Auth initialization:', error);
    api.ready = true;
    accountButtons.forEach(button => button.classList.remove('account-loading'));
  });
})();
