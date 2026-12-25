// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The symbols are redrawn and changed, 2026, after those in Rocrail's release of December 2014:
// Copyright (C) 2002-2014 Rob Versluis, Rocrail.net, GPL-2.0-or-later
// Numbered symbols, signals and outputs. Drawn for this editor, in the sizes that Rocrail uses.
import { svg } from '../dom.js';
import { T, rail, thin, boxed, dot, boxText } from './parts.js';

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
export function drawAccessory(s) {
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
export function drawSignal(s, get) {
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
export function drawOutput(s) {
  const n = s.number;
  if (s.custom) return frame(T, T, `#${n}`, true);
  if (n === 1) return [dot(21, 21, 15, 'box'), dot(21, 21, 9, 'box')];
  if (n === 4) return [...rail(), dot(8, 21, 6)];
  if (n === 5) return [...rail(), boxed('M9 11H33V31H9Z'), thin('M0 21H42')];
  if (n === 7) return [boxed('M9 7V35L30 21Z')];
  if (n === 8) return [svg('rect', { class: 'box', x: 6, y: 10, width: 30, height: 22, rx: 3 }), dot(21, 21, 7, 'box')];
  return [boxed('M6 6H36V36H6Z'), boxed('M13 13H29V29H13Z')];
}
