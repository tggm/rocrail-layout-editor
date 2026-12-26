// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The user's own SVG symbols. Shown as images, so nothing inside them can run.
import { NS } from '../dom.js';
import { setSymbols } from '../core/shapes.js';

// The largest side of a symbol.
export const MAX_TILES = 32;
// The symbols in use, by name: size and image.
let files = new Map();
export const ownSymbols = () => files;
export function setOwnSymbols(map) {
  files = map;
  setSymbols(new Map([...map].map(([k, { w, h }]) => [k, { w, h }])));
}
export function readSymbol(text) {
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
  if (!(w >= 1 && h >= 1 && w <= MAX_TILES && h <= MAX_TILES)) return null;
  // Without a namespace a browser does not draw the file. Without a viewBox it would not scale.
  if (!root.namespaceURI) text = text.replace(/<svg\b/i, `<svg xmlns="${NS}"`);
  if (!(view.length === 4)) text = text.replace(/<svg\b/i, `<svg viewBox="0 0 ${w * 32} ${h * 32}"`);
  return { w, h, href: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}` };
}
