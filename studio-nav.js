(() => {
  const Auth = window.PluginMatchAuth;
  const page = location.pathname.split('/').pop() || 'index.html';
  const items = [
    ['studio-dashboard.html','DASHBOARD','Resumen operativo y accesos rápidos'],
    ['studio.html','PLUGINS','Cloud Plugin Studio'],
    ['article-studio.html','ARTÍCULOS','Noticias, artículos y relaciones'],
    ['stack-builder.html','STACKS','Cadenas oficiales y de comunidad'],
    ['studio-moderation.html','COMUNIDAD','Comentarios, reportes y moderación']
  ];

  async function init() {
    if (!Auth?.client) return;
    try {
      const { data, error } = await Auth.client.rpc('is_studio_admin');
      if (error || data !== true) return;
    } catch (_) { return; }

    const button = document.createElement('button');
    button.className = 'pm-studio-menu-button';
    button.type = 'button';
    button.textContent = 'STUDIO MENU';
    button.setAttribute('aria-expanded','false');

    const drawer = document.createElement('div');
    drawer.className = 'pm-studio-drawer';
    drawer.hidden = true;
    drawer.innerHTML = `<button class="pm-studio-drawer-backdrop" type="button" aria-label="Cerrar Studio Menu"></button><aside class="pm-studio-drawer-panel" role="dialog" aria-modal="true" aria-label="PLUGIN MATCH Studio"><header class="pm-studio-drawer-head"><div><span>PLUGIN MATCH</span><strong>STUDIO</strong></div><button class="pm-studio-drawer-close" type="button" aria-label="Cerrar">×</button></header><nav class="pm-studio-drawer-nav">${items.map(([href,title,desc])=>`<a href="${href}" class="${page===href?'is-active':''}"><strong>${title}</strong><small>${desc}</small></a>`).join('')}</nav><footer class="pm-studio-drawer-foot"><a href="index.html">VOLVER A PLUGIN MATCH ↗</a></footer></aside>`;

    const open = () => { drawer.hidden = false; button.setAttribute('aria-expanded','true'); document.documentElement.dataset.studioMenuOpen='true'; };
    const close = () => { drawer.hidden = true; button.setAttribute('aria-expanded','false'); delete document.documentElement.dataset.studioMenuOpen; };
    button.addEventListener('click',()=>drawer.hidden?open():close());
    drawer.querySelector('.pm-studio-drawer-backdrop')?.addEventListener('click',close);
    drawer.querySelector('.pm-studio-drawer-close')?.addEventListener('click',close);
    document.addEventListener('keydown',e=>{ if(e.key==='Escape' && !drawer.hidden) close(); });
    document.body.append(button,drawer);
  }

  if (Auth?.ready) init();
  else window.addEventListener('pluginmatch:auth-state', init, { once:true });
})();
