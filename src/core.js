// Layout editor: reads, checks and edits Rocrail plan files without rewriting them.
// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
const Core = (() => {
  const { tr, has } = typeof module !== 'undefined' ? require('./i18n.js') : I18n;
  // ---------- bytes <-> text. Text always maps back to the same bytes. ----------
  function decode(bytes) {
    try {
      return { text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes), encoding: 'utf-8' };
    } catch (_) {
      /* not UTF-8 */
    }
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return { text, encoding: 'latin1' };
  }
  const encode = (text, encoding) =>
    encoding === 'latin1' ? Uint8Array.from(text, (c) => c.charCodeAt(0)) : new TextEncoder().encode(text);

  const NAMED = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
  const unescapeXml = (s) =>
    s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
      if (e[0] !== '#') return NAMED[e] ?? m;
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n <= 0x10ffff ? String.fromCodePoint(n) : m;
    });
  function escapeXml(s, quote, encoding) {
    s = s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/[\n\r\t]/g, (c) => `&#${c.charCodeAt(0)};`);
    s = quote === '"' ? s.replace(/"/g, '&quot;') : s.replace(/'/g, '&apos;');
    return encoding === 'latin1'
      ? Array.from(s, (c) => (c.codePointAt(0) > 255 ? `&#${c.codePointAt(0)};` : c)).join('')
      : s;
  }

  // ---------- geometry. Orientation "west" is the base position. ----------
  const CCW = { W: 'S', S: 'E', E: 'N', N: 'W' };
  const OPP = { W: 'E', E: 'W', N: 'S', S: 'N' };
  const STEP = { W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] };
  const TURNS = { north: 1, east: 2, south: 3 };
  // Which sides each cell connects, left to right.
  const TRACKS = {
    straight: ['WE'],
    curve: ['WS'],
    curve90: ['WS'],
    dcurve: ['WS'],
    buffer: ['W'],
    connector: ['W'],
    concurveleft: ['W'],
    concurveright: ['W'],
    dir: ['WE'],
    dirall: ['WE'],
    tracknr: ['WE'],
    curvenr: ['WS'],
    accessory: [''],
  };
  const SWITCHES = {
    left: ['WES'],
    right: ['WES'],
    threeway: ['WENS'],
    twoway: ['ENS'],
    decoupler: ['WE'],
    accessory: ['WE'],
    ccrossing: ['NS', 'NS'],
    crossing: ['WS', 'NE'],
    dcrossing: ['WS', 'NE'],
  };
  const DRAWN = new Set(['tk', 'sw', 'fb', 'bk', 'sb', 'sg', 'co', 'tx', 'tt', 'seltab', 'dec', 'st']);
  // Numbered symbols that come with Rocrail: width, height and the track on each cell, row by row.
  // The plan holds only the number. Any other number is a symbol from somebody's own theme.
  const ACCESSORIES = new Map();
  const numbered = (w, h, sides, ...numbers) => numbers.forEach((n) => ACCESSORIES.set(n, { w, h, sides }));
  numbered(1, 1, ['WE'], 2, 5, 6, 10, 11, 12, 20);
  numbered(1, 1, [''], 3, 4, 24, 55, 99);
  numbered(1, 2, ['WE', 'WE'], 1);
  numbered(4, 2, ['W', '', '', '', 'W'], 40);
  numbered(4, 1, ['W'], 41);
  numbered(4, 2, [], 51);
  numbered(4, 1, [], 52);
  numbered(2, 2, [], 53, 56);
  numbered(3, 2, [], 54);
  numbered(6, 2, [], 61, 62);
  for (let n = 100; n <= 141; n++) if (![105, 113].includes(n)) numbered(3, 2, [], n);
  numbered(6, 2, [], 105, 151);
  numbered(9, 2, [], 150);
  // Symbols from the user's own SVG files: name -> { w, h }. They win over the list above.
  let own = new Map();
  const setSymbols = (map) => {
    own = map;
  };
  const OUTPUTS = { 0: '', 1: '', 2: '', 3: '', 4: 'WE', 5: 'WE', 7: '', 8: '' };
  const SIGNALS = ['main', 'distant', 'shunting', 'blockstate'];

  const int = (v, d = 0) => {
    const n = parseInt(v, 10);
    return Number.isNaN(n) ? d : n;
  };
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  // Size of a symbol from a file. The track sides of the standard symbol still hold if the size is the same.
  const sized = (mine, standard) =>
    mine
      ? { w: mine.w, h: mine.h, ...(standard && standard.w === mine.w && standard.h === mine.h ? {} : { sides: [''] }) }
      : {};
  // An element that shows a numbered accessory symbol. 0 means that no symbol was chosen.
  function accessory(number) {
    const n = int(number),
      a = ACCESSORIES.get(n),
      svg = `accessory-${n}`,
      mine = own.get(svg);
    return {
      w: 1,
      h: 1,
      sides: [''],
      ...a,
      ...sized(mine, a),
      known: true,
      type: 'accessory',
      number: n,
      custom: !a && n !== 0 && !mine,
      svg: mine ? svg : '',
    };
  }
  // Shape of an element: { w, h } in base position, sides per cell row by row, and whether it is a known type.
  function shape(tag, get) {
    const road = get('road') === 'true';
    if (tag === 'tk') {
      const t = get('type') || 'straight';
      // Track has no symbol number like a turnout has. Without a drawing in the theme, Rocview shows its error tile.
      if (t === 'accessory') return accessory(0);
      return {
        w: 1,
        h: 1,
        sides: road && t === 'curve90' ? ['WN'] : road && t === 'dcurve' ? ['WENS'] : TRACKS[t] || ['WE'],
        known: t in TRACKS,
        type: t,
        road,
      };
    }
    if (tag === 'sw') {
      const t = get('type') || 'right';
      if (t === 'accessory') return accessory(get('accnr'));
      if (t === 'crossing' && get('rectcrossing') === 'true')
        return { w: 1, h: 1, sides: ['WENS'], known: true, type: 'crossing90', road };
      let sides = SWITCHES[t] || ['WE'];
      const left = get('dir') === 'true';
      // A crossing with an address is a double slip with one motor. A dcrossing has two motors.
      const motor = t === 'crossing' && (int(get('addr1')) !== 0 || int(get('port1')) !== 0);
      if (sides.length === 2 && t !== 'ccrossing') {
        if (get('swtype') === 'raster')
          return { w: 1, h: 1, sides: ['WE'], known: true, type: t, left, raster: true, road, motor };
        sides = left ? ['WN', 'SE'] : ['WS', 'NE'];
      }
      return {
        w: sides.length,
        h: 1,
        sides,
        known: t in SWITCHES,
        type: t,
        left,
        road,
        motor,
        slips: t === 'dcrossing' ? get('subtype') : '',
      };
    }
    // Rocrail no longer has symbol 1, and Rocview shows a sensor with that number as a plain sensor.
    if (tag === 'fb' && (int(get('accnr')) > 1 || (int(get('accnr')) === 1 && own.has('accessory-1'))))
      return accessory(get('accnr'));
    if (tag === 'fb')
      return {
        w: 1,
        h: 1,
        sides: [get('curve') === 'true' ? 'WS' : 'WE'],
        known: true,
        type: get('curve') === 'true' ? 'curve' : 'straight',
        road,
      };
    if (tag === 'bk' || tag === 'sb') {
      const n = get('smallsymbol') === 'true' ? 2 : 4;
      return {
        w: n,
        h: 1,
        sides: Array.from({ length: n }, (_, i) => (i === 0 ? 'W' : i === n - 1 ? 'E' : '')),
        known: true,
        box: true,
        type: 'block',
        road,
      };
    }
    if (tag === 'tx')
      return {
        w: clamp(int(get('cx'), 3), 1, 200),
        h: clamp(int(get('cy'), 1), 1, 200),
        sides: [],
        known: true,
        box: true,
        type: /\.png$/i.test(get('text') || '') ? 'picture' : 'text',
      };
    if (tag === 'tt') {
      if (get('traverser') === 'true') return { w: 4, h: 8, sides: [], known: true, box: true, type: 'traverser' };
      const n = clamp(int(get('symbolsize'), 5), 1, 13);
      return { w: n, h: n, sides: [], known: true, box: true, type: 'turntable' };
    }
    if (tag === 'seltab')
      return {
        w: clamp(int(get('nrtracks'), 12), 1, 32),
        h: 1,
        sides: [],
        known: true,
        box: true,
        type: 'selection table',
      };
    if (tag === 'co') {
      if (get('svgacctype') === 'true') return accessory(get('svgtype'));
      const n = int(get('svgtype')),
        svg = `button-${n}`,
        mine = own.get(svg);
      return {
        w: 1,
        h: 1,
        sides: [OUTPUTS[n] || ''],
        ...sized(mine, { w: 1, h: 1 }),
        known: true,
        type: 'output',
        number: n,
        custom: !(n in OUTPUTS) && !mine,
        svg: mine ? svg : '',
      };
    }
    if (tag === 'sg') {
      const t = get('type') || 'light',
        kind = get('signal') || 'main',
        prefix = get('usesymbolprefix') === 'true' && get('symbolprefix'),
        svg = `${prefix}signalaspect-0`,
        mine = prefix ? own.get(svg) : undefined,
        sides = [road && get('dwarf') !== 'true' ? '' : 'WE'];
      if (mine)
        sides.splice(
          0,
          1,
          ...Array.from({ length: mine.w }, (_, i) => `${i ? '' : 'W'}${i === mine.w - 1 ? 'E' : ''}`),
        );
      return {
        w: 1,
        h: 1,
        ...(mine || {}),
        sides,
        known: ['light', 'semaphore'].includes(t) && SIGNALS.includes(kind),
        type: SIGNALS.includes(kind) ? t : kind,
        signal: kind,
        road,
        custom: !!prefix && !mine,
        svg: mine ? svg : '',
      };
    }
    return {
      w: 1,
      h: 1,
      sides: [''],
      known: DRAWN.has(tag),
      type: tag === 'st' ? 'route' : tag === 'dec' ? 'decoder' : tag,
    };
  }

  // Size in cells after rotation.
  function footprint(s, ori) {
    const v = (TURNS[ori] || 0) % 2 === 1;
    return { w: v ? s.h : s.w, h: v ? s.w : s.h };
  }
  // Clockwise and anticlockwise order of the four positions.
  const CLOCKWISE = { west: 'south', south: 'east', east: 'north', north: 'west' };
  const ANTICLOCKWISE = { west: 'north', north: 'east', east: 'south', south: 'west' };
  const PREFIX = { seltab: 'st' };
  // Elements whose ID a Block ID may name.
  const REFERENCED = ['bk', 'sb', 'fb', 'co', 'tt', 'seltab'];
  const BG = ['bgred', 'bggreen', 'bgblue'];

  // ---------- plan ----------
  const TAG =
    /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE(?:[^[>]|\[[\s\S]*?\])*>|<(\/?)([A-Za-z_][\w.:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
  const ATTR = /([A-Za-z_][\w.:-]*)\s*=\s*("([^"]*)"|'([^']*)')/g;

  // Thrown when a plan has elements that the editor cannot draw. Opening it anyway could damage it.
  class UnknownElements extends Error {
    constructor(unknown) {
      super('Unknown elements');
      this.unknown = unknown;
    }
  }

  class Plan {
    constructor(bytes, name = 'layout.xml') {
      const { text, encoding } = decode(bytes);
      this.name = name;
      this.text = text;
      this.encoding = encoding;
      this.els = [];
      this.levels = [];
      this.edits = new Map();
      this.past = [];
      this.future = [];
      this.savedAt = 0;
      this.lists = new Map();
      this.uses = [];
      this.routes = [];
      this.rootEnd = null;
      this.rootOpen = 0;
      const stack = [],
        strange = [];
      let root = null,
        m;
      TAG.lastIndex = 0;
      while ((m = TAG.exec(text))) {
        if (!m[2]) continue;
        const after = m.index + m[0].length;
        if (m[1]) {
          const open = stack.pop();
          if (!open || open.tag !== m[2]) throw new Error(tr('error.closingTag'));
          if (open.el) open.el.end = after;
          if (open.level) open.level.end = after;
          if (open.list) open.list.close = m.index;
          if (!stack.length) this.rootEnd = m.index;
          if (stack.length && stack[stack.length - 1].list) stack[stack.length - 1].list.last = after;
          continue;
        }
        const depth = stack.length,
          tag = m[2],
          entry = { tag };
        if (!depth) {
          if (root) throw new Error(tr('error.roots'));
          root = tag;
          this.rootOpen = after;
          if (m[4]) this.rootEnd = null;
        }
        const attrs = this._attrs(m);
        if (depth === 1) {
          // Elements point to a level by its number z. Rocview leaves z out for level 0.
          if (tag === 'zlevel') {
            entry.level = {
              attrs,
              z: int(attrs.get('z')?.value),
              title: attrs.get('title')?.value ?? '',
              start: m.index,
              end: after,
              insertAt: after - 1 - m[4].length,
              gone: false,
              added: false,
            };
            this.levels.push(entry.level);
          }
          if (!this.lists.has(tag)) {
            entry.list = { start: m.index, open: after, close: null, last: null, selfClosing: !!m[4] };
            this.lists.set(tag, entry.list);
          }
        }
        // A route is only on the plan when it says so. Other elements are when they have a position.
        const onPlan = tag === 'st' ? attrs.get('show')?.value === 'true' : DRAWN.has(tag),
          home = depth === 2 && stack[1].tag === `${tag}list`;
        if (depth === 2 && tag !== 'st' && !(home && onPlan) && attrs.has('x') && attrs.has('y'))
          strange.push({
            tag,
            type: attrs.get('type')?.value || '',
            id: attrs.get('id')?.value || '',
            x: int(attrs.get('x').value),
            y: int(attrs.get('y').value),
          });
        if (home && onPlan) {
          entry.el = {
            i: this.els.length,
            tag,
            attrs,
            start: m.index,
            end: after,
            insertAt: after - 1 - m[4].length,
            gone: false,
            added: false,
          };
          this.els.push(entry.el);
        }
        for (const [name, v] of attrs)
          if (
            v.value &&
            !['x', 'y', 'z', 'prev_id', 'desc'].includes(name) &&
            !(name === 'id' && depth === 2 && tag !== 'st')
          )
            this.uses.push({ tag, name, value: v.value, owner: (entry.el || stack[2]?.el)?.i });
        // Every route, also the ones that are not on the plan: what it runs between, and what it switches.
        if (tag === 'st' && depth === 2 && stack[1].tag === 'stlist') {
          entry.route = {
            id: attrs.get('id')?.value || '',
            el: entry.el,
            ends: ['bka', 'bkb'].map((k) => attrs.get(k)?.value).filter(Boolean),
            commands: [],
          };
          this.routes.push(entry.route);
        }
        if (tag === 'swcmd' && depth === 3 && stack[2].route && attrs.get('id')?.value)
          stack[2].route.commands.push(attrs.get('id').value);
        if (!m[4]) stack.push(entry);
        else if (depth && stack[depth - 1].list) stack[depth - 1].list.last = after;
      }
      if (stack.length) throw new Error(tr('error.endsEarly'));
      if (root === 'plan' && this.rootEnd === null) throw new Error(tr('error.empty'));
      if (root !== 'plan') throw new Error(root ? tr('error.notPlan', { root }) : tr('error.noXml'));
      for (const { i, tag } of this.els) {
        const s = this.shape(i),
          b = this.box(i);
        if (!s.known) strange.push({ tag, type: s.type, id: this.id(i), x: b.x, y: b.y });
      }
      if (strange.length) throw new UnknownElements(strange);
    }
    _attrs(m) {
      const base = m.index + 1 + m[2].length,
        out = new Map();
      let a;
      ATTR.lastIndex = 0;
      while ((a = ATTR.exec(m[3]))) {
        const start = base + a.index + a[0].length - a[2].length + 1;
        out.set(a[1], { start, end: start + a[2].length - 2, quote: a[2][0], value: unescapeXml(a[3] ?? a[4]) });
      }
      return out;
    }
    original(i, attr) {
      return this.els[i].attrs.get(attr)?.value;
    }
    get(i, attr) {
      const e = this.edits.get(i);
      return e && attr in e ? e[attr] : this.original(i, attr);
    }
    id(i) {
      return this.get(i, 'id') || '';
    }
    shape(i) {
      return shape(this.els[i].tag, (a) => this.get(i, a));
    }
    kind(i) {
      const { tag } = this.els[i];
      return tag === 'sw' && /^c?crossing$/.test(this.get(i, 'type') || '') ? 'x' : tag;
    }
    ori(i) {
      const o = this.get(i, 'ori');
      return o in TURNS ? o : 'west';
    }
    level(i) {
      return int(this.get(i, 'z'));
    }
    // Tile colour as #rrggbb. Rocview reads black, its default, as transparent.
    colour(i) {
      const v = BG.map((a) => clamp(int(this.get(i, a)), 0, 255));
      return v.some(Boolean) ? `#${v.map((n) => n.toString(16).padStart(2, '0')).join('')}` : '';
    }
    colourChanges(els, hex) {
      const v =
        hex === '#000000' ? [1, 1, 1] : hex ? [1, 3, 5].map((p) => parseInt(hex.slice(p, p + 2), 16)) : [0, 0, 0];
      return els
        .filter((i) => hex || this.colour(i))
        .flatMap((i) => BG.map((attr, n) => ({ i, attr, value: String(v[n]) })));
    }
    hidden(i) {
      return this.get(i, 'show') === 'false';
    }
    // Footprint in cells, after rotation. x and y are always the top left corner.
    box(i) {
      const s = this.shape(i),
        v = TURNS[this.ori(i)] % 2 === 1;
      return { x: int(this.get(i, 'x')), y: int(this.get(i, 'y')), w: v ? s.h : s.w, h: v ? s.w : s.h };
    }
    // Connected sides for each track cell, after rotation.
    cells(i) {
      const s = this.shape(i),
        b = this.box(i),
        o = this.ori(i);
      return s.sides.map((sides, k) => {
        const c = k % s.w,
          r = Math.floor(k / s.w),
          [dx, dy] =
            o === 'north'
              ? [r, s.w - 1 - c]
              : o === 'east'
                ? [s.w - 1 - c, s.h - 1 - r]
                : o === 'south'
                  ? [s.h - 1 - r, c]
                  : [c, r];
        let out = [...sides];
        for (let t = TURNS[o] || 0; t; t--) out = out.map((d) => CCW[d]);
        return { x: b.x + dx, y: b.y + dy, sides: out };
      });
    }

    live() {
      return this.els.filter((e) => !e.gone);
    }
    // Finds elements by text. where: '' for the usual fields, 'id', 'blockid', 'addr', 'desc', or 'all' for every attribute.
    // Addresses and track numbers must match exactly, the rest may match in part. Returns [{ i, attr, value }], best first.
    search(text, where = '') {
      const q = text.trim().toLowerCase(),
        out = [];
      if (!q) return out;
      const part =
          { '': ['id', 'blockid', 'desc', 'text', 'iid'], id: ['id'], blockid: ['blockid'], desc: ['desc', 'text'] }[
            where
          ] || [],
        exact =
          where === 'addr'
            ? ['addr', 'addr1', 'addr2']
            : where === '' && q !== '0'
              ? ['addr', 'addr1', 'addr2', 'tknr']
              : [];
      for (const { i, attrs } of this.live()) {
        const names =
            where === 'all' ? [...new Set(['id', ...attrs.keys(), ...Object.keys(this.edits.get(i) || {})])] : part,
          has = (a) => (this.get(i, a) || '').toLowerCase();
        const attr = names.find((a) => has(a).includes(q)) || exact.find((a) => has(a) === q);
        if (!attr) continue;
        const v = has(attr);
        out.push({
          i,
          attr,
          value: this.get(i, attr),
          rank: attr !== 'id' ? 3 : v === q ? 0 : v.startsWith(q) ? 1 : 2,
        });
      }
      return out.sort((a, b) => a.rank - b.rank).map(({ i, attr, value }) => ({ i, attr, value }));
    }

    // ---------- editing ----------
    // changes: [{ i, attr, value }]. Each call below is one undo step.
    apply(changes) {
      return this.transact({ changes });
    }
    // add: [{ tag, attrs: { type, x, y, ... } }], remove: [i]. New elements get an ID. Returns the number of elements touched.
    transact({ changes = [], add = [], remove = [] }) {
      const step = [];
      for (const i of remove)
        if (!this.els[i].gone) {
          this.els[i].gone = true;
          step.push({ i, gone: true });
        }
      for (const { tag, attrs } of add) {
        const i = this.els.length,
          all = { id: attrs.id || this.freeId(tag), ...attrs };
        this.els.push({
          i,
          tag,
          attrs: new Map(Object.entries(all).map(([k, v]) => [k, { value: String(v) }])),
          gone: false,
          added: true,
        });
        step.push({ i, gone: false });
      }
      for (const { i, attr, value } of changes) {
        const before = this.get(i, attr);
        if (before === value || (before === undefined && value === '')) continue;
        step.push({ i, attr, before, after: value });
        this._set(i, attr, value);
      }
      this.lastAdded = step.filter((s) => s.gone === false).map((s) => s.i);
      if (!step.length) return 0;
      if (this.savedAt > this.past.length) this.savedAt = -1;
      this.past.push(step);
      this.future = [];
      return new Set(step.map((s) => s.i)).size;
    }
    _set(i, attr, value) {
      const e = { ...(this.edits.get(i) || {}) },
        was = this.original(i, attr);
      // Turned back to the normal position: the file needs no facing at all.
      if (value === was || (attr === 'ori' && value === 'west' && was === undefined)) delete e[attr];
      else e[attr] = value;
      if (Object.keys(e).length) this.edits.set(i, e);
      else this.edits.delete(i);
    }
    _run(step, back) {
      for (const c of back ? [...step].reverse() : step)
        if (c.level) Object.assign(c.level, back ? c.before : c.after);
        else if ('gone' in c) this.els[c.i].gone = back ? !c.gone : c.gone;
        else this._set(c.i, c.attr, back ? c.before : c.after);
    }
    undo() {
      const s = this.past.pop();
      if (!s) return false;
      this._run(s, true);
      this.future.push(s);
      return true;
    }
    redo() {
      const s = this.future.pop();
      if (!s) return false;
      this._run(s, false);
      this.past.push(s);
      return true;
    }
    freeId(tag) {
      const p = PREFIX[tag] || tag,
        used = new Set(this.els.map((e) => this.id(e.i)));
      let n = (this.counters ||= {})[tag] || 1;
      while (used.has(p + n)) n++;
      this.counters[tag] = n;
      return p + n;
    }

    // ---------- levels ----------
    // Every level that has an entry in the file or an element on it: [{ z, title, count }], by number.
    levelList() {
      const m = new Map(),
        at = (z, title) => {
          if (!m.has(z)) m.set(z, { z, title: title || `Level ${z}`, count: 0 });
          return m.get(z);
        };
      for (const l of this.levels) if (!l.gone) at(l.z, l.title);
      for (const { i } of this.live()) at(this.level(i)).count++;
      if (!m.size) at(0);
      return [...m.values()].sort((a, b) => a.z - b.z);
    }
    // Rocrail numbers levels from 0 to 9. The first number after the last level, or else the first free one.
    freeLevel() {
      const used = new Set(this.levelList().map((l) => l.z)),
        next = Math.max(...used) + 1;
      return next <= 9 ? next : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find((z) => !used.has(z));
    }
    levelNameProblem(z, name) {
      if (!name.trim()) return tr('levels.needsName');
      return this.levelList().some((l) => l.z !== z && l.title.toLowerCase() === name.trim().toLowerCase())
        ? tr('levels.sameName')
        : '';
    }
    // Returns the number of the new level, or undefined when all ten are in use.
    addLevel(name) {
      const z = this.freeLevel();
      if (z === undefined) return undefined;
      this._levelStep([...(this.levels.some((l) => !l.gone) ? [] : this._unlisted()), this._newLevel(z, name.trim())]);
      return z;
    }
    renameLevel(z, name) {
      const title = name.trim(),
        l = this.levels.find((q) => !q.gone && q.z === z);
      if (l) {
        if (l.title !== title) this._levelStep([{ level: l, before: { title: l.title }, after: { title } }]);
        return;
      }
      if (this.levelList().find((q) => q.z === z)?.title === title) return;
      this._levelStep([...(this.levels.some((q) => !q.gone) ? [] : this._unlisted(z)), this._newLevel(z, title)]);
    }
    // Only an empty level can go, and never the last one. The other levels keep their numbers.
    removeLevel(z) {
      const all = this.levelList(),
        l = all.find((q) => q.z === z);
      if (!l || l.count || all.length < 2) return false;
      const gone = this.levels
        .filter((q) => !q.gone && q.z === z)
        .map((level) => ({ level, before: { gone: false }, after: { gone: true } }));
      this._levelStep([...gone, ...(this.levels.some((q) => !q.gone && q.z !== z) ? [] : this._unlisted(z))]);
      return true;
    }
    // The name Level 0 goes into the file, so it is the same in every language.
    // A plan without any level entry works, but once it has one, the others need one too.
    _unlisted(except) {
      return this.levelList()
        .filter((l) => l.z !== except && !this.levels.some((q) => !q.gone && q.z === l.z))
        .map((l) => this._newLevel(l.z, l.title));
    }
    _newLevel(z, title) {
      const level = { z, title, attrs: new Map(), gone: true, added: true };
      this.levels.push(level);
      return { level, before: { gone: true }, after: { gone: false } };
    }
    _levelStep(step) {
      this._run(step, false);
      if (this.savedAt > this.past.length) this.savedAt = -1;
      this.past.push(step);
      this.future = [];
    }

    // ---------- building ----------
    // Cells in use on a level: "x:y" -> element. Texts and hidden elements do not count.
    occupied(z, except = new Set()) {
      const map = new Map();
      for (const { i, tag } of this.live()) {
        if (except.has(i) || tag === 'tx' || this.hidden(i) || this.level(i) !== z) continue;
        const b = this.box(i);
        for (let x = b.x; x < b.x + b.w; x++) for (let y = b.y; y < b.y + b.h; y++) map.set(`${x}:${y}`, i);
      }
      return map;
    }
    // What happens when a new element lands on x, y. Plain track gives way; anything else is in the way.
    landing(tag, attrs, map) {
      const f = footprint(
          shape(tag, (a) => attrs[a]),
          attrs.ori,
        ),
        replaced = new Set();
      if (attrs.x < 0 || attrs.y < 0) return { ok: false, outside: true, replaced: [] };
      if (tag !== 'tx')
        for (let x = attrs.x; x < attrs.x + f.w; x++)
          for (let y = attrs.y; y < attrs.y + f.h; y++) {
            const i = map.get(`${x}:${y}`);
            if (i === undefined) continue;
            if (this.els[i]?.tag !== 'tk') return { ok: false, replaced: [] };
            replaced.add(i);
          }
      return { ok: true, replaced: [...replaced] };
    }
    // items: [{ tag, attrs }] with x, y and z set. Skips the ones that do not fit. The Block ID and Route IDs of replaced track are kept.
    place(items) {
      const add = [],
        remove = new Set(),
        map = this.occupied(int(items[0]?.attrs.z));
      for (const { tag, attrs } of items) {
        const l = this.landing(tag, attrs, map);
        if (!l.ok) continue;
        const heir = ['tk', 'sw', 'fb', 'sg'].includes(tag),
          block = l.replaced.map((i) => this.get(i, 'blockid')).find(Boolean),
          routes = [
            ...new Set(
              l.replaced
                .flatMap((i) => (this.get(i, 'routeids') || '').split(','))
                .map((r) => r.trim())
                .filter(Boolean),
            ),
          ].join(','),
          keep = { ...(heir && block ? { blockid: block } : {}), ...(heir && routes ? { routeids: routes } : {}) },
          tinted = l.replaced.find((i) => this.colour(i));
        if (tinted !== undefined)
          BG.forEach((a) => {
            keep[a] = this.get(tinted, a) || '0';
          });
        l.replaced.forEach((i) => remove.add(i));
        add.push({ tag, attrs: { ...attrs, ...keep } });
        if (tag !== 'tx') {
          const f = footprint(
            shape(tag, (a) => attrs[a]),
            attrs.ori,
          );
          for (let x = attrs.x; x < attrs.x + f.w; x++)
            for (let y = attrs.y; y < attrs.y + f.h; y++) map.set(`${x}:${y}`, -1);
        }
      }
      return add.length ? this.transact({ add, remove: [...remove] }) : 0;
    }
    _bounds(els) {
      const b = els.map((i) => this.box(i));
      const x = Math.min(...b.map((q) => q.x)),
        y = Math.min(...b.map((q) => q.y));
      return { x, y, w: Math.max(...b.map((q) => q.x + q.w)) - x, h: Math.max(...b.map((q) => q.y + q.h)) - y };
    }
    // targets: [{ i, x, y, w, h }]. Says what stops them: the edge of the plan (column 0, row 0), or other elements.
    obstacles(targets) {
      const ids = new Set(targets.map((t) => t.i)),
        maps = new Map(),
        blockers = new Set();
      let outside = false;
      for (const t of targets) {
        if (t.x < 0 || t.y < 0) outside = true;
        if (this.els[t.i].tag === 'tx' || this.hidden(t.i)) continue;
        const z = this.level(t.i);
        if (!maps.has(z)) maps.set(z, this.occupied(z, ids));
        const map = maps.get(z);
        for (let x = t.x; x < t.x + t.w; x++)
          for (let y = t.y; y < t.y + t.h; y++) if (map.has(`${x}:${y}`)) blockers.add(map.get(`${x}:${y}`));
      }
      return { outside, blockers: [...blockers] };
    }
    fits(targets) {
      const o = this.obstacles(targets);
      return !o.outside && !o.blockers.length;
    }
    // Hidden elements often sit at 0,0. They follow the move but never hold it back.
    moved(els, dx, dy) {
      return els.map((i) => {
        const b = this.box(i),
          h = this.hidden(i);
        return { i, x: h ? Math.max(0, b.x + dx) : b.x + dx, y: h ? Math.max(0, b.y + dy) : b.y + dy, w: b.w, h: b.h };
      });
    }
    // Cuts a move short at the edge of the plan.
    withinPlan(els, dx, dy) {
      const s = els.filter((i) => !this.hidden(i));
      if (!s.length) return { dx, dy };
      const g = this._bounds(s);
      return { dx: Math.max(dx, -g.x), dy: Math.max(dy, -g.y) };
    }
    move(els, dx, dy) {
      const t = this.moved(els, dx, dy);
      if (!this.fits(t)) return false;
      this.apply(
        t.flatMap(({ i, x, y }) => [
          { i, attr: 'x', value: String(x) },
          { i, attr: 'y', value: String(y) },
        ]),
      );
      return true;
    }
    // Turns the selection as one piece, around its top left corner.
    rotate(els, clockwise = true) {
      const g = this._bounds(els),
        t = els.map((i) => {
          const b = this.box(i),
            rx = b.x - g.x,
            ry = b.y - g.y;
          return {
            i,
            w: b.h,
            h: b.w,
            x: g.x + (clockwise ? g.h - ry - b.h : ry),
            y: g.y + (clockwise ? rx : g.w - rx - b.w),
          };
        });
      if (!this.fits(t)) return false;
      this.apply(
        t.flatMap(({ i, x, y }) => [
          { i, attr: 'x', value: String(x) },
          { i, attr: 'y', value: String(y) },
          { i, attr: 'ori', value: (clockwise ? CLOCKWISE : ANTICLOCKWISE)[this.ori(i)] },
        ]),
      );
      return true;
    }
    // Routes only leave the plan. The route itself stays in the file.
    remove(els) {
      const st = els.filter((i) => this.els[i].tag === 'st');
      return this.transact({
        remove: els.filter((i) => !st.includes(i)),
        changes: st.map((i) => ({ i, attr: 'show', value: 'false' })),
      });
    }
    // Places outside the tiles that mention an element by name: routes, block events, locomotives and so on.
    mentions(i) {
      const id = this.id(i);
      if (!id) return 0;
      const numeric = /^\d+$/.test(id),
        quoted = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        token = new RegExp(`(^|[\\[,;\\s])${quoted}($|[\\],;\\s]|[+-]\\])`);
      return this.uses.filter(
        (u) =>
          u.owner !== i &&
          !(u.owner !== undefined && this.els[u.owner].gone) &&
          !(u.name === 'blockid' && DRAWN.has(u.tag)) &&
          u.name !== 'routeids' &&
          !(numeric && !/(^id|ids?|^bk[abc]|signal|block)$/.test(u.name)) &&
          token.test(u.value),
      ).length;
    }
    blockIdUsers(i) {
      const id = this.id(i);
      return id
        ? this.live()
            .filter((e) => e.i !== i && this.get(e.i, 'blockid') === id)
            .map((e) => e.i)
        : [];
    }
    // What lights up with a selection: { ids, lit, owners }. A block or sensor lights up the elements that have it as Block ID.
    // Any other element, or a sensor that nothing points to, stands for its own Block ID. owners are the blocks and sensors with those IDs. Links are not followed further.
    lightUp(els) {
      const live = this.live(),
        used = new Set(live.map((e) => this.get(e.i, 'blockid')).filter(Boolean)),
        ids = new Set();
      for (const i of els) {
        const id = this.id(i),
          block = this.get(i, 'blockid'),
          target = REFERENCED.includes(this.els[i].tag) && id;
        if (block && !(target && used.has(id))) ids.add(block);
        else if (target) ids.add(id);
      }
      const lit = live.filter((e) => ids.has(this.get(e.i, 'blockid'))).map((e) => e.i);
      return {
        ids: [...ids],
        lit,
        owners: live
          .filter((e) => used.has(this.id(e.i)) && REFERENCED.includes(e.tag) && ids.has(this.id(e.i)))
          .map((e) => e.i),
      };
    }
    // Renames an element and the Block IDs that point to it. Only safe when mentions() is 0.
    renameChanges(i, name) {
      return [
        { i, attr: 'id', value: name },
        ...(this.original(i, 'prev_id') !== undefined ? [{ i, attr: 'prev_id', value: name }] : []),
        ...this.blockIdUsers(i).map((u) => ({ i: u, attr: 'blockid', value: name })),
      ];
    }
    idProblem(i, name) {
      if (!name) return tr('id.empty');
      return this.live().some((e) => e.i !== i && e.tag === this.els[i].tag && this.id(e.i) === name)
        ? tr('id.taken')
        : '';
    }

    get dirty() {
      return this.savedAt !== this.past.length && this.diff().length + this.levelDiff().length > 0;
    }
    markSaved() {
      this.savedAt = this.past.length;
    }
    // Net changes against the file: edited values, plus whole elements added or removed.
    diff() {
      const out = [];
      for (const e of this.els) {
        if (e.added || e.gone) {
          if (e.added !== e.gone) out.push({ i: e.i, whole: e.added ? 'added' : 'removed' });
          continue;
        }
        const ed = this.edits.get(e.i);
        if (ed)
          for (const attr of Object.keys(ed))
            out.push({ i: e.i, attr, before: this.original(e.i, attr), after: ed[attr] });
      }
      return out;
    }

    levelDiff() {
      return this.levels.flatMap((l) => {
        const before = l.attrs.get('title')?.value ?? '';
        return l.added || l.gone
          ? l.added !== l.gone
            ? [{ level: l, whole: l.added ? 'added' : 'removed' }]
            : []
          : l.title !== before
            ? [{ level: l, before, after: l.title }]
            : [];
      });
    }

    // Only the changes are written. Everything else keeps its exact bytes.
    serialize() {
      const t = this.text,
        patches = [],
        fresh = new Map(),
        nl = t.includes('\r\n') ? '\r\n' : '\n',
        attr = (k, v) => ` ${k}="${escapeXml(v, '"', this.encoding)}"`;
      const indent = (at) => {
        const m = /\r?\n[ \t]*$/.exec(t.slice(Math.max(0, at - 200), at));
        return m ? m[0] : null;
      };
      for (const { i, attr: k, after, whole } of this.diff()) {
        const el = this.els[i];
        if (whole === 'removed') {
          patches.push([el.start - (indent(el.start) || '').length, el.end, '']);
          continue;
        }
        if (whole === 'added') {
          const e = this.edits.get(i) || {},
            all = { ...Object.fromEntries([...el.attrs].map(([n, v]) => [n, v.value])), ...e };
          fresh.set(el.tag, [
            ...(fresh.get(el.tag) || []),
            `<${el.tag}${Object.entries(all)
              .filter(([, v]) => v !== undefined)
              .map(([n, v]) => attr(n, v))
              .join('')}/>`,
          ]);
          continue;
        }
        const a = el.attrs.get(k);
        if (a) patches.push([a.start, a.end, escapeXml(after ?? '', a.quote, this.encoding)]);
        else if (after !== undefined) {
          let at = el.insertAt;
          while (/\s/.test(t[at - 1])) at--;
          patches.push([at, at, attr(k, after)]);
        }
      }
      const first = indent(this.levels.find((l) => !l.added)?.start ?? 0);
      const fileIndent = [...this.lists.values()].map((l) => indent(l.start)).find(Boolean) || `${nl}  `,
        missing = [];
      const entries = [];
      for (const { level: l, whole, after } of this.levelDiff()) {
        const a = l.attrs.get('title');
        if (whole === 'added') entries.push(`<zlevel${attr('title', l.title)}${attr('z', String(l.z))}/>`);
        else if (whole) patches.push([l.start - (indent(l.start) || '').length, l.end, '']);
        else if (a) patches.push([a.start, a.end, escapeXml(after, a.quote, this.encoding)]);
        else {
          let at = l.insertAt;
          while (/\s/.test(t[at - 1])) at--;
          patches.push([at, at, attr('title', after)]);
        }
      }
      if (entries.length) {
        const at = Math.max(this.rootOpen, ...this.levels.filter((l) => !l.added).map((l) => l.end));
        patches.push([at, at, entries.map((x) => (first || fileIndent) + x).join('')]);
      }
      for (const [tag, rows] of fresh) {
        const l = this.lists.get(`${tag}list`),
          sep =
            (l && l.last && indent(this.els.find((e) => e.tag === tag && !e.added)?.start ?? 0)) ||
            `${(l && indent(l.start)) || fileIndent}  `,
          body = rows.map((x) => sep + x).join('');
        if (!l) missing.push(`${fileIndent}<${tag}list>${body}${fileIndent}</${tag}list>`);
        else if (l.selfClosing) {
          let at = l.open - 2;
          while (/\s/.test(t[at - 1])) at--;
          patches.push([at, l.open, `>${body}${indent(l.start) || fileIndent}</${tag}list>`]);
        } else if (l.last) patches.push([l.last, l.last, body]);
        else patches.push([l.open, l.close, `${body}${indent(l.start) || fileIndent}`]);
      }
      if (missing.length) {
        const at = this.rootEnd - (indent(this.rootEnd) || '').length;
        patches.push([at, at, missing.join('') + (indent(this.rootEnd) ? '' : nl)]);
      }
      patches.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      let out = '',
        pos = 0;
      for (const [s, e, v] of patches) {
        out += t.slice(pos, s) + v;
        pos = e;
      }
      return encode(out + t.slice(pos), this.encoding);
    }

    // ---------- checks ----------
    // Elements whose ID a Block ID may point to.
    references() {
      return this.live()
        .filter((e) => REFERENCED.includes(e.tag))
        .map((e) => ({ id: this.id(e.i), tag: e.tag }))
        .filter((r) => r.id);
    }
    cellMap() {
      const map = new Map();
      for (const { i, tag } of this.live()) {
        if (this.hidden(i) || tag === 'tx') continue;
        const z = this.level(i);
        for (const c of this.cells(i)) map.set(`${z}:${c.x}:${c.y}`, { i, sides: c.sides });
      }
      return map;
    }
    // True when following the track from one end of a block reaches a buffer or a loose end.
    deadEnd(i, map) {
      const z = this.level(i);
      return this.cells(i).some((c) =>
        c.sides.some((side) => {
          let { x, y } = c,
            d = side;
          for (let guard = 0; guard < 5000; guard++) {
            x += STEP[d][0];
            y += STEP[d][1];
            const n = map.get(`${z}:${x}:${y}`);
            if (!n || !n.sides.includes(OPP[d])) return !n || n.sides.length > 0;
            const { tag } = this.els[n.i];
            if (tag === 'tk') {
              const t = this.shape(n.i).type;
              if (t === 'buffer') return true;
              if (n.sides.length !== 2) return false;
            } else if (!['fb', 'co', 'sg'].includes(tag)) return false;
            d = n.sides.find((s) => s !== OPP[d]);
          }
          return false;
        }),
      );
    }
    // Routes that name something the plan no longer has. A name that starts with $ belongs to another plan.
    brokenRoutes() {
      const ids = (...tags) =>
          new Set(
            this.live()
              .filter((e) => tags.includes(e.tag))
              .map((e) => this.id(e.i)),
          ),
        ends = ids('bk', 'sb', 'tt', 'seltab'),
        commands = ids('sw', 'sg', 'co', 'tt', 'seltab');
      return this.routes
        .map((r) => ({
          id: r.el ? this.id(r.el.i) : r.id,
          missing: [
            ...new Set([...r.ends.filter((id) => !ends.has(id)), ...r.commands.filter((id) => !commands.has(id))]),
          ].filter((id) => !id.startsWith('$')),
        }))
        .filter((r) => r.missing.length);
    }
    check() {
      const out = [],
        add = (level, title, text, els) => {
          if (els.length) out.push({ level, title: title(els.length), text, els });
        };
      const of = (tag) =>
        this.live()
          .filter((e) => e.tag === tag)
          .map((e) => e.i);
      const zero = (i, ...a) => a.every((k) => int(this.get(i, k)) === 0);
      const groups = (els, key) => {
        const m = new Map();
        els.forEach((i) => {
          const k = key(i);
          if (k !== null) m.set(k, [...(m.get(k) || []), i]);
        });
        return [...m.values()].filter((g) => g.length > 1).flat();
      };
      const wire = (i) => [this.get(i, 'iid') || '', this.get(i, 'uidname') || '', int(this.get(i, 'bus'))].join('|');
      const motor = this.live()
        .filter((e) => this.kind(e.i) === 'sw')
        .map((e) => e.i);

      add(
        'error',
        (n) => tr('check.sameId', { n }),
        tr('check.sameId.text'),
        groups(
          this.live()
            .filter((e) => this.id(e.i))
            .map((e) => e.i),
          (i) => `${this.els[i].tag}|${this.id(i)}`,
        ),
      );
      const fb = of('fb');
      add(
        'error',
        (n) => tr('check.sameAddress', { n }),
        tr('check.sameAddress.text'),
        groups(fb, (i) => (zero(i, 'addr') ? null : `${wire(i)}|${int(this.get(i, 'addr'))}`)),
      );
      const refs = new Set(this.references().map((r) => r.id));
      add(
        'error',
        (n) => tr('check.noSuchBlock', { n }),
        tr('check.noSuchBlock.text'),
        this.live()
          .filter((e) => {
            const b = this.get(e.i, 'blockid');
            return b && !refs.has(b);
          })
          .map((e) => e.i),
      );
      const occ = new Map(),
        over = new Set();
      for (const { i, tag } of this.live()) {
        if (this.hidden(i) || tag === 'tx') continue;
        const b = this.box(i),
          z = this.level(i);
        for (let x = b.x; x < b.x + b.w; x++)
          for (let y = b.y; y < b.y + b.h; y++) {
            const k = `${z}:${x}:${y}`;
            if (occ.has(k)) {
              over.add(i);
              over.add(occ.get(k));
            } else occ.set(k, i);
          }
      }
      add(
        'error',
        (n) => tr('check.overlap', { n }),
        tr('check.overlap.text'),
        [...over].sort((a, b) => a - b),
      );
      const broken = this.brokenRoutes(),
        shown = broken.slice(0, 5).map((r) => `${r.id || tr('noId')}: ${r.missing.join(', ')}`);
      if (broken.length)
        out.push({
          level: 'warning',
          title: tr('check.routes', { n: broken.length }),
          text: tr('check.routes.text'),
          items: broken.length > 5 ? [...shown, tr('check.routes.more', { n: broken.length - 5 })] : shown,
          els: [],
        });
      add(
        'warning',
        (n) => tr('check.turnoutAddress', { n }),
        tr('check.turnoutAddress.text'),
        motor.filter((i) => this.shape(i).type !== 'accessory' && zero(i, 'addr1', 'port1')),
      );
      add(
        'warning',
        (n) => tr('check.slipAddress', { n }),
        tr('check.slipAddress.text'),
        motor.filter((i) => this.shape(i).type === 'dcrossing' && zero(i, 'addr2', 'port2')),
      );
      add(
        'warning',
        (n) => tr('check.sensorAddress', { n }),
        tr('check.sensorAddress.text'),
        fb.filter((i) => zero(i, 'addr')),
      );
      const map = this.cellMap();
      add(
        'warning',
        (n) => tr('check.deadEnd', { n }),
        tr('check.deadEnd.text'),
        of('bk').filter((i) => !this.hidden(i) && this.get(i, 'terminalstation') !== 'true' && this.deadEnd(i, map)),
      );
      add(
        'warning',
        (n) => tr('check.trackAccessory', { n }),
        tr('check.trackAccessory.text'),
        of('tk').filter((i) => this.get(i, 'type') === 'accessory'),
      );
      add(
        'note',
        (n) => tr('check.turnoutsTogether', { n }),
        tr('check.turnoutsTogether.text'),
        groups(
          this.live()
            .map((e) => e.i)
            .filter((i) => this.kind(i) === 'sw' || this.shape(i).motor),
          (i) =>
            zero(i, 'addr1', 'port1')
              ? null
              : `${wire(i)}|${['addr1', 'port1', 'gate1'].map((k) => int(this.get(i, k))).join('|')}`,
        ),
      );
      add(
        'note',
        (n) => tr('check.ownSymbols', { n }),
        tr('check.ownSymbols.text'),
        this.live()
          .filter((e) => this.shape(e.i).custom)
          .map((e) => e.i),
      );
      return out;
    }
  }

  // ---------- properties ----------
  // The names and help texts are in lang/: field.addr, field.addr.help, option.ori.west.
  const FIELDS = {
    blockid: { type: 'ref' },
    desc: { type: 'text' },
    text: { type: 'text' },
    iid: { type: 'text' },
    bus: { type: 'int' },
    addr: { type: 'int', count: true },
    addr1: { type: 'int', count: true },
    port: { type: 'int' },
    port1: { type: 'int' },
    addr2: { type: 'int' },
    port2: { type: 'int' },
    inv: { type: 'bool' },
    activelow: { type: 'bool' },
    len: { type: 'int' },
    terminalstation: { type: 'bool' },
    allowchgdir: { type: 'bool' },
    electrified: { type: 'bool' },
    show: { type: 'bool' },
    bg: { type: 'colour' },
    tknr: { type: 'int', count: true },
    cx: { type: 'int', min: 1 },
    cy: { type: 'int', min: 1 },
    ori: { type: 'facing', options: ['west', 'north', 'east', 'south'] },
    accnr: { type: 'int' },
    svgtype: { type: 'int' },
    type: { type: 'choice', options: ['light', 'semaphore'] },
    signal: { type: 'choice', options: ['main', 'distant', 'shunting', 'blockstate'] },
    symbolsize: { type: 'int', min: 1 },
  };
  for (const [attr, f] of Object.entries(FIELDS)) {
    const values = f.options;
    Object.defineProperties(f, {
      label: { get: () => tr(`field.${attr}`) },
      help: { get: () => (has(`field.${attr}.help`) ? tr(`field.${attr}.help`) : '') },
    });
    if (values)
      Object.defineProperty(f, 'options', {
        get: () => Object.fromEntries(values.map((v) => [v, tr(`option.${attr}.${v}`)])),
      });
  }
  const BY_KIND = {
    tk: ['blockid'],
    sw: ['blockid', 'desc', 'iid', 'bus', 'addr1', 'port1', 'inv', 'show'],
    x: ['blockid', 'desc', 'show'],
    fb: ['blockid', 'desc', 'iid', 'bus', 'addr', 'activelow', 'show'],
    bk: ['desc', 'len', 'terminalstation', 'allowchgdir', 'electrified', 'show'],
    sb: ['desc', 'show'],
    sg: ['type', 'signal', 'blockid', 'desc', 'iid', 'bus', 'addr', 'port1', 'show'],
    co: ['svgtype', 'blockid', 'desc', 'iid', 'bus', 'addr', 'port', 'show'],
    tt: ['symbolsize', 'desc', 'iid', 'bus', 'addr', 'show'],
    seltab: ['desc', 'iid', 'bus', 'show'],
    tx: ['text', 'cx', 'cy'],
    dec: ['show'],
    st: ['show'],
  };
  function commonFields(plan, els) {
    if (!els.length) return [];
    // Together with other elements, a crossing without a motor offers no address, so that numbering turnouts cannot turn it into a slip.
    const alone = els.every((i) => plan.kind(i) === 'x'),
      slip = (i) =>
        plan.get(i, 'type') === 'crossing' && plan.get(i, 'rectcrossing') !== 'true' && (alone || plan.shape(i).motor);
    const lists = els.map((i) => {
      const k = plan.kind(i),
        f = BY_KIND[k];
      return k === 'x' && slip(i)
        ? BY_KIND.sw
        : k === 'tk' && /nr$/.test(plan.get(i, 'type') || '')
          ? [...f, 'tknr']
          : k === 'sw' && ['threeway', 'dcrossing'].includes(plan.get(i, 'type'))
            ? [...f.slice(0, 6), 'addr2', 'port2', ...f.slice(6)]
            : k === 'sw' && plan.get(i, 'type') === 'accessory'
              ? ['accnr', ...f]
              : f;
    });
    return [...lists[0].filter((f) => lists.every((l) => l.includes(f))), 'ori', 'bg'];
  }
  // Turns form input into changes. form: { attr: { value, count } }, only for fields the user touched.
  function plannedChanges(plan, els, form) {
    const refs = new Set(plan.references().map((r) => r.id)),
      changes = [],
      errors = {},
      skipped = [];
    const order = [...els].sort((a, b) => {
      const p = plan.box(a),
        q = plan.box(b);
      return plan.level(a) - plan.level(b) || p.y - q.y || p.x - q.x;
    });
    for (const [attr, { value, count }] of Object.entries(form)) {
      const { type, min = 0 } = FIELDS[attr],
        v = value.trim();
      if (type === 'colour') {
        changes.push(...plan.colourChanges(order, v).filter((c) => (plan.get(c.i, c.attr) ?? '0') !== c.value));
        continue;
      }
      if (type === 'int' && (!/^\d{1,9}$/.test(v) || int(v) < min)) {
        errors[attr] = tr('error.number', { min });
        continue;
      }
      if (type === 'ref' && v && !refs.has(v)) {
        errors[attr] = tr('error.noSuchId');
        continue;
      }
      if (type === 'facing') {
        const turned = order.filter((i) => plan.ori(i) !== v),
          t = order.map((i) => {
            const { x, y } = plan.box(i);
            return { i, x, y, ...footprint(plan.shape(i), v) };
          }),
          used = new Set();
        let total = 0;
        for (const q of t)
          if (!plan.hidden(q.i) && plan.els[q.i].tag !== 'tx')
            for (let n = 0; n < q.w * q.h; n++) {
              used.add(`${plan.level(q.i)}:${q.x + (n % q.w)}:${q.y + Math.floor(n / q.w)}`);
              total++;
            }
        if (turned.length && (plan.obstacles(t).blockers.length || used.size < total))
          errors[attr] = tr('error.noRoomToFace');
        else turned.forEach((i) => changes.push({ i, attr, value: v }));
        continue;
      }
      order.forEach((i, n) => {
        if (type === 'ref' && v && v === plan.id(i)) {
          skipped.push(i);
          return;
        }
        const next = type === 'int' ? String(int(v) + (count ? n : 0)) : type === 'text' ? value : v;
        if ((plan.get(i, attr) ?? '') !== next) changes.push({ i, attr, value: next });
      });
    }
    return { changes, errors, skipped };
  }
  return {
    Plan,
    setSymbols,
    UnknownElements,
    ACCESSORIES,
    FIELDS,
    BY_KIND,
    commonFields,
    plannedChanges,
    shape,
    footprint,
    TURNS,
    CLOCKWISE,
    ANTICLOCKWISE,
  };
})();
if (typeof module !== 'undefined') module.exports = Core;
