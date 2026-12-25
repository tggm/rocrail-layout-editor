// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Placing pieces from the palette, and moving, rotating and deleting the selection.
import { I18n } from '../../lang/i18n.js';
import { shape, footprint } from '../../core/shapes.js';
import { mentions, blockIdUsers } from '../../core/rename.js';
import { occupied, landing, place, obstacles, moved, withinPlan, move, rotate } from '../../core/placing.js';
import { state, refresh } from '../../state.js';
import { $, svg, focusPlan } from '../../dom.js';
import { T } from '../../symbols/parts.js';
import { drawSymbol } from '../../symbols/element.js';
import { say } from '../../components/toast.js';
import { showLegend } from '../../components/legend.js';
import { markPiece } from '../../components/palette.js';
import { openProperties } from '../../dialogs/properties.js';
import { canvas, layer, visible, nodes, select } from './canvas.js';
import { view, toTiles } from './zoom.js';

const { tr } = I18n;

// The piece from the palette that is being placed, or null.
export let tool = null;
export function setTool(t) {
  tool = t ? { tag: t.tag, attrs: t.attrs, button: t.button, ori: t.button.dataset.ori || 'west' } : null;
  markPiece(tool?.button);
  canvas.classList.toggle('building', !!tool);
  canvas.classList.remove('grab-sel');
  $('ghost').replaceChildren();
  if (tool) select([]);
  $('grid').style.display = tool ? '' : 'none';
  showLegend(tool);
}
// Takes a piece from the palette, or puts it away when it was taken already.
export function pickPiece(piece) {
  setTool(tool?.button === piece.button ? null : piece);
  focusPlan();
}
export function dropPiece() {
  if (tool) setTool(null);
}

// drag: what the pressed button is doing, or null. hover: where the mouse is over the plan, or null.
// space: the space bar is held down, so dragging moves the view.
export const pointer = { drag: null, hover: null, space: false };
export const endDrag = () => {
  pointer.drag = null;
  $('marquee').hidden = true;
  canvas.classList.remove('panning');
  $('ghost').replaceChildren();
  layer.classList.remove('moving');
  markBlockers([]);
  if (!tool) $('grid').style.display = 'none';
};
const cell = (p) => {
  const t = toTiles(p);
  return { x: Math.floor(t.x), y: Math.floor(t.y) };
};
// What the current tool would place: one element, or a line of straight track while dragging.
export function buildItems() {
  if (!tool) return [];
  const p = pointer.drag?.build ? { x: pointer.drag.x1, y: pointer.drag.y1 } : pointer.hover;
  if (!p) return [];
  const c = cell(p),
    one = (x, y, ori = tool.ori) => ({
      tag: tool.tag,
      attrs: { ...tool.attrs, x, y, z: state.level, ...(ori === 'west' ? {} : { ori }) },
    });
  if (!pointer.drag?.build || tool.tag !== 'tk' || tool.attrs.type !== 'straight') return [one(c.x, c.y)];
  const a = cell({ x: pointer.drag.x0, y: pointer.drag.y0 }),
    dx = c.x - a.x,
    dy = c.y - a.y,
    n = Math.min(500, Math.max(Math.abs(dx), Math.abs(dy)));
  if (!n) return [one(a.x, a.y)];
  const across = Math.abs(dx) >= Math.abs(dy);
  return Array.from({ length: n + 1 }, (_, i) =>
    across ? one(a.x + i * Math.sign(dx), a.y, 'west') : one(a.x, a.y + i * Math.sign(dy), 'north'),
  );
}
export function moveBy() {
  const k = T * view.k;
  return withinPlan(
    state.plan,
    [...state.sel],
    Math.round((pointer.drag.x1 - pointer.drag.x0) / k),
    Math.round((pointer.drag.y1 - pointer.drag.y0) / k),
  );
}
export function paintGhost() {
  const g = $('ghost');
  g.replaceChildren();
  layer.classList.toggle('moving', !!pointer.drag?.move);
  if (pointer.drag?.move) {
    const { dx, dy } = moveBy(),
      els = [...state.sel],
      { blockers } = obstacles(state.plan, moved(state.plan, els, dx, dy));
    g.setAttribute('class', blockers.length ? 'bad' : '');
    $('grid').style.display = '';
    markBlockers(blockers);
    const m = svg('g', { transform: `translate(${dx * T} ${dy * T})` });
    for (const i of els) if (nodes.has(i)) m.append(nodes.get(i).cloneNode(true));
    g.append(m);
    return;
  }
  const map = occupied(state.plan, state.level);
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
    if (!landing(state.plan, tag, attrs, map).ok) n.classList.add('bad');
    g.append(n);
  }
}
export function build(items) {
  if (!items.length) return;
  const n = place(state.plan, items);
  if (!n) {
    say(items.every((x) => x.attrs.x < 0 || x.attrs.y < 0) ? tr('place.edge') : tr('place.noRoom'), true);
    paintGhost();
    return;
  }
  const added = state.plan.lastAdded;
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
      .map((i) => state.plan.id(i))
      .join(', '),
  });
export function moveSelection(wx, wy) {
  const els = [...state.sel],
    { dx, dy } = withinPlan(state.plan, els, wx, wy);
  if (!dx && !dy) {
    say(tr('place.edge'), true);
    return;
  }
  if (move(state.plan, els, dx, dy)) refresh();
  else say(nameList(obstacles(state.plan, moved(state.plan, els, dx, dy)).blockers), true);
}
export function turn(clockwise) {
  if (!state.sel.size) return;
  if (rotate(state.plan, [...state.sel], clockwise)) refresh();
  else say(tr('rotate.noRoom'), true);
}
export function addSpace(dx, dy) {
  const els = visible();
  if (els.length) {
    move(state.plan, els, dx, dy);
    refresh();
    say(tr(dx ? 'space.columns' : 'space.rows', { n: dx || dy }));
  }
}
export function removeSelection() {
  const els = [...state.sel],
    used = els.filter(
      (i) =>
        (state.plan.els[i].tag !== 'st' && mentions(state.plan, i)) ||
        blockIdUsers(state.plan, i).some((u) => !state.sel.has(u)),
    );
  if (used.length && !confirm(tr('delete.used', { n: used.length, id: state.plan.id(used[0]) }))) return;
  const n = state.plan.remove(els),
    routes = els.some((i) => state.plan.els[i].tag === 'st');
  refresh();
  say([tr('delete.done', { n }), ...(routes ? [tr('delete.routes')] : [])].join('. '));
}
