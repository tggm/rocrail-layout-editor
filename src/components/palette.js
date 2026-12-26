// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The palette: the pieces to build with, in groups.
import { I18n } from '../lang/i18n.js';
import { shape, footprint } from '../core/shapes.js';
import { $, svg, el } from '../dom.js';
import { T } from '../symbols/parts.js';
import { drawSymbol } from '../symbols/element.js';
import { PALETTE } from './palette-pieces.js';

const { tr } = I18n;

// Takes a piece to place it, or puts it away when it was taken already.
let pickPiece;
export function pieces(items) {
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
    b.onclick = () => pickPiece({ tag, attrs, button: b });
    box.append(b);
  }
  return box;
}
let groups = [];
export function drawPalette() {
  for (const { key, items, box } of groups)
    box.replaceChildren(el('summary', { textContent: tr(`group.${key}`) }), pieces(items));
}
// Shows which piece is being placed. button: its button, or undefined for none.
export function markPiece(button) {
  document
    .querySelectorAll('#palette .tools button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
}
export function startPalette(parts) {
  ({ pickPiece } = parts);
  groups = PALETTE.map(([key, items, closed]) => {
    const box = el('details', { open: !closed });
    $('palette').append(box);
    return { key, items, box };
  });
  drawPalette();
}
