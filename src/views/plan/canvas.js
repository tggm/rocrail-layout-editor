// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Draws the level that is shown, and what is selected on it.
import { state } from '../../state.js';
import { $, svg } from '../../dom.js';
import { remember } from '../../settings.js';
import { T } from '../../symbols/parts.js';
import { drawElement } from '../../symbols/element.js';
import { hideColours } from '../../components/colours.js';
import { renderSelection } from '../../components/selection-bar.js';
import { lighting, setLighting, paintLit } from './light-up.js';

export const canvas = $('canvas'),
  layer = $('layer');
export const visible = () =>
  state.plan
    .live()
    .filter((e) => state.plan.level(e.i) === state.level)
    .map((e) => e.i);
export const rank = (i) => ({ bk: 1, sb: 1, tt: 1, seltab: 1, tx: 2 })[state.plan.els[i].tag] || 0;
// The drawing of each element on the level that is shown, by the number of the element.
export let nodes = new Map();
export function bounds(els) {
  let a = Infinity,
    b = Infinity,
    c = -Infinity,
    d = -Infinity;
  for (const i of els) {
    const q = state.plan.box(i);
    a = Math.min(a, q.x);
    b = Math.min(b, q.y);
    c = Math.max(c, q.x + q.w);
    d = Math.max(d, q.y + q.h);
  }
  return a === Infinity ? null : { x: a * T, y: b * T, w: (c - a) * T, h: (d - b) * T };
}
export function draw() {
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
function paintSelection() {
  nodes.forEach((n, i) => n.classList.toggle('on', state.sel.has(i)));
  renderSelection();
  paintLit(nodes);
}
export function select(els) {
  state.sel = new Set(els);
  hideColours();
  paintSelection();
}
export function showLit(on) {
  setLighting(on);
  $('light-up').setAttribute('aria-pressed', String(on));
  if (state.plan) paintSelection();
  remember('layout-editor-light-up', on ? '1' : '');
}
export const toggleLit = () => showLit(!lighting);
