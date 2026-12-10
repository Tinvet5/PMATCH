(() => {
  'use strict';

  const host = String(location.hostname || '').toLowerCase();
  const isPrivateIPv4 = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host);
  const isLocalPreview = host === 'localhost'
    || host === '::1'
    || host === '0.0.0.0'
    || /^127\./.test(host)
    || isPrivateIPv4;

  window.PLUGIN_MATCH_PREVIEW = Object.freeze({
    local: isLocalPreview,
    hotReloadShield: isLocalPreview
  });

  if (!isLocalPreview) return;

  function isLocalReloadChannel(value) {
    try {
      const url = new URL(String(value || ''), location.href);
      const targetHost = String(url.hostname || '').toLowerCase();
      const targetIsPrivate = targetHost === 'localhost'
        || targetHost === '::1'
        || targetHost === '0.0.0.0'
        || /^127\./.test(targetHost)
        || /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(targetHost);

      if (!targetIsPrivate) return false;

      // VS Code Live Server, Live Preview, BrowserSync and similar preview tools
      // use a local WebSocket/EventSource only to tell the page to refresh.
      // PLUGIN MATCH currently does not use local realtime sockets, so blocking
      // those preview channels prevents spontaneous page reloads without touching
      // normal HTTP/fetch requests or future remote APIs.
      return true;
    } catch (error) {
      return false;
    }
  }

  class SilentSocket extends EventTarget {
    constructor(url) {
      super();
      this.url = String(url || '');
      this.readyState = 1;
      this.bufferedAmount = 0;
      this.extensions = '';
      this.protocol = '';
      this.binaryType = 'blob';
      this.onopen = null;
      this.onmessage = null;
      this.onerror = null;
      this.onclose = null;
      queueMicrotask(() => {
        const event = new Event('open');
        this.dispatchEvent(event);
        if (typeof this.onopen === 'function') this.onopen(event);
      });
    }

    send() {}

    close() {
      // Keep preview reload clients inert instead of triggering reconnect loops.
    }
  }

  if (typeof window.WebSocket === 'function') {
    const NativeWebSocket = window.WebSocket;
    window.WebSocket = new Proxy(NativeWebSocket, {
      construct(Target, args, NewTarget) {
        if (isLocalReloadChannel(args[0])) return new SilentSocket(args[0]);
        return Reflect.construct(Target, args, NewTarget);
      }
    });
  }

  class SilentEventSource extends EventTarget {
    constructor(url) {
      super();
      this.url = String(url || '');
      this.readyState = 1;
      this.withCredentials = false;
      this.onopen = null;
      this.onmessage = null;
      this.onerror = null;
      queueMicrotask(() => {
        const event = new Event('open');
        this.dispatchEvent(event);
        if (typeof this.onopen === 'function') this.onopen(event);
      });
    }

    close() {}
  }

  if (typeof window.EventSource === 'function') {
    const NativeEventSource = window.EventSource;
    window.EventSource = new Proxy(NativeEventSource, {
      construct(Target, args, NewTarget) {
        if (isLocalReloadChannel(args[0])) return new SilentEventSource(args[0]);
        return Reflect.construct(Target, args, NewTarget);
      }
    });
  }

  console.info('[PLUGIN MATCH] Local preview hot-reload shield active.');
})();
