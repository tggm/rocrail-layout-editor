// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Looks for mistakes in a plan, for the Checks list.
import { I18n } from '../lang/i18n.js';
import { OPP, STEP, int } from './shapes.js';
import { references } from './rename.js';

const { tr } = I18n;

export function cellMap(plan) {
  const map = new Map();
  for (const { i, tag } of plan.live()) {
    if (plan.hidden(i) || tag === 'tx') continue;
    const z = plan.level(i);
    for (const c of plan.cells(i)) map.set(`${z}:${c.x}:${c.y}`, { i, sides: c.sides });
  }
  return map;
}

// True when following the track from one end of a block reaches a buffer or a loose end.
function deadEnd(plan, i, map) {
  const z = plan.level(i);
  return plan.cells(i).some((c) =>
    c.sides.some((side) => {
      let { x, y } = c,
        d = side;
      for (let guard = 0; guard < 5000; guard++) {
        x += STEP[d][0];
        y += STEP[d][1];
        const n = map.get(`${z}:${x}:${y}`);
        if (!n || !n.sides.includes(OPP[d])) return !n || n.sides.length > 0;
        const { tag } = plan.els[n.i];
        if (tag === 'tk') {
          const t = plan.shape(n.i).type;
          if (t === 'buffer') return true;
          if (n.sides.length !== 2) return false;
        } else if (!['fb', 'co', 'sg'].includes(tag)) return false;
        d = n.sides.find((s) => s !== OPP[d]);
      }
      return false;
    }),
  );
}

// Routes that name something the plan no longer has. A name that starts with $ belongs to another plan.
export const brokenRoutes = (plan) =>
  routeList(plan)
    .filter((r) => r.missing.length)
    .map(({ id, missing }) => ({ id, missing }));

// Every route, in the order of the file: { id, route, missing, ends, commands }. route: from plan.routes.
// missing: the names that the plan no longer has. ends, commands: the elements that a route can name there, by ID.
export function routeList(plan) {
  const byId = (...tags) => {
      const m = new Map();
      for (const { i, tag } of plan.live()) if (tags.includes(tag) && !m.has(plan.id(i))) m.set(plan.id(i), i);
      return m;
    },
    ends = byId('bk', 'sb', 'tt', 'seltab'),
    commands = byId('sw', 'sg', 'co', 'tt', 'seltab');
  return plan.routes.map((route) => ({
    id: route.el ? plan.id(route.el.i) : route.id,
    route,
    missing: [
      ...new Set([...route.ends.filter((id) => !ends.has(id)), ...route.commands.filter((id) => !commands.has(id))]),
    ].filter((id) => !id.startsWith('$')),
    ends,
    commands,
  }));
}

// The elements that have the same key as another one. Those with the key null are left out.
function groups(els, key) {
  const m = new Map();
  els.forEach((i) => {
    const k = key(i);
    if (k === null) return;
    if (m.has(k)) m.get(k).push(i);
    else m.set(k, [i]);
  });
  return [...m.values()].filter((g) => g.length > 1).flat();
}
const wire = (plan, i) => [plan.get(i, 'iid') || '', plan.get(i, 'uidname') || '', int(plan.get(i, 'bus'))].join('|'),
  allZero = (plan, i, attrs) => attrs.every((k) => int(plan.get(i, k)) === 0);

// Sensors that have the same address as another one. Address 0 means not used.
export function repeatedAddresses(plan) {
  return groups(
    plan
      .live()
      .filter((e) => e.tag === 'fb')
      .map((e) => e.i),
    (i) => (allZero(plan, i, ['addr']) ? null : `${wire(plan, i)}|${int(plan.get(i, 'addr'))}`),
  );
}

export function check(plan) {
  const out = [],
    add = (level, title, text, els) => {
      if (els.length) out.push({ level, title: title(els.length), text, els });
    };
  const of = (tag) =>
    plan
      .live()
      .filter((e) => e.tag === tag)
      .map((e) => e.i);
  const zero = (i, ...a) => allZero(plan, i, a);
  const motor = plan
    .live()
    .filter((e) => plan.kind(e.i) === 'sw')
    .map((e) => e.i);

  add(
    'error',
    (n) => tr('check.sameId', { n }),
    tr('check.sameId.text'),
    groups(
      plan
        .live()
        .filter((e) => plan.id(e.i))
        .map((e) => e.i),
      (i) => `${plan.els[i].tag}|${plan.id(i)}`,
    ),
  );
  const fb = of('fb');
  add('error', (n) => tr('check.sameAddress', { n }), tr('check.sameAddress.text'), repeatedAddresses(plan));
  const refs = new Set(references(plan).map((r) => r.id));
  add(
    'error',
    (n) => tr('check.noSuchBlock', { n }),
    tr('check.noSuchBlock.text'),
    plan
      .live()
      .filter((e) => {
        const b = plan.get(e.i, 'blockid');
        return b && !refs.has(b);
      })
      .map((e) => e.i),
  );
  const occ = new Map(),
    over = new Set();
  for (const { i, tag } of plan.live()) {
    if (plan.hidden(i) || tag === 'tx') continue;
    const b = plan.box(i),
      z = plan.level(i);
    for (let x = b.x; x < b.x + b.w; x++)
      for (let y = b.y; y < b.y + b.h; y++) {
        const k = `${z}:${x}:${y}`;
        if (occ.has(k)) {
          over.add(i);
          over.add(occ.get(k));
        } else occ.set(k, i);
      }
  }
  add(
    'error',
    (n) => tr('check.overlap', { n }),
    tr('check.overlap.text'),
    [...over].sort((a, b) => a - b),
  );
  const broken = brokenRoutes(plan),
    shown = broken.slice(0, 5).map((r) => `${r.id || tr('noId')}: ${r.missing.join(', ')}`);
  if (broken.length)
    out.push({
      level: 'warning',
      title: tr('check.routes', { n: broken.length }),
      text: tr('check.routes.text'),
      items: broken.length > 5 ? [...shown, tr('check.routes.more', { n: broken.length - 5 })] : shown,
      els: [],
    });
  add(
    'warning',
    (n) => tr('check.turnoutAddress', { n }),
    tr('check.turnoutAddress.text'),
    motor.filter((i) => plan.shape(i).type !== 'accessory' && zero(i, 'addr1', 'port1')),
  );
  add(
    'warning',
    (n) => tr('check.slipAddress', { n }),
    tr('check.slipAddress.text'),
    motor.filter((i) => plan.shape(i).type === 'dcrossing' && zero(i, 'addr2', 'port2')),
  );
  add(
    'warning',
    (n) => tr('check.sensorAddress', { n }),
    tr('check.sensorAddress.text'),
    fb.filter((i) => zero(i, 'addr')),
  );
  const map = cellMap(plan);
  add(
    'warning',
    (n) => tr('check.deadEnd', { n }),
    tr('check.deadEnd.text'),
    of('bk').filter((i) => !plan.hidden(i) && plan.get(i, 'terminalstation') !== 'true' && deadEnd(plan, i, map)),
  );
  add(
    'warning',
    (n) => tr('check.trackAccessory', { n }),
    tr('check.trackAccessory.text'),
    of('tk').filter((i) => plan.get(i, 'type') === 'accessory'),
  );
  add(
    'note',
    (n) => tr('check.turnoutsTogether', { n }),
    tr('check.turnoutsTogether.text'),
    groups(
      plan
        .live()
        .map((e) => e.i)
        .filter((i) => plan.kind(i) === 'sw' || plan.shape(i).motor),
      (i) =>
        zero(i, 'addr1', 'port1')
          ? null
          : `${wire(plan, i)}|${['addr1', 'port1', 'gate1'].map((k) => int(plan.get(i, k))).join('|')}`,
    ),
  );
  add(
    'note',
    (n) => tr('check.ownSymbols', { n }),
    tr('check.ownSymbols.text'),
    plan
      .live()
      .filter((e) => plan.shape(e.i).custom)
      .map((e) => e.i),
  );
  return out;
}
