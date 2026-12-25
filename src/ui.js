// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The symbols are redrawn and changed, 2026, after those in Rocrail's release of December 2014:
// Copyright (C) 2002-2014 Rob Versluis, Rocrail.net, GPL-2.0-or-later
/* global Core, EXAMPLE */
'use strict';
(() => {
  const { Plan, FIELDS, commonFields, plannedChanges, shape, footprint, TURNS, CLOCKWISE, ANTICLOCKWISE } = Core,
    { tr } = I18n;
  const $ = (id) => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs = {}, ...kids) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    n.append(...kids);
    return n;
  };
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };
  const T = 42,
    MARGIN = 40;
  const KINDS = ['tk', 'sw', 'x', 'fb', 'bk', 'sb', 'sg', 'co', 'tx', 'tt', 'seltab', 'dec', 'st'];
  const kindName = (k, n) => tr(`kind.${k}`, { n });
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const count = (k, n) => `${n} ${kindName(k, n)}`;

  // ---------- symbols, drawn in base position on 42-unit tiles: [body, core line, thin line] ----------
  const LEG = {
    WE: ['M0 21H42', 'M13 21H29'],
    NS: ['M21 0V42', 'M21 13V29'],
    ES: ['M49 14L14 49', 'M35 28L28 35'],
    WS: ['M-7 14L28 49', 'M7 28L14 35'],
    NE: ['M14 -7L49 28', 'M28 7L35 14'],
    WE2: ['M0 21H84', 'M11 21H25M59 21H73'],
    UP2: ['M14 49L70 -7', 'M26 37L33 30M51 12L58 5'],
    DN2: ['M14 -7L70 49', 'M26 5L33 12M51 30L58 37'],
    BUF: ['M0 21H34', 'M9 21H24', 'M34 9V33'],
    CON: ['M0 21H24', 'M7 21H17', 'M33 8L25 34M39 8L31 34'],
    CL: ['M-7 28L12 9', 'M4 17L9 12', 'M8 8.500H38M8 2.500H38'],
    CR: ['M-7 14L12 33', 'M4 25L9 30', 'M8 33.500H38M8 39.500H38'],
    DIR: ['M0 21H42', 'M24 16L17 21L24 26'],
    DIRALL: ['M0 21H42', 'M17 17L12 21L17 25M25 17L30 21L25 25'],
    NUM: ['M0 21H8M34 21H42', '', 'M10 11H32V31H10Z'],
    CNUM: ['M-7 14L28 49', '', 'M18 5H38V23H18Z'],
    DEC: ['M0 21H42', 'M13 21H29', 'M9 11H33M9 31H33'],
    SLIPR: ['', '', 'M26 10H37L45 2', 'M39 40L47 32H58'],
    SLIPL: ['', '', 'M39 2L47 10H58', 'M26 32H37L45 40'],
    C90: ['M0 21H21V0', 'M21 13V21H13'],
    DCV: ['M-7 14L28 49M14 -7L49 28', 'M7 28L14 35M28 7L35 14'],
    R1: ['M0 21H42M-5 47L47 -5', 'M6 21H14M28 21H36'],
    L1: ['M0 21H42M-5 -5L47 47', 'M6 21H14M28 21H36'],
  };
  const LEGS = {
    tk: {
      straight: ['WE'],
      curve: ['WS'],
      curve90: ['WS'],
      dcurve: ['WS'],
      buffer: ['BUF'],
      connector: ['CON'],
      concurveleft: ['CL'],
      concurveright: ['CR'],
      dir: ['DIR'],
      dirall: ['DIRALL'],
      tracknr: ['NUM'],
      curvenr: ['CNUM'],
    },
    sw: {
      left: ['WE', 'ES'],
      right: ['WE', 'WS'],
      threeway: ['WE', 'ES', 'NE'],
      twoway: ['ES', 'NE'],
      decoupler: ['DEC'],
      ccrossing: ['UP2', 'DN2'],
      crossing90: ['WE', 'NS'],
    },
  };
  function legs(tag, s) {
    if (s.road && s.type === 'curve90') return ['C90'];
    if (s.road && s.type === 'dcurve') return ['DCV'];
    if (tag === 'fb') return [s.type === 'curve' ? 'WS' : 'WE'];
    if (s.type === 'crossing' || s.type === 'dcrossing')
      return s.raster ? [s.left ? 'L1' : 'R1'] : ['WE2', s.left ? 'DN2' : 'UP2'];
    return (LEGS[tag] || {})[s.type];
  }
  // Single slips keep one of the two links: subleft the lower one, subright the upper one. Rocrail has no road crossing with slips.
  const slips = (s) => {
    if ((s.type !== 'dcrossing' && !(s.motor && !s.road)) || s.raster) return '';
    const l = LEG[s.left ? 'SLIPL' : 'SLIPR'];
    return (s.slips === 'subleft' ? '' : l[2]) + (s.slips === 'subright' ? '' : l[3]);
  };

  // ---------- numbered symbols, signals and outputs. Drawn for this editor, in the sizes that Rocrail uses. ----------
  const rail = (y = 21, w = 42) => [
    svg('path', { class: 'body', d: `M0 ${y}H${w}` }),
    svg('path', { class: 'core', d: `M13 ${y}H29` }),
  ];
  const thin = (d) => svg('path', { class: 'thin', d }),
    boxed = (d) => svg('path', { class: 'box', d }),
    dot = (x, y, r, c = 'lamp') => svg('circle', { class: c, cx: x, cy: y, r });
  const frame = (w, h, label, dashed) => [
    svg('rect', { class: dashed ? 'box custom' : 'box', x: 3, y: 3, width: w - 6, height: h - 6, rx: 2 }),
    boxText(label, w, h, false, 18),
  ];
  const roof = (w, h) => {
    const e = Math.min(w, h) / 2 - 4;
    return [
      boxed(`M4 4H${w - 4}V${h - 4}H4Z`),
      thin(
        w > h
          ? `M4 4L${4 + e} ${h / 2}L4 ${h - 4}M${w - 4} 4L${w - 4 - e} ${h / 2}L${w - 4} ${h - 4}M${4 + e} ${h / 2}H${w - 4 - e}`
          : `M4 4L${w - 4} ${h - 4}M${w - 4} 4L4 ${h - 4}`,
      ),
    ];
  };
  function drawAccessory(s) {
    const n = s.number,
      w = s.w * T,
      h = s.h * T;
    if (n === 1) return [...rail(21), ...rail(63), thin('M10 0V84M32 0V84M4 8L12 32M38 76L30 52')];
    if ([2, 10, 11, 12].includes(n))
      return [
        ...rail(),
        thin(`M10 0V42M32 0V42${n === 10 ? '' : 'M3 3L11 30'}${n === 2 || n === 12 ? 'M39 39L31 12' : ''}`),
      ];
    if (n === 3) return [boxed('M5 5H37V37H5Z'), boxed('M13 13H29V29H13Z')];
    if (n === 4) return [dot(21, 21, 9)];
    if (n === 5) return [...rail(), boxed('M10 10H32V32H10Z'), boxed('M16 16H26V26H16Z')];
    if (n === 6) return [...rail(), thin('M4 4H38V11H4ZM15 4V11M27 4V11M4 31H38V38H4ZM15 31V38M27 31V38')];
    if (n === 20) return [...rail(), boxed('M17 10H25V32H17Z')];
    if (n === 24) return [svg('rect', { class: 'box', x: 12, y: 12, width: 18, height: 18, rx: 6 })];
    if (n === 40) return [svg('path', { class: 'body', d: 'M0 21H20M0 63H20' }), thin(`M2 7H${w - 4}V${h - 7}H2Z`)];
    if (n === 41) return [svg('path', { class: 'body', d: 'M0 21H20' }), thin(`M2 5H${w - 4}V${h - 5}H2Z`)];
    if ([51, 52, 53, 55, 56].includes(n)) return roof(w, h);
    if (n === 54)
      return [
        boxed(`M4 4H${w - 4}V${h - 4}H4Z`),
        dot(24, 24, 14, 'box'),
        dot(58, 24, 14, 'box'),
        boxed('M76 24H116V72H76Z'),
      ];
    return n ? frame(w, h, `#${n}`, s.custom) : frame(w, h, '?', true);
  }
  function drawSignal(s, get) {
    const lights = parseInt(get('aspects'), 10) === 2 ? 2 : 3,
      track = !s.sides[0]
        ? []
        : s.road
          ? ['road-edge', 'road-fill'].map((c) => svg('path', { class: c, d: 'M0 21H42' }))
          : rail();
    if (s.custom) return [...track, ...frame(T, T, get('symbolprefix'), true)];
    if (s.signal === 'blockstate') return [...track, boxed('M6 6H36V36H6Z')];
    const head =
      s.type === 'semaphore'
        ? {
            main: [thin('M36 1V14'), boxed('M12 3H36V10H12Z'), dot(10, 6.5, 5, 'box')],
            distant: [thin('M36 1V14'), boxed('M5 3H36V10H5L10 6.500Z')],
            shunting: [thin('M36 1V14'), boxed('M20 3H36V10H20Z')],
          }
        : {
            main: [
              svg('rect', { class: 'head', x: 4, y: 1, width: lights === 2 ? 24 : 34, height: 13, rx: 6 }),
              ...[10, 21, 32].slice(0, lights).map((x) => dot(x, 7.5, 3.5, 'light')),
            ],
            distant: [
              svg('path', { class: 'head', d: 'M4 1H21L29 8V14H12L4 7Z' }),
              dot(11, 5, 3, 'light'),
              dot(22, 10, 3, 'light'),
            ],
            shunting: [boxed('M8 1H22V14H8Z'), thin('M10 12L20 3')],
          };
    const g = svg('g', track.length && !s.road ? {} : { transform: 'translate(0 13.500)' });
    g.append(...head[s.signal]);
    return [...track, g];
  }
  function drawOutput(s) {
    const n = s.number;
    if (s.custom) return frame(T, T, `#${n}`, true);
    if (n === 1) return [dot(21, 21, 15, 'box'), dot(21, 21, 9, 'box')];
    if (n === 4) return [...rail(), dot(8, 21, 6)];
    if (n === 5) return [...rail(), boxed('M9 11H33V31H9Z'), thin('M0 21H42')];
    if (n === 7) return [boxed('M9 7V35L30 21Z')];
    if (n === 8)
      return [svg('rect', { class: 'box', x: 6, y: 10, width: 30, height: 22, rx: 3 }), dot(21, 21, 7, 'box')];
    return [boxed('M6 6H36V36H6Z'), boxed('M13 13H29V29H13Z')];
  }
  const path = (ls, n) => ls.map((l) => LEG[l][n] || '').join('');

  // ---------- language ----------
  // Fills in the texts of the page. data-t is the text of an element, data-t-title and so on are attributes, data-v is the value {v}.
  // Elements with data-slot keep their place in a sentence: the text has their name in braces.
  function applyTexts() {
    for (const n of document.querySelectorAll('[data-t]')) {
      const text = tr(n.dataset.t, { v: n.dataset.v }),
        slots = new Map([...n.children].filter((c) => c.dataset.slot).map((c) => [c.dataset.slot, c]));
      if (slots.size) n.replaceChildren(...text.split(/\{(\w+)\}/).map((part, k) => (k % 2 ? slots.get(part) : part)));
      else n.textContent = text;
    }
    for (const a of ['title', 'aria-label', 'placeholder'])
      for (const n of document.querySelectorAll(`[data-t-${a}]`)) n.setAttribute(a, tr(n.getAttribute(`data-t-${a}`)));
    document.documentElement.lang = I18n.lang;
    document
      .querySelectorAll('#language button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === I18n.lang)));
  }
  // German is offered once every text is translated. The first visit follows the language of the browser.
  const LANGUAGES = ['en', 'de'].filter((l) => I18n.complete(l));
  let spoken;
  try {
    spoken = localStorage.getItem('layout-editor-language');
  } catch (_) {
    /* not available */
  }
  I18n.lang = LANGUAGES.includes(spoken)
    ? spoken
    : LANGUAGES.includes('de') && /^de\b/i.test(navigator.language || '')
      ? 'de'
      : 'en';
  $('language').hidden = LANGUAGES.length < 2;
  applyTexts();
  // The plan, the selection and the undo history stay as they are.
  function setLanguage(lang) {
    if (lang === I18n.lang) return;
    I18n.lang = lang;
    try {
      localStorage.setItem('layout-editor-language', lang);
    } catch (_) {
      /* not available */
    }
    $('toast').hidden = true;
    $('colours').hidden = true;
    closeMenu();
    applyTexts();
    setTool(null);
    drawPalette();
    useSymbols(files);
    if (!plan) renderFile();
  }
  document.querySelectorAll('#language button').forEach((b) => {
    b.onclick = () => setLanguage(b.dataset.lang);
  });

  // ---------- state ----------
  let files = new Map(),
    plan = null,
    sel = new Set(),
    level = 0,
    view = { x: 0, y: 0, k: 1 },
    nodes = new Map(),
    drag = null,
    space = false,
    tool = null,
    hover = null,
    bg = '#dfe4e0',
    checks = [],
    lighting = false,
    litShown = false;
  const canvas = $('canvas'),
    layer = $('layer');
  const visible = () =>
    plan
      .live()
      .filter((e) => plan.level(e.i) === level)
      .map((e) => e.i);

  // ---------- drawing ----------
  const isDark = (h) => {
    const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    return (v[0] * 299 + v[1] * 587 + v[2] * 114) / 1000 < 120;
  };
  function setBackground(hex) {
    bg = hex;
    const dark = isDark(hex),
      set = (k, v) => document.documentElement.style.setProperty(k, v);
    set('--plan-bg', hex);
    set('--plan-lit', dark ? '#5f6d67' : '#18201d');
    set('--plan-ink', dark ? '#e8edea' : '#18201d');
    set('--plan-box', dark ? '#3a4541' : '#ffffff');
    set('--plan-road', dark ? '#6f7a76' : '#b4bbb7');
    set('--plan-sel', dark ? '#8dbbff' : '#0b57c2');
    set('--plan-sel-fill', dark ? 'rgba(141,187,255,.24)' : 'rgba(11,87,194,.15)');
    document
      .querySelectorAll('#swatches button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hex === hex)));
    try {
      localStorage.setItem('layout-editor-bg', hex);
    } catch (_) {
      /* not available */
    }
  }
  function showIds(on) {
    canvas.classList.toggle('ids', on);
    $('show-ids').setAttribute('aria-pressed', String(on));
    $('track-ids-wrap').hidden = !on;
    try {
      localStorage.setItem('layout-editor-ids', on ? '1' : '');
    } catch (_) {
      /* not available */
    }
  }
  function showTrackIds(on) {
    canvas.classList.toggle('no-track-ids', !on);
    $('track-ids').checked = on;
    try {
      localStorage.setItem('layout-editor-track-ids', on ? '1' : '0');
    } catch (_) {
      /* not available */
    }
  }
  function showLit(on) {
    lighting = on;
    $('light-up').setAttribute('aria-pressed', String(on));
    if (plan) paintSelection();
    try {
      localStorage.setItem('layout-editor-light-up', on ? '1' : '');
    } catch (_) {
      /* not available */
    }
  }
  const toggleIds = () => showIds(!canvas.classList.contains('ids'));
  // What an element is, in words: "level crossing" reads better than "turnout" for accessories.
  const nameOf = (i) => {
    const k = plan.kind(i),
      s = plan.shape(i);
    return s.type === 'traverser'
      ? tr('kind.traverser')
      : s.road
        ? tr(`road.${s.type === 'accessory' ? 'accessory' : k}`)
        : s.type === 'accessory'
          ? tr('kind.accessory')
          : kindName(k, 1);
  };
  function boxText(label, w, h, vertical, big) {
    const long = vertical ? h : w,
      size = Math.min(big || 16, (long - 12) / (Math.max(label.length, 1) * 0.52));
    return svg(
      'text',
      {
        x: w / 2,
        y: h / 2,
        'font-size': Math.max(size, 4),
        ...(vertical ? { transform: `rotate(-90 ${w / 2} ${h / 2})` } : {}),
      },
      label,
    );
  }
  // The ID in small letters at the bottom of the tile. A long one gets two lines, split near the middle where a new word starts.
  function idLabel(id, w, h, track) {
    const mid = Math.ceil(id.length / 2),
      cuts = [...id.matchAll(/[a-z\d](?=[A-Z])|[-_. ]/g)]
        .map((m) => m.index + 1)
        .filter((n) => Math.abs(n - mid) < 4)
        .sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid)),
      cut = cuts[0] || mid;
    const lines = id.length > 9 && w <= T ? [id.slice(0, cut), id.slice(cut)] : [id],
      size = Math.min(lines.length > 1 ? 7.5 : 10, (w - 2) / (Math.max(...lines.map((l) => l.length)) * 0.6));
    return lines.map((l, n) =>
      svg(
        'text',
        { class: track ? 'id track' : 'id', x: w / 2, y: h - 1 - size * (lines.length - n - 0.5), 'font-size': size },
        l,
      ),
    );
  }
  function drawElement(i) {
    const { tag } = plan.els[i],
      b = plan.box(i),
      g = drawSymbol(tag, (a) => plan.get(i, a), plan.ori(i), b, plan.id(i)),
      tint = plan.colour(i);
    if (tint) {
      const dark = isDark(tint),
        set = (k, v) => g.style.setProperty(k, v);
      g.classList.add('tinted');
      g.prepend(svg('rect', { class: 'tint', x: 0, y: 0, width: b.w * T, height: b.h * T, style: `fill: ${tint}` }));
      set('--plan-bg', tint);
      set('--plan-lit', dark ? '#5f6d67' : '#18201d');
      set('--plan-box', tint);
      set('--plan-ink', dark ? '#e8edea' : '#18201d');
      set('--plan-sel', dark ? '#8dbbff' : '#0b57c2');
    }
    if (plan.hidden(i)) g.classList.add('hidden');
    if (plan.get(i, 'blockid')) g.append(svg('circle', { class: 'tag', cx: b.w * T - 6, cy: 6, r: 3.5 }));
    if (plan.id(i) && !['bk', 'sb', 'tt', 'seltab'].includes(tag))
      g.append(...idLabel(plan.id(i), b.w * T, b.h * T, tag === 'tk'));
    g.append(svg('rect', { class: 'hit', x: 0.75, y: 0.75, width: b.w * T - 1.5, height: b.h * T - 1.5, rx: 3 }));
    g.prepend(
      svg(
        'title',
        {},
        `${cap(nameOf(i))} ${plan.id(i)}${plan.get(i, 'blockid') ? '\n' + tr('plan.blockId', { id: plan.get(i, 'blockid') }) : ''}${plan.hidden(i) ? `\n${tr('plan.hidden')}` : ''}`,
      ),
    );
    return g;
  }
  function drawSymbol(tag, get, o, b, name) {
    const s = shape(tag, get),
      w = b.w * T,
      h = b.h * T,
      vertical = TURNS[o] % 2 === 1,
      W = s.w * T,
      H = s.h * T;
    const g = svg('g', { transform: `translate(${b.x * T} ${b.y * T})`, class: s.road ? 'el road' : 'el' }),
      ls = legs(tag, s);
    const turn = {
        north: `translate(0 ${W}) rotate(-90)`,
        east: `translate(${W} ${H}) rotate(180)`,
        south: `translate(${H} 0) rotate(90)`,
      }[o],
      t = svg('g', turn ? { transform: turn } : {});
    const clipped = () => {
      const c = svg('svg', { x: 1, y: 1, width: w - 2, height: h - 2, viewBox: `1 1 ${w - 2} ${h - 2}` });
      c.append(t);
      g.append(c);
    };
    const own = s.svg
      ? [svg('image', { href: files.get(s.svg).href, width: W, height: H, preserveAspectRatio: 'none' })]
      : s.type === 'accessory'
        ? drawAccessory(s)
        : tag === 'sg'
          ? drawSignal(s, get)
          : tag === 'co'
            ? drawOutput(s)
            : null;
    if (own) {
      t.append(...own);
      clipped();
      if (s.signal === 'blockstate' && !s.custom && !s.svg) g.append(boxText('B', T, T, false, 18));
      return g;
    }
    if (tag === 'dec')
      g.append(
        svg('rect', { class: 'box', x: 4, y: 13, width: 34, height: 16 }),
        svg('path', { class: 'thin', d: 'M10 13V6M18 13V6M26 13V6M10 29V36M18 29V36M26 29V36' }),
      );
    else if (tag === 'st')
      g.append(
        svg('rect', { class: 'box', x: 3, y: 6, width: 36, height: 30, rx: 8 }),
        svg('path', { class: 'thin', d: 'M10 21H30M23 14L30 21L23 28' }),
      );
    else if (s.type === 'traverser') {
      t.append(
        svg('rect', { class: 'box', x: 3, y: 3, width: W - 6, height: H - 6 }),
        thin(`M16 6V${H - 6}M${W - 16} 6V${H - 6}`),
        boxed(`M4 ${H / 2 - 11}H${W - 4}V${H / 2 + 11}H4Z`),
        thin(`M4 ${H / 2 - 4}H${W - 4}M4 ${H / 2 + 4}H${W - 4}`),
      );
      clipped();
      g.append(vertical ? boxText(name, w / 2, h, false) : boxText(name, w, h / 2, false));
    } else if (s.box || !ls) {
      if (tag === 'tt')
        g.append(
          svg('circle', { class: 'box', cx: w / 2, cy: h / 2, r: w / 2 - 2 }),
          svg('path', { class: 'thin', d: `M4 ${h / 2 - 5}H${w - 4}M4 ${h / 2 + 5}H${w - 4}` }),
        );
      else if (tag === 'sb')
        g.append(
          svg('path', {
            class: 'box',
            d: vertical
              ? `M3 2H${w - 3}V${h - 16}L${w / 2} ${h - 2}L3 ${h - 16}Z`
              : `M2 3H${w - 16}L${w - 2} ${h / 2}L${w - 16} ${h - 3}H2Z`,
          }),
        );
      else if (s.road) {
        t.append(
          svg('path', { class: 'road-edge', d: `M0 21H${W}` }),
          svg('path', { class: 'road-box', d: `M0 21H${W}` }),
        );
        clipped();
      } else if (s.type === 'picture')
        g.append(svg('rect', { class: 'box custom', x: 2, y: 3, width: w - 4, height: h - 6, rx: 2 }));
      else if (tag !== 'tx') g.append(svg('rect', { class: 'box', x: 2, y: 3, width: w - 4, height: h - 6, rx: 2 }));
      g.append(
        tag === 'tt' && h > T
          ? boxText(name, w, h / 2, false)
          : tag === 'tx'
            ? boxText(get('text') || name, w, h, vertical, 18)
            : boxText(name, w, h, vertical),
      );
    } else {
      if (s.road) {
        // Straight and diagonal road have different widths, so that their edges meet at the side of a tile.
        const parts = ls.map((l) => [LEG[l][0], /^(ES|WS|NE|UP2|DN2|DCV|CNUM|CL|CR)$/.test(l) ? ' slant' : '']);
        for (const c of ['road-edge', 'road-fill'])
          for (const [d, slant] of parts) t.append(svg('path', { class: c + slant, d }));
      } else t.append(svg('path', { class: 'body', d: path(ls, 0) }));
      t.append(
        svg('path', { class: 'thin', d: path(ls, 2) + slips(s) }),
        svg('path', { class: 'core', d: path(ls, 1) }),
      );
      if (tag === 'fb') t.append(dot(s.type === 'curve' ? 12 : 21, s.type === 'curve' ? 30 : 21, 9));
      clipped();
      if (s.type === 'tracknr' || s.type === 'curvenr') {
        const n = boxText(get('tknr') || '', w, h, false, 13),
          [dx, dy] = { west: [7, -7], north: [-7, -7], east: [-7, 7], south: [7, 7] }[o];
        if (s.type === 'curvenr') n.setAttribute('transform', `translate(${dx} ${dy})`);
        g.append(n);
      }
    }
    return g;
  }
  const rank = (i) => ({ bk: 1, sb: 1, tt: 1, seltab: 1, tx: 2 })[plan.els[i].tag] || 0;
  function draw() {
    layer.replaceChildren();
    nodes = new Map();
    for (const i of visible().sort((a, b) => rank(a) - rank(b))) {
      const n = drawElement(i);
      nodes.set(i, n);
      layer.append(n);
    }
    paintSelection();
    drawEdge();
  }
  // The plan starts at column 0, row 0. Shade what lies before it and number the columns and rows.
  function drawEdge() {
    const b = bounds(visible()),
      far = 1e5,
      n = (v) => Math.max(40, Math.ceil(v / T) + 20),
      cols = n(b ? b.x + b.w : 0),
      rows = n(b ? b.y + b.h : 0),
      s = $('sheet');
    s.replaceChildren(
      svg('path', { class: 'off', d: `M${-far} ${-far}H${far}V0H0V${far}H${-far}Z` }),
      svg('path', { class: 'edge', d: `M0 ${far}V0H${far}` }),
    );
    for (let c = 0; c <= cols; c += 5) s.append(svg('text', { x: (c + 0.5) * T, y: -13 }, String(c)));
    for (let r = 0; r <= rows; r += 5) s.append(svg('text', { x: -17, y: (r + 0.5) * T }, String(r)));
  }
  const paintView = () => {
    const t = `translate(${view.x} ${view.y}) scale(${view.k})`;
    layer.setAttribute('transform', t);
    $('sheet').setAttribute('transform', t);
    $('sheet').classList.toggle('far', view.k < 0.45);
    $('ghost').setAttribute('transform', t);
    $('dots').setAttribute('patternTransform', t);
    $('zoom').textContent = `${Math.round(view.k * 100)}%`;
  };
  function paintSelection() {
    nodes.forEach((n, i) => n.classList.toggle('on', sel.has(i)));
    const n = sel.size,
      kinds = byKind([...sel]);
    $('selection').hidden = !n;
    if (n) {
      const [f] = sel;
      $('sel-title').textContent = n === 1 ? plan.id(f) || tr('noId') : tr('selection.count', { n });
      $('sel-detail').textContent = n === 1 ? nameOf(f) : kinds.map(([k, e]) => count(k, e.length)).join(', ');
    }
    paintLit();
  }
  // Shows which elements have the selected block or sensor as Block ID. Only on the screen: the plan does not change.
  function paintLit() {
    const on = lighting && sel.size > 0;
    $('lit-note').hidden = !on;
    if (!on && !litShown) return;
    litShown = on;
    layer.querySelectorAll('.glow').forEach((n) => n.remove());
    const { ids, lit, owners } = on ? plan.lightUp([...sel]) : { ids: [], lit: [], owners: [] },
      shine = new Set([...lit, ...owners]),
      named = new Set(owners);
    nodes.forEach((n, i) => {
      const s = shine.has(i) && plan.shape(i),
        track =
          s &&
          (n.querySelector('.road-fill') ||
            (n.querySelector('.core[d*=M]') &&
              ['tk', 'sw', 'fb', 'sg'].includes(plan.els[i].tag) &&
              s.type !== 'accessory' &&
              s.signal !== 'blockstate' &&
              !s.custom));
      n.classList.toggle('lit', shine.has(i));
      n.classList.toggle('lit-box', shine.has(i) && !track);
      n.classList.toggle('owner', named.has(i) && !sel.has(i));
      // Pieces without a line inside, and the block or sensor that is named, get an outline.
      if (n.matches('.lit-box, .owner')) {
        const h = n.querySelector('.hit'),
          c = h.cloneNode();
        c.setAttribute('class', 'glow');
        h.before(c);
      }
    });
    if (on) $('lit-note').textContent = litText(ids, lit, owners);
  }
  function litText(ids, lit, owners) {
    if (!ids.length) return sel.size === 1 ? tr('lit.none.one') : tr('lit.none.other');
    const n = lit.length,
      one = ids.length === 1,
      titles = new Map(plan.levelList().map((l) => [l.z, l.title]));
    const total = one
      ? n
        ? tr('lit.count', { n, id: ids[0] })
        : tr('lit.count.zero', { id: ids[0] })
      : n
        ? tr('lit.several', { n, ids: ids.length })
        : tr('lit.several.zero', { ids: ids.length });
    const others = [...titles]
      .map(([z, title]) => ({ title, n: z === level ? 0 : lit.filter((i) => plan.level(i) === z).length }))
      .filter((l) => l.n)
      .map((l) => tr('lit.onLevel', { n: l.n, level: l.title }));
    const far = one
      ? owners
          .filter((i) => plan.level(i) !== level)
          .map((i) =>
            tr('lit.elsewhere', { what: `${cap(nameOf(i))} ${plan.id(i)}`, level: titles.get(plan.level(i)) }),
          )
      : [];
    return [
      [total, ...others].join(', '),
      ...far,
      ...(one && n && !owners.length ? [tr('lit.missing', { id: ids[0] })] : []),
    ].join('. ');
  }
  const byKind = (els) => KINDS.map((k) => [k, els.filter((i) => plan.kind(i) === k)]).filter(([, e]) => e.length);
  function select(els) {
    sel = new Set(els);
    $('colours').hidden = true;
    paintSelection();
  }

  // ---------- view ----------
  const size = () => ({ w: canvas.clientWidth, h: canvas.clientHeight });
  function bounds(els) {
    let a = Infinity,
      b = Infinity,
      c = -Infinity,
      d = -Infinity;
    for (const i of els) {
      const q = plan.box(i);
      a = Math.min(a, q.x);
      b = Math.min(b, q.y);
      c = Math.max(c, q.x + q.w);
      d = Math.max(d, q.y + q.h);
    }
    return a === Infinity ? null : { x: a * T, y: b * T, w: (c - a) * T, h: (d - b) * T };
  }
  const panelEnd = () => {
    const p = $('selection');
    return p.hidden ? 0 : p.offsetTop + p.offsetHeight;
  };
  function fit(els = visible(), max = 2) {
    const b = bounds(els),
      { w, h } = size();
    if (!b) {
      view = { x: MARGIN, y: MARGIN, k: 1 };
      paintView();
      return;
    }
    // Room for the bar below and for the selection panel above, which can have two rows.
    const k = Math.min(
      max,
      Math.max(
        0.05,
        Math.min((w - 2 * MARGIN) / b.w, (h - Math.min(h * 0.6, Math.max(170, 2 * panelEnd() + 16))) / b.h),
      ),
    );
    view = { k, x: (w - b.w * k) / 2 - b.x * k, y: (h - b.h * k) / 2 - b.y * k };
    paintView();
  }
  function zoomAt(k, x, y) {
    k = Math.min(6, Math.max(0.05, k));
    view = { k, x: x - ((x - view.x) * k) / view.k, y: y - ((y - view.y) * k) / view.k };
    paintView();
  }
  const zoomBy = (f) => {
    const { w, h } = size();
    zoomAt(view.k * f, w / 2, h / 2);
  };
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const toTiles = (p) => ({ x: (p.x - view.x) / view.k / T, y: (p.y - view.y) / view.k / T });
  function hit(p) {
    const t = toTiles(p);
    return visible()
      .sort((a, b) => rank(a) - rank(b))
      .reverse()
      .find((i) => {
        const b = plan.box(i);
        return t.x >= b.x && t.x < b.x + b.w && t.y >= b.y && t.y < b.y + b.h;
      });
  }

  // ---------- mouse ----------
  canvas.addEventListener('pointerdown', (e) => {
    closeMenu();
    $('colours').hidden = true;
    if (!plan || e.button === 2) return;
    hover = null;
    if (e.button === 1) e.preventDefault();
    const p = point(e),
      on = hit(p),
      pan = e.button === 1 || space,
      plain = !e.shiftKey && !e.ctrlKey && !e.metaKey;
    drag = {
      pan,
      build: !pan && !!tool,
      move: !pan && !tool && plain && on !== undefined && sel.has(on),
      id: e.pointerId,
      x0: p.x,
      y0: p.y,
      x1: p.x,
      y1: p.y,
      vx: view.x,
      vy: view.y,
    };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.toggle('panning', drag.pan);
    canvas.focus({ preventScroll: true });
    if (drag.build) paintGhost();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!plan) return;
    if (!drag) {
      const p = point(e);
      hover = p;
      if (tool) paintGhost();
      else {
        const i = hit(p);
        canvas.classList.toggle('grab-sel', i !== undefined && sel.has(i));
      }
      return;
    }
    if (e.pointerId !== drag.id) return;
    const p = point(e);
    drag.x1 = p.x;
    drag.y1 = p.y;
    if (drag.pan) {
      view.x = drag.vx + p.x - drag.x0;
      view.y = drag.vy + p.y - drag.y0;
      paintView();
      return;
    }
    if (drag.build || drag.move) {
      paintGhost();
      return;
    }
    const m = $('marquee');
    m.hidden = Math.hypot(p.x - drag.x0, p.y - drag.y0) < 5;
    Object.assign(m.style, {
      left: `${Math.min(drag.x0, p.x)}px`,
      top: `${Math.min(drag.y0, p.y)}px`,
      width: `${Math.abs(p.x - drag.x0)}px`,
      height: `${Math.abs(p.y - drag.y0)}px`,
    });
  });
  const endDrag = () => {
    drag = null;
    $('marquee').hidden = true;
    canvas.classList.remove('panning');
    $('ghost').replaceChildren();
    layer.classList.remove('moving');
    markBlockers([]);
    if (!tool) $('grid').style.display = 'none';
  };
  canvas.addEventListener('pointerleave', () => {
    if (!drag) {
      hover = null;
      $('ghost').replaceChildren();
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag,
      add = e.shiftKey || e.ctrlKey || e.metaKey;
    if (d.build) {
      const items = buildItems();
      endDrag();
      hover = point(e);
      build(items);
      return;
    }
    const by = d.move ? moveBy() : null;
    endDrag();
    if (d.pan) return;
    if (by && (by.dx || by.dy)) {
      moveSelection(by.dx, by.dy);
      return;
    }
    if (Math.hypot(d.x1 - d.x0, d.y1 - d.y0) < 5) {
      const i = hit({ x: d.x0, y: d.y0 });
      if (i === undefined) {
        if (!add) select([]);
        return;
      }
      if (!add) select([i]);
      else {
        const n = new Set(sel);
        if (!n.delete(i)) n.add(i);
        select(n);
      }
      return;
    }
    const a = toTiles({ x: Math.min(d.x0, d.x1), y: Math.min(d.y0, d.y1) }),
      b = toTiles({ x: Math.max(d.x0, d.x1), y: Math.max(d.y0, d.y1) });
    const inside = visible().filter((i) => {
      const q = plan.box(i);
      return q.x < b.x && q.x + q.w > a.x && q.y < b.y && q.y + q.h > a.y;
    });
    select(add ? [...sel, ...inside] : inside);
  });
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('dblclick', (e) => {
    if (plan && !tool && hit(point(e)) !== undefined && sel.size) openProperties();
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!plan) return;
      e.preventDefault();
      closeMenu();
      const p = point(e);
      zoomAt(view.k * Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0015), p.x, p.y);
    },
    { passive: false },
  );
  canvas.addEventListener('contextmenu', (e) => {
    if (!plan) return;
    e.preventDefault();
    endDrag();
    if (tool) {
      setTool(null);
      return;
    }
    const p = e.clientX || e.clientY ? point(e) : { x: size().w / 2, y: size().h / 2 },
      i = hit(p);
    if (i !== undefined && !sel.has(i)) select([i]);
    openMenu(p, i !== undefined);
  });

  // ---------- context menu ----------
  function openMenu(p, onElement) {
    const kinds = byKind([...sel]),
      items = onElement
        ? [
            [tr('menu.properties'), tr('key.enter'), () => openProperties()],
            ...(kinds.length > 1
              ? kinds.map(([k, e]) => [tr('menu.only', { kinds: kindName(k, 2) }), String(e.length), () => select(e)])
              : [
                  [
                    tr('menu.allKind', { kinds: kindName(kinds[0][0], 2) }),
                    '',
                    () => select(visible().filter((i) => plan.kind(i) === kinds[0][0])),
                  ],
                ]),
            [tr('menu.rotate'), 'R', () => turn(true)],
            [tr('menu.rotateBack'), tr('key.shiftR'), () => turn(false)],
            [tr('menu.colour'), '', () => openColours()],
            [tr('menu.delete'), tr('key.delete'), () => removeSelection()],
            [tr('menu.invert'), '', () => select(visible().filter((i) => !sel.has(i)))],
            [tr('menu.clear'), tr('key.esc'), () => select([])],
          ]
        : [
            [tr('menu.addColumns'), '', () => addSpace(5, 0)],
            [tr('menu.addRows'), '', () => addSpace(0, 5)],
            [tr('menu.all'), tr('key.ctrlA'), () => select(visible())],
            [tr('menu.fit'), 'F', () => fit()],
            [
              isDark(bg) ? tr('menu.light') : tr('menu.dark'),
              '',
              () => setBackground(isDark(bg) ? '#dfe4e0' : '#2b3431'),
            ],
          ];
    const m = $('menu');
    m.replaceChildren(
      ...items.map(([t, hint, go]) => {
        const b = el(
          'button',
          { type: 'button' },
          el('span', { textContent: t }),
          el('span', { className: 'hint', textContent: hint }),
        );
        b.setAttribute('role', 'menuitem');
        b.onclick = () => {
          closeMenu();
          canvas.focus({ preventScroll: true });
          go();
        };
        return b;
      }),
    );
    m.hidden = false;
    const { w, h } = size();
    m.style.left = `${Math.max(8, Math.min(p.x, w - m.offsetWidth - 8))}px`;
    m.style.top = `${Math.max(8, Math.min(p.y, h - m.offsetHeight - 8))}px`;
    m.firstChild.focus({ preventScroll: true });
  }
  const closeMenu = () => {
    $('menu').hidden = true;
  };
  $('menu').addEventListener('keydown', (e) => {
    const b = [...$('menu').children],
      n = b.indexOf(document.activeElement),
      s = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (s) {
      e.preventDefault();
      b[(n + s + b.length) % b.length].focus();
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (!$('menu').contains(e.target) && e.target !== canvas) closeMenu();
  });

  // ---------- keyboard ----------
  document.addEventListener('keydown', (e) => {
    if (!plan || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(),
      ctrl = e.ctrlKey || e.metaKey,
      onButton = e.target.tagName === 'BUTTON';
    if (ctrl && k === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (ctrl && k === 'y') {
      e.preventDefault();
      redo();
    } else if (ctrl && k === 'a') {
      e.preventDefault();
      select(visible());
    } else if (ctrl && k === 'f') {
      e.preventDefault();
      $('find').focus();
      $('find').select();
    } else if (ctrl || e.altKey) return;
    else if (k === 'r') {
      e.preventDefault();
      if (tool) {
        tool.ori = (e.shiftKey ? ANTICLOCKWISE : CLOCKWISE)[tool.ori];
        tool.button.dataset.ori = tool.ori;
        paintGhost();
      } else turn(!e.shiftKey);
    } else if ((k === 'delete' || k === 'backspace') && sel.size) {
      e.preventDefault();
      removeSelection();
    } else if (/^arrow/.test(k) && sel.size && e.target === canvas) {
      e.preventDefault();
      const [dx, dy] = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      moveSelection(dx, dy);
    } else if (k === ' ' && !onButton) {
      e.preventDefault();
      space = true;
      canvas.classList.add('pan');
    } else if (k === 'escape') {
      if (!$('menu').hidden) {
        closeMenu();
        canvas.focus({ preventScroll: true });
      } else if (drag) endDrag();
      else if (tool) setTool(null);
      else select([]);
    } else if (k === 'enter' && !onButton && sel.size) {
      e.preventDefault();
      openProperties();
    } else if (k === 'f') fit();
    else if (k === 'i') toggleIds();
    else if (k === '+' || k === '=') zoomBy(1.2);
    else if (k === '-') zoomBy(1 / 1.2);
  });
  const stopPan = () => {
    space = false;
    canvas.classList.remove('pan');
  };
  document.addEventListener('keyup', (e) => {
    if (e.key === ' ') stopPan();
  });
  window.addEventListener('blur', stopPan);

  // ---------- building ----------
  const BLANK =
    '<?xml version="1.0" encoding="UTF-8"?>\n<plan title="New plan">\n  <zlevel title="Level 0"/>\n  <tklist>\n  </tklist>\n</plan>\n';
  // The names are in lang/: group.track, piece.track.straight.
  const PALETTE = [
    [
      'track',
      [
        ['track.straight', 'tk', { type: 'straight' }],
        ['track.curve', 'tk', { type: 'curve' }],
        ['track.bufferStop', 'tk', { type: 'buffer' }],
        ['track.oneWay', 'tk', { type: 'dir' }],
        ['track.connector', 'tk', { type: 'connector' }],
        ['track.trackNumber', 'tk', { type: 'tracknr', tknr: '1' }],
        ['track.curvedLinkLeft', 'tk', { type: 'concurveleft' }],
        ['track.curvedLinkRight', 'tk', { type: 'concurveright' }],
      ],
    ],
    [
      'turnouts',
      [
        ['turnouts.left', 'sw', { type: 'left' }],
        ['turnouts.right', 'sw', { type: 'right' }],
        ['turnouts.threeWay', 'sw', { type: 'threeway' }],
        ['turnouts.y', 'sw', { type: 'twoway' }],
        ['turnouts.decoupler', 'sw', { type: 'decoupler' }],
      ],
    ],
    [
      'crossings',
      [
        ['crossings.left', 'sw', { type: 'crossing', dir: 'true', rectcrossing: 'false' }],
        ['crossings.right', 'sw', { type: 'crossing', dir: 'false', rectcrossing: 'false' }],
        ['crossings.doubleSlipLeft', 'sw', { type: 'dcrossing', dir: 'true' }],
        ['crossings.doubleSlipRight', 'sw', { type: 'dcrossing', dir: 'false' }],
        ['crossings.singleSlipLeftUpper', 'sw', { type: 'dcrossing', dir: 'true', subtype: 'subright' }],
        ['crossings.singleSlipLeftLower', 'sw', { type: 'dcrossing', dir: 'true', subtype: 'subleft' }],
        ['crossings.singleSlipRightUpper', 'sw', { type: 'dcrossing', dir: 'false', subtype: 'subright' }],
        ['crossings.singleSlipRightLower', 'sw', { type: 'dcrossing', dir: 'false', subtype: 'subleft' }],
        ['crossings.centre', 'sw', { type: 'ccrossing' }],
        ['crossings.degrees90', 'sw', { type: 'crossing', rectcrossing: 'true' }],
      ],
    ],
    [
      'blocksAndSensors',
      [
        ['blocksAndSensors.block', 'bk', {}],
        ['blocksAndSensors.smallBlock', 'bk', { smallsymbol: 'true' }],
        ['blocksAndSensors.sensor', 'fb', {}],
        ['blocksAndSensors.curvedSensor', 'fb', { curve: 'true' }],
        ['blocksAndSensors.sensorNoTrack', 'fb', { accnr: '4' }],
        ['blocksAndSensors.sensorSymbol6', 'fb', { accnr: '6' }],
        ['blocksAndSensors.stagingBlock', 'sb', {}],
        ['blocksAndSensors.smallStagingBlock', 'sb', { smallsymbol: 'true' }],
        ['blocksAndSensors.text', 'tx', { text: 'Text', cx: '3', cy: '1' }],
      ],
    ],
    [
      'signals',
      [
        ['signals.main', 'sg', { type: 'light', signal: 'main' }],
        ['signals.mainTwoLights', 'sg', { type: 'light', signal: 'main', aspects: '2' }],
        ['signals.distant', 'sg', { type: 'light', signal: 'distant' }],
        ['signals.shunting', 'sg', { type: 'light', signal: 'shunting' }],
        ['signals.blockState', 'sg', { type: 'light', signal: 'blockstate' }],
        ['signals.semaphore', 'sg', { type: 'semaphore', signal: 'main' }],
        ['signals.semaphoreTwoPositions', 'sg', { type: 'semaphore', signal: 'main', aspects: '2' }],
        ['signals.semaphoreDistant', 'sg', { type: 'semaphore', signal: 'distant' }],
        ['signals.semaphoreShunting', 'sg', { type: 'semaphore', signal: 'shunting' }],
      ],
      true,
    ],
    [
      'road',
      [
        ['road.straight', 'tk', { type: 'straight', road: 'true' }],
        ['road.curve', 'tk', { type: 'curve', road: 'true' }],
        ['road.oneWay', 'tk', { type: 'dir', road: 'true' }],
        ['road.left', 'sw', { type: 'left', road: 'true' }],
        ['road.right', 'sw', { type: 'right', road: 'true' }],
        ['road.threeWay', 'sw', { type: 'threeway', road: 'true' }],
        ['road.y', 'sw', { type: 'twoway', road: 'true' }],
        ['road.crossroads', 'sw', { type: 'crossing', rectcrossing: 'true', road: 'true' }],
        ['road.diagonal', 'sw', { type: 'ccrossing', road: 'true' }],
        ['road.sensor', 'fb', { road: 'true' }],
        ['road.curvedSensor', 'fb', { curve: 'true', road: 'true' }],
        ['road.signal', 'sg', { type: 'light', signal: 'main', road: 'true' }],
        ['road.dwarfSignal', 'sg', { type: 'light', signal: 'main', road: 'true', dwarf: 'true' }],
        ['road.block', 'bk', { road: 'true' }],
        ['road.smallBlock', 'bk', { smallsymbol: 'true', road: 'true' }],
      ],
      true,
    ],
    [
      'levelCrossings',
      [
        ['levelCrossings.plain', 'sw', { type: 'accessory', accnr: '10' }],
        ['levelCrossings.oneBarrier', 'sw', { type: 'accessory', accnr: '11' }],
        ['levelCrossings.twoBarriers', 'sw', { type: 'accessory', accnr: '12' }],
      ],
      true,
    ],
    [
      'buildings',
      [
        ['buildings.size4x2', 'sw', { type: 'accessory', accnr: '51' }],
        ['buildings.size4x1', 'sw', { type: 'accessory', accnr: '52' }],
        ['buildings.size2x2', 'sw', { type: 'accessory', accnr: '53' }],
        ['buildings.size1x1', 'sw', { type: 'accessory', accnr: '55' }],
        ['buildings.factory', 'sw', { type: 'accessory', accnr: '54' }],
        ['buildings.shedOneTrack', 'sw', { type: 'accessory', accnr: '41' }],
        ['buildings.shedTwoTracks', 'sw', { type: 'accessory', accnr: '40' }],
      ],
      true,
    ],
    [
      'outputs',
      [
        ['outputs.button', 'co', { svgtype: '0' }],
        ['outputs.roundButton', 'co', { svgtype: '1' }],
        ['outputs.onTrack', 'co', { svgtype: '4' }],
        ['outputs.trackLight', 'co', { svgtype: '5' }],
        ['outputs.play', 'co', { svgtype: '7' }],
        ['outputs.camera', 'co', { svgtype: '8' }],
      ],
      true,
    ],
    [
      'yards',
      [
        ['yards.turntable', 'tt', {}],
        ['yards.traverser', 'tt', { traverser: 'true' }],
        ['yards.selectionTable', 'seltab', {}],
        ['yards.decoder', 'dec', { show: 'true' }],
      ],
      true,
    ],
  ];
  // The texts are in lang/: legend.drag is the key, legend.drag.does what it does.
  const LEGENDS = {
    select: ['drag', 'move', 'add', 'rotate', 'view', 'zoom', 'menu', 'ids', 'find'],
    build: ['place', 'rotate', 'view', 'zoom', 'back'],
  };
  function setTool(t) {
    tool = t ? { tag: t.tag, attrs: t.attrs, button: t.button, ori: t.button.dataset.ori || 'west' } : null;
    document
      .querySelectorAll('#palette button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b === tool?.button)));
    canvas.classList.toggle('building', !!tool);
    canvas.classList.remove('grab-sel');
    $('ghost').replaceChildren();
    if (tool) select([]);
    $('grid').style.display = tool ? '' : 'none';
    const rows = [...LEGENDS[tool ? 'build' : 'select']];
    if (tool && tool.tag === 'tk' && tool.attrs.type === 'straight') rows.splice(1, 0, 'line');
    $('legend').replaceChildren(
      ...rows.map((k) => el('span', {}, el('b', { textContent: tr(`legend.${k}`) }), `: ${tr(`legend.${k}.does`)}`)),
    );
  }
  function pieces(items) {
    const box = el('div', { className: 'tools' });
    for (const [key, tag, attrs, own] of items) {
      const name = own || tr(`piece.${key}`),
        f = footprint(
          shape(tag, (a) => attrs[a]),
          'west',
        ),
        b = el('button', { type: 'button', title: tr('piece.tip', { name }) }),
        pic = svg('svg', {
          viewBox: `0 0 ${f.w * T} ${f.h * T}`,
          'aria-hidden': 'true',
          style: `aspect-ratio: ${f.w} / ${f.h}`,
        });
      pic.append(
        drawSymbol(
          tag,
          (a) => attrs[a],
          'west',
          { x: 0, y: 0, ...f },
          tag === 'tx' ? '' : tag === 'bk' || tag === 'sb' ? 'bk' : '',
        ),
      );
      b.append(el('span', { className: 'pic' }, pic), el('span', { textContent: name }));
      b.onclick = () => {
        setTool(tool?.button === b ? null : { tag, attrs, button: b });
        canvas.focus({ preventScroll: true });
      };
      box.append(b);
    }
    return box;
  }
  const groups = PALETTE.map(([key, items, closed]) => {
    const box = el('details', { open: !closed });
    $('palette').append(box);
    return { key, items, box };
  });
  function drawPalette() {
    for (const { key, items, box } of groups)
      box.replaceChildren(el('summary', { textContent: tr(`group.${key}`) }), pieces(items));
  }
  drawPalette();

  // ---------- the user's own SVG symbols ----------
  // Shown as images, so nothing inside them can run. Kept in this browser only.
  const SYMBOL = /^(accessory-\d+|button-\d+|.*signalaspect-0)(-off|-on)?\.svg$/i,
    STORE = 'layout-editor-symbols';
  function readSymbol(text) {
    const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    if (root.localName !== 'svg' || root.querySelector('parsererror')) return null;
    const view = (root.getAttribute('viewBox') || '')
        .trim()
        .split(/[\s,]+/)
        .map(Number),
      px = (a, n) => {
        const v = root.getAttribute(a) || '';
        return /^[\d.]+(px)?$/.test(v) ? parseFloat(v) : view[n];
      },
      pw = px('width', 2),
      ph = px('height', 3);
    const w = Math.ceil(pw / 32 - 0.05),
      h = Math.ceil(ph / 32 - 0.05);
    if (!(w >= 1 && h >= 1 && w <= 32 && h <= 32)) return null;
    // Without a namespace a browser does not draw the file. Without a viewBox it would not scale.
    if (!root.namespaceURI) text = text.replace(/<svg\b/i, `<svg xmlns="${NS}"`);
    if (!(view.length === 4)) text = text.replace(/<svg\b/i, `<svg viewBox="0 0 ${w * 32} ${h * 32}"`);
    return { w, h, href: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}` };
  }
  function useSymbols(map) {
    files = map;
    Core.setSymbols(new Map([...map].map(([k, { w, h }]) => [k, { w, h }])));
    if (tool) setTool(null);
    const box = $('own'),
      open = el('button', {
        type: 'button',
        id: 'own-open',
        textContent: map.size ? tr('own.another') : tr('own.choose'),
      }),
      row = el(
        'div',
        { className: 'own' },
        el('p', { textContent: map.size ? tr('own.count', { n: map.size }) : tr('own.intro') }),
        open,
      );
    open.onclick = () => $('folder').click();
    if (map.size) {
      const x = el('button', { type: 'button', id: 'own-remove', textContent: tr('own.stop') });
      x.onclick = () => {
        try {
          localStorage.removeItem(STORE);
        } catch (_) {
          /* not available */
        }
        useSymbols(new Map());
      };
      row.append(x);
    }
    const nr = (k) => parseInt(k.split('-')[1], 10),
      usable = [...map.keys()]
        .filter((k) => /^(accessory|button)-/.test(k))
        .sort((a, b) => a.split('-')[0].localeCompare(b.split('-')[0]) || nr(a) - nr(b));
    box.replaceChildren(
      el('summary', { textContent: tr('own.title') }),
      row,
      pieces(
        usable.map((k) =>
          k[0] === 'a'
            ? ['', 'sw', { type: 'accessory', accnr: String(nr(k)) }, tr('own.accessory', { number: nr(k) })]
            : ['', 'co', { svgtype: String(nr(k)) }, tr('own.output', { number: nr(k) })],
        ),
      ),
    );
    if (plan) refresh();
  }
  async function loadSymbols(list) {
    // When a name appears twice the first folder wins. The plain themes come before the dynamic ones.
    const found = [...list].filter((f) => SYMBOL.test(f.name) && f.size < 200000),
      place = (f) => f.webkitRelativePath || f.name,
      state = (f) => (/-off\./i.test(f.name) ? 0 : /-on\./i.test(f.name) ? 2 : 1),
      map = new Map();
    let bad = 0;
    found.sort(
      (a, b) =>
        state(a) - state(b) ||
        /dynthemes/i.test(place(a)) - /dynthemes/i.test(place(b)) ||
        place(a).localeCompare(place(b)),
    );
    for (const f of found) {
      const name = f.name.replace(/(-off|-on)?\.svg$/i, ''),
        key = /signalaspect/i.test(name) ? name : name.toLowerCase();
      if (map.has(key)) continue;
      const s = readSymbol(await f.text());
      if (s) map.set(key, s);
      else bad++;
    }
    if (!map.size) {
      say(tr('own.noneFound'), true);
      return;
    }
    let kept = true;
    try {
      localStorage.setItem(STORE, JSON.stringify([...map]));
    } catch (_) {
      kept = false;
    }
    useSymbols(map);
    $('own').open = true;
    say(
      [tr(bad ? 'own.loadedSome' : 'own.loaded', { n: map.size, bad }), ...(kept ? [] : [tr('own.notKept')])].join(
        '. ',
      ),
    );
  }
  $('folder').onchange = (e) => {
    loadSymbols(e.target.files);
    e.target.value = '';
  };
  $('palette').append(el('details', { id: 'own' }));
  let remembered = [];
  try {
    remembered = JSON.parse(localStorage.getItem(STORE) || '[]').filter(
      ([k, s]) => typeof k === 'string' && s.w >= 1 && s.h >= 1 && /^data:image\/svg\+xml/.test(s.href),
    );
  } catch (_) {
    /* nothing usable */
  }
  useSymbols(new Map(remembered));

  const cell = (p) => {
    const t = toTiles(p);
    return { x: Math.floor(t.x), y: Math.floor(t.y) };
  };
  // What the current tool would place: one element, or a line of straight track while dragging.
  function buildItems() {
    if (!tool) return [];
    const p = drag?.build ? { x: drag.x1, y: drag.y1 } : hover;
    if (!p) return [];
    const c = cell(p),
      one = (x, y, ori = tool.ori) => ({
        tag: tool.tag,
        attrs: { ...tool.attrs, x, y, z: level, ...(ori === 'west' ? {} : { ori }) },
      });
    if (!drag?.build || tool.tag !== 'tk' || tool.attrs.type !== 'straight') return [one(c.x, c.y)];
    const a = cell({ x: drag.x0, y: drag.y0 }),
      dx = c.x - a.x,
      dy = c.y - a.y,
      n = Math.min(500, Math.max(Math.abs(dx), Math.abs(dy)));
    if (!n) return [one(a.x, a.y)];
    const across = Math.abs(dx) >= Math.abs(dy);
    return Array.from({ length: n + 1 }, (_, i) =>
      across ? one(a.x + i * Math.sign(dx), a.y, 'west') : one(a.x, a.y + i * Math.sign(dy), 'north'),
    );
  }
  function moveBy() {
    const k = T * view.k;
    return plan.withinPlan([...sel], Math.round((drag.x1 - drag.x0) / k), Math.round((drag.y1 - drag.y0) / k));
  }
  function paintGhost() {
    const g = $('ghost');
    g.replaceChildren();
    layer.classList.toggle('moving', !!drag?.move);
    if (drag?.move) {
      const { dx, dy } = moveBy(),
        els = [...sel],
        { blockers } = plan.obstacles(plan.moved(els, dx, dy));
      g.setAttribute('class', blockers.length ? 'bad' : '');
      $('grid').style.display = '';
      markBlockers(blockers);
      const m = svg('g', { transform: `translate(${dx * T} ${dy * T})` });
      for (const i of els) if (nodes.has(i)) m.append(nodes.get(i).cloneNode(true));
      g.append(m);
      return;
    }
    const map = plan.occupied(level);
    g.setAttribute('class', '');
    for (const { tag, attrs } of buildItems()) {
      const get = (a) => attrs[a],
        o = attrs.ori || 'west',
        f = footprint(shape(tag, get), o),
        n = drawSymbol(
          tag,
          get,
          o,
          { x: attrs.x, y: attrs.y, ...f },
          tag === 'bk' || tag === 'sb' ? tr('plan.newBlock') : '',
        );
      n.append(svg('rect', { class: 'hit', x: 0.75, y: 0.75, width: f.w * T - 1.5, height: f.h * T - 1.5, rx: 3 }));
      n.classList.add('on');
      if (!plan.landing(tag, attrs, map).ok) n.classList.add('bad');
      g.append(n);
    }
  }
  function build(items) {
    if (!items.length) return;
    const n = plan.place(items);
    if (!n) {
      say(items.every((x) => x.attrs.x < 0 || x.attrs.y < 0) ? tr('place.edge') : tr('place.noRoom'), true);
      paintGhost();
      return;
    }
    const added = plan.lastAdded;
    refresh();
    if (tool.tag === 'tx') {
      setTool(null);
      select(added);
      openProperties('f-text');
    } else paintGhost();
  }
  const markBlockers = (els) => {
    const s = new Set(els);
    nodes.forEach((n, i) => n.classList.toggle('blocks', s.has(i)));
  };
  const nameList = (els) =>
    tr(els.length > 3 ? 'place.blockedMore' : 'place.blocked', {
      n: els.length,
      more: els.length - 3,
      ids: els
        .slice(0, 3)
        .map((i) => plan.id(i))
        .join(', '),
    });
  function moveSelection(wx, wy) {
    const els = [...sel],
      { dx, dy } = plan.withinPlan(els, wx, wy);
    if (!dx && !dy) {
      say(tr('place.edge'), true);
      return;
    }
    if (plan.move(els, dx, dy)) refresh();
    else say(nameList(plan.obstacles(plan.moved(els, dx, dy)).blockers), true);
  }
  function turn(clockwise) {
    if (!sel.size) return;
    if (plan.rotate([...sel], clockwise)) refresh();
    else say(tr('rotate.noRoom'), true);
  }
  function addSpace(dx, dy) {
    const els = visible();
    if (els.length) {
      plan.move(els, dx, dy);
      refresh();
      say(tr(dx ? 'space.columns' : 'space.rows', { n: dx || dy }));
    }
  }
  function removeSelection() {
    const els = [...sel],
      used = els.filter(
        (i) => (plan.els[i].tag !== 'st' && plan.mentions(i)) || plan.blockIdUsers(i).some((u) => !sel.has(u)),
      );
    if (used.length && !confirm(tr('delete.used', { n: used.length, id: plan.id(used[0]) }))) return;
    const n = plan.remove(els),
      routes = els.some((i) => plan.els[i].tag === 'st');
    refresh();
    say([tr('delete.done', { n }), ...(routes ? [tr('delete.routes')] : [])].join('. '));
  }

  // ---------- properties ----------
  let tab = 'all',
    form = {},
    newId = null;
  const targets = () => [...sel].filter((i) => tab === 'all' || plan.kind(i) === tab);
  function openProperties(focus) {
    tab = 'all';
    form = {};
    renderProperties();
    if (!$('properties').open) $('properties').showModal();
    const f = (focus && $(focus)) || $('fields').querySelector('input:enabled, select') || $('apply');
    f.focus();
    if (focus) f.select();
  }
  function renderProperties() {
    const kinds = byKind([...sel]),
      els = targets(),
      one = els.length === 1 && sel.size === 1,
      i0 = els[0];
    newId = null;
    $('p-title').textContent = one ? plan.id(i0) || tr('noId') : tr('props.title', { n: els.length });
    const b = plan.box(i0);
    $('p-sub').textContent = one
      ? tr('props.position', {
          what: `${cap(nameOf(i0))}${['tk', 'sw', 'x'].includes(plan.kind(i0)) && plan.shape(i0).type !== 'accessory' ? ` (${tr(`type.${plan.shape(i0).type}`)})` : ''}`,
          x: b.x,
          y: b.y,
          facing: tr(`facing.${plan.ori(i0)}`),
        })
      : tr('props.shared');
    $('tabs').hidden = kinds.length < 2;
    $('tabs').replaceChildren(
      ...[
        ['all', tr('props.all', { n: sel.size })],
        ...kinds.map(([k, e]) => [k, `${cap(kindName(k, 2))} (${e.length})`]),
      ].map(([k, t]) => {
        const x = el('button', { type: 'button', textContent: t });
        x.setAttribute('aria-pressed', String(k === tab));
        x.onclick = () => {
          tab = k;
          form = {};
          renderProperties();
          [...$('tabs').children].find((c) => c.textContent === t).focus();
        };
        return x;
      }),
    );
    const fields = commonFields(plan, els);
    $('fields').replaceChildren(...(one ? [idField(i0)] : []), ...fields.map((a) => field(a, els)));
    if (!fields.length) $('fields').append(el('p', { textContent: tr('props.noneShared') }));
    $('raw').hidden = !one;
    if (one)
      $('raw-list').replaceChildren(
        ...[...plan.els[i0].attrs.keys()].map((a) =>
          el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: plan.get(i0, a) || tr('empty') })),
        ),
      );
    updatePlanned();
  }
  // The IDs to choose from, under the input. Browsers draw their own list too differently: Firefox leaves out the IDs.
  function refList(input) {
    const list = el('ul', { className: 'choices', id: `${input.id}-list`, hidden: true }),
      all = plan.references().sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
    let at = -1;
    for (const [k, v] of Object.entries({
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': 'false',
      'aria-controls': list.id,
    }))
      input.setAttribute(k, v);
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', tr('props.refs'));
    const close = () => {
      list.hidden = true;
      at = -1;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    };
    const pick = (id) => {
      input.value = id;
      close();
      input.dispatchEvent(new Event('input'));
      close();
    };
    const mark = (n) => {
      at = n;
      [...list.children].forEach((o, i) => o.setAttribute('aria-selected', String(i === n)));
      const o = list.children[n];
      if (o) {
        o.scrollIntoView({ block: 'nearest' });
        input.setAttribute('aria-activedescendant', o.id);
      }
    };
    const open = (filter) => {
      const q = filter ? input.value.trim().toLowerCase() : '',
        found = all.filter((r) => r.id.toLowerCase().includes(q));
      if (!found.length || (filter && found.some((r) => r.id === input.value.trim()) && found.length === 1)) {
        close();
        return;
      }
      list.replaceChildren(
        ...found.map((r, n) => {
          const o = el(
            'li',
            { id: `${list.id}-${n}` },
            el('strong', { textContent: r.id }),
            el('span', { textContent: kindName(r.tag, 1) }),
          );
          o.setAttribute('role', 'option');
          o.onclick = () => pick(r.id);
          return o;
        }),
      );
      const b = input.getBoundingClientRect(),
        below = innerHeight - b.bottom - 12,
        up = below < 200 && b.top > below;
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      Object.assign(list.style, {
        left: `${b.left}px`,
        width: `${b.width}px`,
        maxHeight: `${Math.min(300, up ? b.top - 12 : below)}px`,
        top: up ? '' : `${b.bottom + 4}px`,
        bottom: up ? `${innerHeight - b.top + 4}px` : '',
      });
      mark(found.findIndex((r) => !filter && r.id === input.value));
    };
    // Keeps the focus in the input while the mouse uses the list or its scroll bar.
    list.addEventListener('pointerdown', (e) => e.preventDefault());
    list.addEventListener('mousedown', (e) => e.preventDefault());
    input.addEventListener('click', () => {
      if (list.hidden) open(false);
      else close();
    });
    input.addEventListener('input', () => open(true));
    input.addEventListener('blur', close);
    $('properties').querySelector('.scroll').onscroll = close;
    input.addEventListener('keydown', (e) => {
      const n = list.children.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) open(false);
        else mark(e.key === 'ArrowDown' ? (at + 1) % n : (Math.max(at, 0) + n - 1) % n);
      } else if (e.key === 'Enter' && !list.hidden && at >= 0) {
        e.preventDefault();
        pick(list.children[at].firstChild.textContent);
      } else if (e.key === 'Escape' && !list.hidden) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    });
    return list;
  }
  function field(attr, els) {
    const f = FIELDS[attr],
      values = [...new Set(els.map((i) => plan.get(i, attr) ?? ''))],
      mixed = values.length > 1,
      id = `f-${attr}`,
      n = els.length;
    const wrap = el('div', { className: 'field' }),
      label = el('label', { htmlFor: id, textContent: f.label });
    let input;
    const counting = f.count && n > 1,
      read = () => {
        form[attr] = { value: input.value, count: counting && $(`${id}-count`).checked };
        if (!mixed && input.value === values[0] && !form[attr].count) delete form[attr];
        if (f.type === 'bool' && !input.value) delete form[attr];
        updatePlanned();
      };
    if (f.type === 'colour') {
      const now = [...new Set(els.map((i) => plan.colour(i)))],
        note = el('p', { className: 'note', id: `${id}-note` });
      note.dataset.help =
        now.length > 1 ? tr('colour.several') : now[0] ? tr('colour.now', { hex: now[0] }) : tr('colour.no');
      input = swatches(now.length > 1 ? null : now[0], (hex) => {
        form.bg = { value: hex };
        note.dataset.help = hex ? tr('colour.willBe', { hex }) : tr('colour.willBeNone');
        updatePlanned();
      });
      input.id = id;
      input.setAttribute('role', 'group');
      input.setAttribute('aria-label', f.label);
      wrap.classList.add('wide');
      wrap.append(el('span', { className: 'title', textContent: f.label }), input, note);
      return wrap;
    }
    if (f.options) {
      const at = (i) => (attr === 'ori' ? plan.ori(i) : plan.get(i, attr) || Object.keys(f.options)[0]),
        now = [...new Set(els.map(at))];
      input = el('select', { id });
      if (now.length > 1) input.append(el('option', { value: '', textContent: tr('props.mixed') }));
      for (const [v, t] of Object.entries(f.options)) input.append(el('option', { value: v, textContent: t }));
      input.value = now.length > 1 ? '' : now[0];
      input.onchange = () => {
        if (!input.value || (now.length === 1 && input.value === now[0])) delete form[attr];
        else form[attr] = { value: input.value };
        updatePlanned();
      };
    } else if (f.type === 'bool') {
      input = el('select', { id });
      const v = values[0];
      if (mixed || (v !== 'true' && v !== 'false'))
        input.append(el('option', { value: '', textContent: mixed ? tr('props.mixed') : tr('props.notSet') }));
      input.append(
        el('option', { value: 'true', textContent: tr('props.on') }),
        el('option', { value: 'false', textContent: tr('props.off') }),
      );
      input.value = mixed ? '' : v === 'true' || v === 'false' ? v : '';
      input.onchange = read;
    } else {
      input = el('input', {
        id,
        type: 'text',
        value: mixed ? '' : values[0],
        placeholder: mixed ? tr('props.several') : tr('props.empty'),
        autocomplete: 'off',
        spellcheck: false,
      });
      if (f.type === 'int') input.inputMode = 'numeric';
      input.oninput = read;
    }
    const help = attr === 'addr1' && els.every((i) => plan.kind(i) === 'x') ? tr('props.slipHelp') : f.help || '',
      note = el('p', { className: 'note', id: `${id}-note`, textContent: help });
    note.dataset.help = help;
    input.setAttribute('aria-describedby', note.id);
    wrap.append(label, input);
    if (f.type === 'ref') wrap.append(refList(input));
    if (counting) {
      const c = el('input', { type: 'checkbox', id: `${id}-count`, checked: true });
      c.onchange = () => {
        if (form[attr]) read();
      };
      wrap.append(el('label', { className: 'check' }, c, tr('props.count')));
    }
    wrap.append(note);
    return wrap;
  }
  function idField(i) {
    const used = plan.mentions(i),
      input = el('input', {
        id: 'f-id',
        type: 'text',
        value: plan.id(i),
        autocomplete: 'off',
        spellcheck: false,
        disabled: used > 0,
      }),
      note = el('p', { className: 'note', id: 'f-id-note' });
    note.dataset.help = used ? tr('id.used') : tr('id.follow');
    input.setAttribute('aria-describedby', note.id);
    input.oninput = () => {
      newId = input.value === plan.id(i) ? null : input.value;
      updatePlanned();
    };
    return el('div', { className: 'field' }, el('label', { htmlFor: 'f-id', textContent: tr('id') }), input, note);
  }
  function updatePlanned() {
    const els = targets(),
      { changes, errors, skipped } = plannedChanges(plan, els, form);
    if ($('f-id')) {
      const name = newId?.trim() ?? null,
        err = name === null ? '' : plan.idProblem(els[0], name),
        note = $('f-id-note');
      note.textContent = err || note.dataset.help;
      note.classList.toggle('error', !!err);
      $('f-id').setAttribute('aria-invalid', String(!!err));
      if (err) errors.id = err;
      else if (name !== null && name !== plan.id(els[0])) changes.push(...plan.renameChanges(els[0], name));
    }
    const n = new Set(changes.map((c) => c.i)).size;
    for (const attr of commonFields(plan, els)) {
      const note = $(`f-${attr}-note`),
        err = errors[attr];
      let t = err || note.dataset.help;
      if (!err && attr === 'blockid' && skipped.length) t = tr('props.skipped', { id: form.blockid.value.trim() });
      if (!err && form[attr]?.count)
        t = tr('props.range', {
          from: parseInt(form[attr].value, 10),
          to: parseInt(form[attr].value, 10) + els.length - 1,
        });
      note.textContent = t;
      note.classList.toggle('error', !!err);
      $(`f-${attr}`).setAttribute('aria-invalid', String(!!err));
    }
    $('planned').textContent = Object.keys(errors).length
      ? tr('props.fix')
      : n
        ? tr('props.willChange', { n })
        : tr('props.nothing');
    $('apply').disabled = !n || Object.keys(errors).length > 0;
    return changes;
  }
  $('p-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('apply').disabled) return;
    const n = plan.apply(updatePlanned());
    $('properties').close();
    refresh();
    say(tr('props.changed', { n }));
  });

  // ---------- tooltips ----------
  // They open to the right of the left edge of a button, and move left when the plan area ends before they do. Esc hides them.
  document.querySelectorAll('.has-tip').forEach((t) => {
    const tip = t.querySelector('.tip'),
      place = () => {
        tip.style.left = `${Math.min(0, $('stage').getBoundingClientRect().right - 16 - tip.offsetWidth - t.getBoundingClientRect().left)}px`;
      };
    for (const e of ['pointerenter', 'focusin']) t.addEventListener(e, place);
    for (const e of ['pointerleave', 'focusout']) t.addEventListener(e, () => t.classList.remove('quiet'));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && t.matches(':hover, :focus-within')) t.classList.add('quiet');
    });
  });

  // ---------- changes ----------
  // The three colour numbers of a tile count as one change.
  function changeList() {
    const out = [],
      seen = new Map(),
      hex = (v) =>
        v.some((n) => parseInt(n, 10))
          ? `#${v.map((n) => (parseInt(n, 10) || 0).toString(16).padStart(2, '0')).join('')}`
          : '';
    for (const c of plan.diff()) {
      if (!/^bg(red|green|blue)$/.test(c.attr || '')) {
        out.push(c);
        continue;
      }
      if (seen.has(c.i)) continue;
      seen.set(c.i, 1);
      out.push({
        i: c.i,
        attr: 'bg',
        before: hex(['bgred', 'bggreen', 'bgblue'].map((a) => plan.original(c.i, a))),
        after: plan.colour(c.i),
      });
    }
    return [...plan.levelDiff(), ...out];
  }
  function openChanges() {
    const d = changeList(),
      label = {
        x: tr('changes.column'),
        y: tr('changes.row'),
        ori: tr('field.ori'),
        id: tr('id'),
        prev_id: tr('changes.previousId'),
      };
    $('c-empty').hidden = d.length > 0;
    $('c-table').hidden = !d.length;
    $('c-body').replaceChildren(
      ...d.slice(0, 2000).map((c) =>
        c.level
          ? el(
              'tr',
              {},
              el('td', { textContent: c.level.title || `Level ${c.level.z}` }),
              ...(c.whole
                ? [
                    el('td', {
                      colSpan: 3,
                      textContent: tr(c.whole === 'added' ? 'changes.levelAdded' : 'changes.levelRemoved'),
                    }),
                  ]
                : [
                    el('td', { textContent: tr('changes.levelName') }),
                    el('td', { textContent: c.before || tr('empty') }),
                    el('td', { textContent: c.after }),
                  ]),
            )
          : el(
              'tr',
              {},
              el('td', { textContent: plan.id(c.i) || plan.els[c.i].tag }),
              ...(c.whole
                ? [
                    el('td', {
                      colSpan: 3,
                      textContent: tr(c.whole === 'added' ? 'changes.added' : 'changes.removed', {
                        what: cap(kindName(plan.kind(c.i), 1)),
                      }),
                    }),
                  ]
                : [
                    el('td', { textContent: label[c.attr] || FIELDS[c.attr]?.label || c.attr }),
                    el('td', { textContent: c.before || tr('empty') }),
                    el('td', { textContent: c.after || tr('empty') }),
                  ]),
            ),
      ),
    );
    $('changes').showModal();
  }
  // ---------- about, change log ----------
  for (const id of ['show-about', 'about-first']) $(id).onclick = () => $('about').showModal();
  $('show-news').onclick = () => $('news').showModal();
  $('copy-eth').onclick = async () => {
    const b = $('copy-eth');
    let t = tr('about.copied');
    try {
      await navigator.clipboard.writeText($('eth').textContent);
    } catch (_) {
      getSelection().selectAllChildren($('eth'));
      t = tr('about.pressCopy');
    }
    b.textContent = t;
    setTimeout(() => {
      b.textContent = tr('about.copy');
    }, 2500);
  };
  document.querySelectorAll('dialog').forEach((d) => {
    d.querySelectorAll('[data-close]').forEach((b) => {
      b.onclick = () => d.close();
    });
    d.addEventListener('close', () => {
      if (plan) canvas.focus({ preventScroll: true });
    });
  });

  // ---------- checks panel ----------
  function renderChecks() {
    checks = plan.check();
    $('checks').replaceChildren(
      ...checks.map((c) => {
        const b = el('button', {
          type: 'button',
          className: 'link',
          textContent: c.els.length === 1 ? tr('checks.selectOne') : tr('checks.selectMany', { n: c.els.length }),
        });
        b.onclick = () => showElements(c.els);
        return el(
          'li',
          { className: c.level },
          el('strong', { textContent: c.title }),
          el('span', { textContent: c.text }),
          ...(c.items || []).map((t) => el('span', { textContent: t })),
          ...(c.els.length ? [b] : []),
        );
      }),
    );
    $('no-checks').hidden = checks.length > 0;
  }
  function showElements(els) {
    const z = plan.level(els[0]);
    if (z !== level && !els.some((i) => plan.level(i) === level)) setLevel(z);
    select(els.filter((i) => plan.level(i) === level));
    const b = bounds(sel),
      { w, h } = size(),
      x = b.x * view.k + view.x,
      y = b.y * view.k + view.y;
    if (x < 0 || y < panelEnd() + 2 || x + b.w * view.k > w || y + b.h * view.k > h - 70)
      fit([...sel], view.k > 1 ? view.k : 1);
    canvas.focus({ preventScroll: true });
  }

  // ---------- find ----------
  function renderFind() {
    const found = plan ? plan.search($('find').value, $('find-in').value) : [],
      max = 50,
      note = $('find-note'),
      here = found.filter((f) => plan.level(f.i) === level),
      group = here.length ? here : found.filter((f) => plan.level(f.i) === plan.level(found[0].i));
    note.hidden = !$('find').value.trim();
    note.textContent = found.length
      ? tr(found.length > max ? 'find.countMax' : 'find.count', { n: found.length, max })
      : tr('find.none');
    $('find-all').hidden = found.length < 2;
    $('find-all').textContent = tr(group.length < found.length ? 'find.selectLevel' : 'find.selectAll', {
      n: group.length,
    });
    $('find-all').onclick = () => goTo(group.map((f) => f.i));
    $('find-list').replaceChildren(
      ...found.slice(0, max).map(({ i, attr, value }) => {
        const b = el(
          'button',
          { type: 'button' },
          el('strong', { textContent: plan.id(i) || tr('noId') }),
          el('span', {
            textContent: `${nameOf(i)}${attr === 'id' ? '' : `, ${FIELDS[attr]?.label || attr}: ${value.length > 60 ? `${value.slice(0, 60)}…` : value}`}`,
          }),
        );
        b.onclick = () => goTo([i]);
        return el('li', {}, b);
      }),
    );
  }
  function goTo(els) {
    if (els.length) {
      setTool(null);
      showElements(els);
    }
  }
  $('find').oninput = renderFind;
  $('find-in').onchange = renderFind;
  $('find').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('find-list').querySelector('button')?.click();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      $('find').value = '';
      renderFind();
      canvas.focus({ preventScroll: true });
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      $('find').select();
    }
  });

  // ---------- levels, undo, files ----------
  function setLevel(z) {
    setTool(null);
    level = z;
    sel = new Set();
    renderLevels();
    draw();
    fit();
    renderFind();
  }
  function renderLevels() {
    $('level-tabs').replaceChildren(
      ...plan.levelList().map(({ z, title }) => {
        const b = el('button', { type: 'button', textContent: title, title });
        b.setAttribute('aria-pressed', String(z === level));
        b.onclick = () => {
          if (z !== level) setLevel(z);
          canvas.focus({ preventScroll: true });
        };
        return b;
      }),
    );
    $('level-tabs').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  // One dialog for a new level and for a new name. renaming: the number of the level, or null for a new one.
  let renaming = null;
  function askLevelName(z) {
    renaming = z;
    $('l-title').textContent = z === null ? tr('levels.newTitle') : tr('levels.renameTitle');
    $('l-ok').textContent = z === null ? tr('levels.add') : tr('levels.rename');
    $('l-note').textContent = '';
    $('l-name').value = z === null ? `Level ${plan.freeLevel()}` : plan.levelList().find((l) => l.z === z).title;
    $('level-name').showModal();
    $('l-name').focus();
    $('l-name').select();
  }
  $('level-new').onclick = () => {
    if (plan.freeLevel() === undefined) say(tr('levels.full'), true);
    else askLevelName(null);
  };
  $('level-rename').onclick = () => askLevelName(level);
  $('l-name').oninput = () => {
    $('l-note').textContent = '';
  };
  $('l-form').onsubmit = (e) => {
    e.preventDefault();
    const name = $('l-name').value.trim(),
      problem = plan.levelNameProblem(renaming, name);
    if (problem) {
      $('l-note').textContent = problem;
      $('l-name').focus();
      return;
    }
    $('level-name').close();
    if (renaming === null) {
      setLevel(plan.addLevel(name));
      refresh();
      say(tr('levels.added', { name }));
    } else {
      plan.renameLevel(renaming, name);
      refresh();
    }
  };
  $('level-delete').onclick = () => {
    const all = plan.levelList(),
      n = all.findIndex((l) => l.z === level),
      { title, count } = all[n];
    if (all.length < 2) {
      say(tr('levels.last'), true);
      return;
    }
    if (count) {
      say(tr('levels.notEmpty', { name: title, n: count }), true);
      return;
    }
    plan.removeLevel(level);
    setLevel((all[n - 1] || all[n + 1]).z);
    refresh();
    say(tr('levels.deleted', { name: title }));
  };
  function refresh() {
    if ($('toast').classList.contains('bad')) $('toast').hidden = true;
    // Undo, or deleting the last element, can take the level away.
    const zs = plan.levelList().map((l) => l.z);
    if (!zs.includes(level)) setLevel(zs.filter((z) => z < level).pop() ?? zs[0]);
    else renderLevels();
    sel = new Set([...sel].filter((i) => !plan.els[i].gone));
    draw();
    renderChecks();
    renderFind();
    $('undo').disabled = !plan.past.length;
    $('redo').disabled = !plan.future.length;
    renderFile();
  }
  function renderFile() {
    const dirty = !!plan?.dirty;
    $('show-changes').textContent = tr('file.changes', { n: plan ? changeList().length : 0 });
    $('file-name').textContent = plan ? plan.name : '';
    $('file-name').title = plan ? plan.name : '';
    $('file-state').textContent = dirty ? tr('file.dirty') : '';
    document.title = plan ? `${dirty ? '• ' : ''}${plan.name} - ${tr('app.name')}` : tr('app.name');
  }
  const undo = () => {
      if (plan.undo()) refresh();
    },
    redo = () => {
      if (plan.redo()) refresh();
    };
  let timer;
  function say(t, bad) {
    const s = $('toast');
    s.textContent = t;
    s.classList.toggle('bad', !!bad);
    s.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        s.hidden = true;
      },
      bad ? 9000 : 3500,
    );
  }
  // Stops: the plan in use stays as it is, and the new one is not opened.
  function openUnknown(list, name) {
    const what = (u) => `<${u.tag}${u.type ? ` type="${u.type}"` : ''}>`,
      shown = list.slice(0, 200);
    $('u-text').textContent = tr('unknown.text', { name });
    $('u-body').replaceChildren(
      ...shown.map((u) =>
        el(
          'tr',
          {},
          el('td', { textContent: what(u) }),
          el('td', { textContent: u.id || tr('unknown.noId') }),
          el('td', { textContent: tr('unknown.position', { x: u.x, y: u.y }) }),
        ),
      ),
    );
    $('u-more').hidden = list.length <= shown.length;
    $('u-more').textContent = tr('unknown.more', { n: list.length - shown.length });
    $('unknown').showModal();
  }
  function load(bytes, name) {
    let next;
    try {
      next = new Plan(bytes, name);
    } catch (e) {
      if (e.unknown) {
        openUnknown(e.unknown, name);
        return;
      }
      say(tr('file.notOpened', { name, reason: e.message }), true);
      return;
    }
    setTool(null);
    plan = next;
    sel = new Set();
    $('find').value = '';
    $('toast').hidden = true;
    document.body.classList.add('loaded');
    const all = plan.levelList();
    level = (all.find((l) => l.count) || all[0]).z;
    ['download', 'show-changes'].forEach((id) => {
      $(id).disabled = false;
    });
    refresh();
    fit();
    canvas.focus({ preventScroll: true });
  }
  // ---------- tile colours ----------
  const COLOURS = [
    ['yellow', '#ffe066'],
    ['orange', '#ffb35c'],
    ['red', '#ff8577'],
    ['pink', '#ff9fc6'],
    ['purple', '#cdb4f5'],
    ['blue', '#9cc4ff'],
    ['teal', '#8fd8d2'],
    ['green', '#a4dc97'],
    ['grey', '#c0c6c2'],
    ['white', '#ffffff'],
  ];
  function swatches(current, pickColour) {
    const box = el('div', { className: 'swatches' }),
      other = el('input', { type: 'color', value: current || '#ffe066' }),
      none = el('button', { type: 'button', className: 'none', textContent: tr('colour.none') }),
      mark = (hex) =>
        box
          .querySelectorAll('button')
          .forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.hex ?? '') === hex)));
    for (const [key, hex] of COLOURS) {
      const name = tr(`colour.${key}`),
        b = el('button', { type: 'button', title: name });
      b.setAttribute('aria-label', name);
      b.dataset.hex = hex;
      b.style.setProperty('--c', hex);
      b.onclick = () => {
        mark(hex);
        pickColour(hex);
      };
      box.append(b);
    }
    none.onclick = () => {
      mark('');
      pickColour('');
    };
    other.onchange = () => {
      mark(other.value);
      pickColour(other.value);
    };
    box.append(el('label', {}, `${tr('colour.other')} `, other), none);
    if (current !== null) mark(current);
    return box;
  }
  function openColours() {
    const p = $('colours');
    if (!p.hidden) {
      p.hidden = true;
      return;
    }
    const now = [...new Set([...sel].map((i) => plan.colour(i)))];
    p.replaceChildren(
      swatches(now.length > 1 ? null : now[0], (hex) => {
        plan.apply(plan.colourChanges([...sel], hex));
        refresh();
      }),
    );
    p.hidden = false;
    p.querySelector('button').focus();
  }
  $('sel-colour').onclick = openColours;
  $('colours').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      $('colours').hidden = true;
      canvas.focus({ preventScroll: true });
    }
  });

  const mayReplace = (closing) => !plan?.dirty || confirm(tr(closing ? 'file.loseClose' : 'file.loseOpen'));
  async function openFile(file) {
    if (file && mayReplace()) load(new Uint8Array(await file.arrayBuffer()), file.name);
  }
  function closePlan() {
    if (!mayReplace(true)) return;
    setTool(null);
    select([]);
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    plan = null;
    sel = new Set();
    document.body.classList.remove('loaded');
    ['download', 'show-changes', 'undo', 'redo'].forEach((id) => {
      $(id).disabled = true;
    });
    renderFile();
    $('toast').hidden = true;
  }
  function download() {
    const a = el('a', {
      href: URL.createObjectURL(new Blob([plan.serialize()], { type: 'application/xml' })),
      download: plan.name,
    });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    plan.markSaved();
    refresh();
    say(tr('file.downloaded', { name: plan.name }));
  }
  const pick = () => $('picker').click();
  $('picker').onchange = (e) => {
    openFile(e.target.files[0]);
    e.target.value = '';
  };
  $('open').onclick = pick;
  $('open-first').onclick = pick;
  $('close').onclick = closePlan;
  $('new-plan').onclick = () => load(new TextEncoder().encode(BLANK), 'plan.xml');
  $('example').onclick = () => load(new TextEncoder().encode(EXAMPLE), 'example-station.xml');
  $('download').onclick = download;
  $('undo').onclick = undo;
  $('redo').onclick = redo;
  $('show-changes').onclick = openChanges;
  $('sel-props').onclick = () => openProperties();
  $('sel-rotate').onclick = () => turn(true);
  $('sel-clear').onclick = () => select([]);
  $('zoom-in').onclick = () => zoomBy(1.2);
  $('zoom-out').onclick = () => zoomBy(1 / 1.2);
  $('fit').onclick = () => fit();
  $('show-ids').onclick = () => {
    toggleIds();
    canvas.focus({ preventScroll: true });
  };
  $('light-up').onclick = () => {
    showLit(!lighting);
    canvas.focus({ preventScroll: true });
  };
  $('track-ids').onchange = (e) => {
    showTrackIds(e.target.checked);
    canvas.focus({ preventScroll: true });
  };
  document.querySelectorAll('#swatches button').forEach((b) => {
    b.style.setProperty('--c', b.dataset.hex);
    b.onclick = () => setBackground(b.dataset.hex);
  });
  for (const t of ['dragover', 'drop'])
    window.addEventListener(t, (e) => {
      if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
      e.preventDefault();
      if (t === 'drop' && !document.querySelector('dialog[open]')) openFile(e.dataTransfer.files[0]);
    });
  window.addEventListener('beforeunload', (e) => {
    if (plan?.dirty) e.preventDefault();
  });
  setTool(null);
  renderFile();
  let ids = '',
    trackIds = '';
  try {
    ids = localStorage.getItem('layout-editor-ids');
    trackIds = localStorage.getItem('layout-editor-track-ids');
  } catch (_) {
    /* not available */
  }
  showIds(ids === '1');
  let light = '';
  try {
    light = localStorage.getItem('layout-editor-light-up');
  } catch (_) {
    /* not available */
  }
  showLit(light === '1');
  showTrackIds(trackIds !== '0');
  let saved;
  try {
    saved = localStorage.getItem('layout-editor-bg');
  } catch (_) {
    /* not available */
  }
  setBackground([...document.querySelectorAll('#swatches button')].some((b) => b.dataset.hex === saved) ? saved : bg);
})();
