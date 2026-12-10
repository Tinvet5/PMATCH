(() => {
  const SVG_OPEN = '<svg class="pm-card-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">';
  const SVG_CLOSE = '</svg>';

  const icons = {
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v4M9 21h6"/>',
    drum: '<ellipse cx="12" cy="12" rx="7" ry="3"/><path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5M7 4l5 5M17 4l-5 5"/>',
    guitar: '<path d="M14.3 4.1c1.1-1.1 2.6-1.4 3.6-.4s.7 2.5-.4 3.6l-5.6 5.6c.2 1.5-.2 3.2-1.4 4.4-2 2-5.1 2.2-6.8.5s-1.5-4.8.5-6.8c1.2-1.2 2.9-1.6 4.4-1.4l5.7-5.5Z"/><circle cx="8.8" cy="13.2" r="1.4"/><path d="M14 5l5 5"/>',
    bass: '<path d="M14.7 3.6c1-1 2.4-1.1 3.2-.3.9.9.7 2.2-.3 3.2l-6.4 6.4c.3 1.6-.1 3.3-1.3 4.5-1.9 1.9-4.8 2.1-6.4.5s-1.4-4.5.5-6.4c1.2-1.2 2.9-1.6 4.5-1.3l6.2-6.6Z"/><path d="M15.3 4.6l4.1 4.1M7.2 12.4l3.5 3.5"/>',
    keys: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v8M11 5v8M15 5v8M19 5v8M3 13h18M9 13v6M13 13v6M17 13v6"/>',
    synth: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M6 8h4M14 8h4M7 12v5M10 12v5M13 12v5M16 12v5M19 12v5"/><circle cx="12" cy="8" r="1"/>',
    mixer: '<path d="M6 4v16M12 4v16M18 4v16"/><circle cx="6" cy="9" r="2" fill="currentColor" stroke="none"/><circle cx="12" cy="15" r="2" fill="currentColor" stroke="none"/><circle cx="18" cy="7" r="2" fill="currentColor" stroke="none"/>',
    speaker: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/>',
    headphones: '<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><path d="M4 13h3v7H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 1-2ZM20 13h-3v7h2a2 2 0 0 0 2-2v-3a2 2 0 0 0-1-2Z"/>',
    strings: '<path d="M9 3c-2 2-2 5 0 7l-3 8M15 3c2 2 2 5 0 7l3 8M7 18h10M10 10h4M12 3v18"/>',
    brass: '<path d="M4 15h8c3 0 4-2 4-4V8M16 8h4l-2-3M18 5v6M7 12v6M10 12v6"/><path d="M3 18h9"/>',
    sparkle: '<path d="M12 3l1.4 4.6L18 9l-4.6 1.4L12 15l-1.4-4.6L6 9l4.6-1.4L12 3Z"/><path d="M18.5 14.5l.7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7.7-2.3Z"/>',
    bolt: '<path d="M13.5 2.5 6.5 13h5l-1 8.5L18 10h-5l.5-7.5Z"/>',
    flame: '<path d="M12 3c1.3 3.1-.8 4.3.5 6.2 1.1 1.5 2.5.7 3.2-.7 1.7 2 2.8 4.3 2.3 6.7-.6 3-3.1 5.3-6 5.3s-5.4-2.2-6-5.2c-.6-3 1-5.8 3.5-7.8-.1 2.7.8 4.1 2.1 4.1 1.8 0 2.5-2.7.4-8.6Z"/>',
    link: '<path d="M9.5 14.5 8 16a3.5 3.5 0 1 1-5-5l3-3a3.5 3.5 0 0 1 5 0M14.5 9.5 16 8a3.5 3.5 0 1 1 5 5l-3 3a3.5 3.5 0 0 1-5 0M8.5 12h7"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h3M11 12h9M4 18h8M16 18h4"/><circle cx="16" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="14" cy="18" r="2"/>',
    diamond: '<path d="M7 4h10l4 5-9 11L3 9l4-5Z"/><path d="m7 4 5 16 5-16M3 9h18"/>',
    swirl: '<path d="M20 12a8 8 0 1 1-4.1-7M20 12c0-3-2.2-5-5-5-2.4 0-4 1.5-4 3.5 0 1.8 1.4 3 3 3 1.4 0 2.5-.9 2.5-2"/>',
    brain: '<path d="M9.5 5.5A3 3 0 0 0 4 7a3 3 0 0 0 .7 1.9A3.5 3.5 0 0 0 6 15.5V17a3 3 0 0 0 5 2.2V5.8a2.5 2.5 0 0 0-1.5-.3ZM14.5 5.5A3 3 0 0 1 20 7a3 3 0 0 1-.7 1.9A3.5 3.5 0 0 1 18 15.5V17a3 3 0 0 1-5 2.2V5.8a2.5 2.5 0 0 1 1.5-.3Z"/><path d="M7 10h4M13 14h4"/>',
    waveform: '<path d="M3 12h3l2-6 3 12 3-9 2 6 2-3h3"/>',
    stereo: '<path d="M5 7 2 12l3 5M19 7l3 5-3 5M8 9l-2 3 2 3M16 9l2 3-2 3M11 5v14M13 5v14"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
    tape: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="11" r="3"/><circle cx="16" cy="11" r="3"/><path d="M8 14h8M7 19l2-3h6l2 3"/>',
    delay: '<circle cx="12" cy="12" r="7"/><path d="M12 8v4l3 2M5 5 3 7M19 5l2 2"/><path d="M4 12H2M22 12h-2"/>',
    reverb: '<path d="M3 12c3-6 5-6 8 0s5 6 10 0M3 16c3-4 5-4 8 0s5 4 10 0M3 8c3-4 5-4 8 0s5 4 10 0"/>',
    eq: '<path d="M4 17c2-7 4-10 7-10s4 8 6 8c1.3 0 2.2-1.2 3-3"/><path d="M4 20h16M4 4v16"/>',
    note: '<path d="M9 18V7l9-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="15.5" cy="16" r="2.5"/>',
  };

  const aliases = new Map([
    ['♬','target'], ['◎','target'], ['🎯','target'], ['♪','note'],
    ['🎤','mic'], ['🎙️','mic'], ['🎙','mic'], ['🥁','drum'], ['🎸','guitar'], ['🎹','keys'],
    ['🎛️','mixer'], ['🎛','mixer'], ['🔊','speaker'], ['🎧','headphones'], ['🎻','strings'], ['🎺','brass'],
    ['✨','sparkle'], ['✦','sparkle'], ['⚡','bolt'], ['🔥','flame'], ['🔗','link'], ['🎚️','sliders'], ['🎚','sliders'],
    ['💎','diamond'], ['🌀','swirl'], ['🧠','brain'], ['〽️','waveform'], ['〽','waveform'], ['↔','stereo'], ['↔️','stereo'],
    ['⏱️','clock'], ['⏱','clock'], ['📼','tape'], ['🔁','delay'], ['☁️','reverb'], ['☁','reverb'], ['📈','eq'],
    ['🎸B','bass'], ['🎹S','synth']
  ]);

  const explicitNames = new Set(Object.keys(icons));

  function normalize(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function escapeHTML(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function inferIdeal(text) {
    const t = normalize(text);
    if (/voz|voc|vocal|locucion|podcast|dialog/.test(t)) return 'mic';
    if (/bateria|percusi|caja|bombo|tom\b|drum/.test(t)) return 'drum';
    if (/bajo|bass|808/.test(t)) return 'bass';
    if (/guitarr/.test(t)) return 'guitar';
    if (/piano|teclad|keyboard|keys/.test(t)) return 'keys';
    if (/sintet|synth|pad\b|lead\b/.test(t)) return 'synth';
    if (/cuerda|violin|viola|cello|string/.test(t)) return 'strings';
    if (/metal|brass|tromp|saxo|horn/.test(t)) return 'brass';
    if (/master|mastering|escucha|auricular/.test(t)) return 'headphones';
    if (/mezcla|mix\b|bus\b|produccion|grupo/.test(t)) return 'mixer';
    if (/monitor|speaker|altavoz/.test(t)) return 'speaker';
    return 'target';
  }

  function inferQuality(text) {
    const t = normalize(text);
    if (/ataque|rapido|ultra|transitorio|lookahead|respuesta/.test(t)) return 'bolt';
    if (/satur|armon|valvul|tube|calidez|warm|drive|distors|analog/.test(t)) return 'flame';
    if (/mid.?side|estereo|stereo|ancho|width|imagen/.test(t)) return 'stereo';
    if (/sidechain|link|enlace|paralel|ruteo|routing/.test(t)) return 'link';
    if (/eq|ecual|filtro|frecuencia|banda/.test(t)) return 'eq';
    if (/modul|lfo|envolvente|oscila|movimiento/.test(t)) return 'waveform';
    if (/cinta|tape/.test(t)) return 'tape';
    if (/delay|eco|repet/.test(t)) return 'delay';
    if (/reverb|espacio|room|ambiente/.test(t)) return 'reverb';
    if (/intelig|auto|detect|adapt|dinamic/.test(t)) return 'brain';
    if (/release|tiempo|time|tempo/.test(t)) return 'clock';
    if (/precis|true peak|medicion|meter|fase|limpia|transparen/.test(t)) return 'diamond';
    if (/control|ajuste|parametro|threshold|ratio/.test(t)) return 'sliders';
    if (/creativ|experimental|textura/.test(t)) return 'swirl';
    return 'sparkle';
  }

  function resolve(value, { group = 'ideal', title = '', description = '' } = {}) {
    const raw = String(value || '').trim();
    if (raw && raw !== 'auto') {
      if (explicitNames.has(raw)) return { type: 'svg', key: raw };
      const alias = aliases.get(raw);
      if (alias) return { type: 'svg', key: alias };
      return { type: 'text', value: raw };
    }
    const text = `${title} ${description}`;
    return { type: 'svg', key: group === 'quality' ? inferQuality(text) : inferIdeal(text) };
  }

  function render(value, options = {}) {
    const resolved = resolve(value, options);
    if (resolved.type === 'text') {
      return `<span class="pm-card-icon-fallback" aria-hidden="true">${escapeHTML(resolved.value)}</span>`;
    }
    const body = icons[resolved.key] || icons.sparkle;
    return `${SVG_OPEN}${body}${SVG_CLOSE}`;
  }

  window.PluginMatchIcons = { render, resolve, inferIdeal, inferQuality };
})();
