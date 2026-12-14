(() => {
  const links = [...document.querySelectorAll('.dev-studio-launch, [data-studio-admin-link]')];
  const Auth = window.PluginMatchAuth;
  if (!links.length || !Auth) return;

  async function refresh() {
    links.forEach(link => { link.hidden = true; });
    if (!Auth.ready || !Auth.client || !Auth.user) return;
    try {
      const { data, error } = await Auth.client.rpc('is_studio_admin');
      if (error || data !== true) return;
      links.forEach(link => { link.hidden = false; });
    } catch (error) {
      // Studio discovery is optional; direct URL remains protected by the admin gate.
    }
  }

  window.addEventListener('pluginmatch:auth-state', refresh);
  if (Auth.ready) refresh();
})();
