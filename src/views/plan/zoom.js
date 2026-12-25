// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Which part of the plan is on the screen: moving, zooming, and what is at a point.
import { state } from '../../state.js';
import { $ } from '../../dom.js';
import { T } from '../../symbols/parts.js';
import { canvas, layer, visible, rank, bounds } from './canvas.js';

const MARGIN = 40;
// Where the plan is on the screen: x and y in pixels, k is the zoom.
export let view = { x: 0, y: 0, k: 1 };
export const size = () => ({ w: canvas.clientWidth, h: canvas.clientHeight });
export const panelEnd = () => {
  const p = $('selection');
  return p.hidden ? 0 : p.offsetTop + p.offsetHeight;
};
export const paintView = () => {
  const t = `translate(${view.x} ${view.y}) scale(${view.k})`;
  layer.setAttribute('transform', t);
  $('sheet').setAttribute('transform', t);
  $('sheet').classList.toggle('far', view.k < 0.45);
  $('ghost').setAttribute('transform', t);
  $('dots').setAttribute('patternTransform', t);
  $('zoom').textContent = `${Math.round(view.k * 100)}%`;
};
export function fit(els = visible(), max = 2) {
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
    Math.max(0.05, Math.min((w - 2 * MARGIN) / b.w, (h - Math.min(h * 0.6, Math.max(170, 2 * panelEnd() + 16))) / b.h)),
  );
  view = { k, x: (w - b.w * k) / 2 - b.x * k, y: (h - b.h * k) / 2 - b.y * k };
  paintView();
}
export function zoomAt(k, x, y) {
  k = Math.min(6, Math.max(0.05, k));
  view = { k, x: x - ((x - view.x) * k) / view.k, y: y - ((y - view.y) * k) / view.k };
  paintView();
}
export const zoomBy = (f) => {
  const { w, h } = size();
  zoomAt(view.k * f, w / 2, h / 2);
};
export const point = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};
export const toTiles = (p) => ({ x: (p.x - view.x) / view.k / T, y: (p.y - view.y) / view.k / T });
export function hit(p) {
  const t = toTiles(p);
  return visible()
    .sort((a, b) => rank(a) - rank(b))
    .reverse()
    .find((i) => {
      const b = state.plan.box(i);
      return t.x >= b.x && t.x < b.x + b.w && t.y >= b.y && t.y < b.y + b.h;
    });
}
