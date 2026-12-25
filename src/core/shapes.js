// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The size, the track sides and the rotation of every element.

// Orientation "west" is the base position.
export const CCW = { W: 'S', S: 'E', E: 'N', N: 'W' };
export const OPP = { W: 'E', E: 'W', N: 'S', S: 'N' };
export const STEP = { W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] };
export const TURNS = { north: 1, east: 2, south: 3 };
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
export const DRAWN = new Set(['tk', 'sw', 'fb', 'bk', 'sb', 'sg', 'co', 'tx', 'tt', 'seltab', 'dec', 'st']);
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
export const setSymbols = (map) => {
  own = map;
};
const OUTPUTS = { 0: '', 1: '', 2: '', 3: '', 4: 'WE', 5: 'WE', 7: '', 8: '' };
const SIGNALS = ['main', 'distant', 'shunting', 'blockstate'];

export const int = (v, d = 0) => {
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? d : n;
};
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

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
export function shape(tag, get) {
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
      sides.splice(0, 1, ...Array.from({ length: mine.w }, (_, i) => `${i ? '' : 'W'}${i === mine.w - 1 ? 'E' : ''}`));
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
export function footprint(s, ori) {
  const v = (TURNS[ori] || 0) % 2 === 1;
  return { w: v ? s.h : s.w, h: v ? s.w : s.h };
}
// Clockwise and anticlockwise order of the four positions.
export const CLOCKWISE = { west: 'south', south: 'east', east: 'north', north: 'west' };
export const ANTICLOCKWISE = { west: 'north', north: 'east', east: 'south', south: 'west' };
