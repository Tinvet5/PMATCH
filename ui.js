(() => {
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  const panel = $('#mobileNavPanel');
  const button = $('#mobileMenuButton');
  const closeButton = $('#mobileNavClose');
  let previouslyFocused = null;

  function isMenuOpen() {
    return Boolean(panel && !panel.hidden);
  }

  function focusFirstControl() {
    if (!panel) return;
    const target = panel.querySelector('.mobile-nav-close, nav a, .mobile-studio-link:not([hidden])');
    target?.focus({ preventScroll: true });
  }

  function setMenu(open, { restoreFocus = true } = {}) {
    if (!panel || !button) return;

    const nextOpen = Boolean(open);
    if (nextOpen === isMenuOpen() && button.getAttribute('aria-expanded') === String(nextOpen)) return;

    if (nextOpen) previouslyFocused = document.activeElement;

    panel.hidden = !nextOpen;
    panel.setAttribute('aria-hidden', String(!nextOpen));
    button.setAttribute('aria-expanded', String(nextOpen));
    button.setAttribute('aria-label', nextOpen ? 'Cerrar menú' : 'Abrir menú');
    document.body.classList.toggle('mobile-nav-open', nextOpen);

    if (nextOpen) {
      requestAnimationFrame(() => {
        panel.classList.add('is-open');
        focusFirstControl();
      });
    } else {
      panel.classList.remove('is-open');
      if (restoreFocus && previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
      previouslyFocused = null;
    }
  }

  function closeMenu(options) {
    setMenu(false, options);
  }

  button?.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    setMenu(!isMenuOpen());
  });

  closeButton?.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    closeMenu();
  });

  panel?.addEventListener('click', event => {
    const dismissTarget = event.target.closest('[data-mobile-nav-dismiss]');
    if (dismissTarget) {
      closeMenu({ restoreFocus: false });
      return;
    }

    const navLink = event.target.closest('.mobile-nav-sheet nav a, .mobile-studio-link');
    if (navLink) closeMenu({ restoreFocus: false });
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isMenuOpen()) {
      event.preventDefault();
      closeMenu();
      return;
    }

    if (event.key !== 'Tab' || !isMenuOpen() || !panel) return;
    const focusable = $$('a[href]:not([hidden]), button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', panel)
      .filter(element => !element.hidden && element.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  const desktopQuery = window.matchMedia('(min-width: 1051px)');
  const handleViewportChange = event => {
    if (event.matches && isMenuOpen()) closeMenu({ restoreFocus: false });
  };
  desktopQuery.addEventListener?.('change', handleViewportChange);
  desktopQuery.addListener?.(handleViewportChange);

  window.addEventListener('pageshow', () => {
    if (panel) {
      panel.hidden = true;
      panel.setAttribute('aria-hidden', 'true');
      panel.classList.remove('is-open');
    }
    if (button) {
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-label', 'Abrir menú');
    }
    document.body.classList.remove('mobile-nav-open');
  });

  $$('[data-catalog-search]').forEach(input => {
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      const query = input.value.trim();
      if (!query || document.body.dataset.page === 'catalog') return;
      location.href = `plugins.html?q=${encodeURIComponent(query)}`;
    });
  });
})();
