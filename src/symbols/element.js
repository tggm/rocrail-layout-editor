// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The symbols are redrawn and changed, 2026, after those in Rocrail's release of December 2014:
// Copyright (C) 2002-2014 Rob Versluis, Rocrail.net, GPL-2.0-or-later
// Draws one element: its symbol, turned, with its colour, its ID and its tooltip.
import { I18n } from '../lang/i18n.js';
import { shape, TURNS } from '../core/shapes.js';
import { state } from '../state.js';
import { svg } from '../dom.js';
import { cap, nameOf } from '../names.js';
import { T, thin, boxed, dot, boxText } from './parts.js';
import { LEG, legs, slips, path } from './track.js';
import { drawAccessory, drawSignal, drawOutput } from './numbered.js';
import { ownSymbols } from './own.js';

const { tr } = I18n;

export const isDark = (h) => {
  const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (v[0] * 299 + v[1] * 587 + v[2] * 114) / 1000 < 120;
};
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
export function drawElement(i) {
  const { tag } = state.plan.els[i],
    b = state.plan.box(i),
    g = drawSymbol(tag, (a) => state.plan.get(i, a), state.plan.ori(i), b, state.plan.id(i)),
    tint = state.plan.colour(i);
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
  if (state.plan.hidden(i)) g.classList.add('hidden');
  if (state.plan.get(i, 'blockid')) g.append(svg('circle', { class: 'tag', cx: b.w * T - 6, cy: 6, r: 3.5 }));
  if (state.plan.id(i) && !['bk', 'sb', 'tt', 'seltab'].includes(tag))
    g.append(...idLabel(state.plan.id(i), b.w * T, b.h * T, tag === 'tk'));
  g.append(svg('rect', { class: 'hit', x: 0.75, y: 0.75, width: b.w * T - 1.5, height: b.h * T - 1.5, rx: 3 }));
  g.prepend(
    svg(
      'title',
      {},
      `${cap(nameOf(i))} ${state.plan.id(i)}${state.plan.get(i, 'blockid') ? '\n' + tr('plan.blockId', { id: state.plan.get(i, 'blockid') }) : ''}${state.plan.hidden(i) ? `\n${tr('plan.hidden')}` : ''}`,
    ),
  );
  return g;
}
export function drawSymbol(tag, get, o, b, name) {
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
    ? [svg('image', { href: ownSymbols().get(s.svg).href, width: W, height: H, preserveAspectRatio: 'none' })]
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
    t.append(svg('path', { class: 'thin', d: path(ls, 2) + slips(s) }), svg('path', { class: 'core', d: path(ls, 1) }));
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
