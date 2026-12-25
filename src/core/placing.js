// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Places, moves and rotates elements, and says what is in their way.
import { int, shape, footprint, CLOCKWISE, ANTICLOCKWISE } from './shapes.js';
import { BG } from './plan.js';

// Cells in use on a level: "x:y" -> element. Texts and hidden elements do not count.
export function occupied(plan, z, except = new Set()) {
  const map = new Map();
  for (const { i, tag } of plan.live()) {
    if (except.has(i) || tag === 'tx' || plan.hidden(i) || plan.level(i) !== z) continue;
    const b = plan.box(i);
    for (let x = b.x; x < b.x + b.w; x++) for (let y = b.y; y < b.y + b.h; y++) map.set(`${x}:${y}`, i);
  }
  return map;
}

// What happens when a new element lands on x, y. Plain track gives way; anything else is in the way.
export function landing(plan, tag, attrs, map) {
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
        if (plan.els[i]?.tag !== 'tk') return { ok: false, replaced: [] };
        replaced.add(i);
      }
  return { ok: true, replaced: [...replaced] };
}

// items: [{ tag, attrs }] with x, y and z set. Skips the ones that do not fit. The Block ID and Route IDs of replaced track are kept.
export function place(plan, items) {
  const add = [],
    remove = new Set(),
    map = occupied(plan, int(items[0]?.attrs.z));
  for (const { tag, attrs } of items) {
    const l = landing(plan, tag, attrs, map);
    if (!l.ok) continue;
    const heir = ['tk', 'sw', 'fb', 'sg'].includes(tag),
      block = l.replaced.map((i) => plan.get(i, 'blockid')).find(Boolean),
      routes = [
        ...new Set(
          l.replaced
            .flatMap((i) => (plan.get(i, 'routeids') || '').split(','))
            .map((r) => r.trim())
            .filter(Boolean),
        ),
      ].join(','),
      keep = { ...(heir && block ? { blockid: block } : {}), ...(heir && routes ? { routeids: routes } : {}) },
      tinted = l.replaced.find((i) => plan.colour(i));
    if (tinted !== undefined)
      BG.forEach((a) => {
        keep[a] = plan.get(tinted, a) || '0';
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
  return add.length ? plan.transact({ add, remove: [...remove] }) : 0;
}

function bounds(plan, els) {
  const b = els.map((i) => plan.box(i));
  const x = Math.min(...b.map((q) => q.x)),
    y = Math.min(...b.map((q) => q.y));
  return { x, y, w: Math.max(...b.map((q) => q.x + q.w)) - x, h: Math.max(...b.map((q) => q.y + q.h)) - y };
}

// targets: [{ i, x, y, w, h }]. Says what stops them: the edge of the plan (column 0, row 0), or other elements.
export function obstacles(plan, targets) {
  const ids = new Set(targets.map((t) => t.i)),
    maps = new Map(),
    blockers = new Set();
  let outside = false;
  for (const t of targets) {
    if (t.x < 0 || t.y < 0) outside = true;
    if (plan.els[t.i].tag === 'tx' || plan.hidden(t.i)) continue;
    const z = plan.level(t.i);
    if (!maps.has(z)) maps.set(z, occupied(plan, z, ids));
    const map = maps.get(z);
    for (let x = t.x; x < t.x + t.w; x++)
      for (let y = t.y; y < t.y + t.h; y++) if (map.has(`${x}:${y}`)) blockers.add(map.get(`${x}:${y}`));
  }
  return { outside, blockers: [...blockers] };
}

function fits(plan, targets) {
  const o = obstacles(plan, targets);
  return !o.outside && !o.blockers.length;
}

// Hidden elements often sit at 0,0. They follow the move but never hold it back.
export function moved(plan, els, dx, dy) {
  return els.map((i) => {
    const b = plan.box(i),
      h = plan.hidden(i);
    return { i, x: h ? Math.max(0, b.x + dx) : b.x + dx, y: h ? Math.max(0, b.y + dy) : b.y + dy, w: b.w, h: b.h };
  });
}

// Cuts a move short at the edge of the plan.
export function withinPlan(plan, els, dx, dy) {
  const s = els.filter((i) => !plan.hidden(i));
  if (!s.length) return { dx, dy };
  const g = bounds(plan, s);
  return { dx: Math.max(dx, -g.x), dy: Math.max(dy, -g.y) };
}

export function move(plan, els, dx, dy) {
  const t = moved(plan, els, dx, dy);
  if (!fits(plan, t)) return false;
  plan.apply(
    t.flatMap(({ i, x, y }) => [
      { i, attr: 'x', value: String(x) },
      { i, attr: 'y', value: String(y) },
    ]),
  );
  return true;
}

// Turns the selection as one piece, around its top left corner.
export function rotate(plan, els, clockwise = true) {
  const g = bounds(plan, els),
    t = els.map((i) => {
      const b = plan.box(i),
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
  if (!fits(plan, t)) return false;
  plan.apply(
    t.flatMap(({ i, x, y }) => [
      { i, attr: 'x', value: String(x) },
      { i, attr: 'y', value: String(y) },
      { i, attr: 'ori', value: (clockwise ? CLOCKWISE : ANTICLOCKWISE)[plan.ori(i)] },
    ]),
  );
  return true;
}
