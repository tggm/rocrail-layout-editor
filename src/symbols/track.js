// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The symbols are redrawn and changed, 2026, after those in Rocrail's release of December 2014:
// Copyright (C) 2002-2014 Rob Versluis, Rocrail.net, GPL-2.0-or-later
// The lines of track, turnouts and crossings.

// In base position on 42-unit tiles: [body, core line, thin line]
export const LEG = {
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
export function legs(tag, s) {
  if (s.road && s.type === 'curve90') return ['C90'];
  if (s.road && s.type === 'dcurve') return ['DCV'];
  if (tag === 'fb') return [s.type === 'curve' ? 'WS' : 'WE'];
  if (s.type === 'crossing' || s.type === 'dcrossing')
    return s.raster ? [s.left ? 'L1' : 'R1'] : ['WE2', s.left ? 'DN2' : 'UP2'];
  return (LEGS[tag] || {})[s.type];
}
// Single slips keep one of the two links: subleft the lower one, subright the upper one. Rocrail has no road crossing with slips.
export const slips = (s) => {
  if ((s.type !== 'dcrossing' && !(s.motor && !s.road)) || s.raster) return '';
  const l = LEG[s.left ? 'SLIPL' : 'SLIPR'];
  return (s.slips === 'subleft' ? '' : l[2]) + (s.slips === 'subright' ? '' : l[3]);
};
export const path = (ls, n) => ls.map((l) => LEG[l][n] || '').join('');
