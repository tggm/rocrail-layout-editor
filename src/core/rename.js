// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Which elements name another one, and what changes with a new ID.
import { I18n } from '../lang/i18n.js';
import { DRAWN } from './shapes.js';

const { tr } = I18n;

// Elements whose ID a Block ID may name.
export const REFERENCED = ['bk', 'sb', 'fb', 'co', 'tt', 'seltab'];

// Elements whose ID a Block ID may point to.
export function references(plan) {
  return plan
    .live()
    .filter((e) => REFERENCED.includes(e.tag))
    .map((e) => ({ id: plan.id(e.i), tag: e.tag }))
    .filter((r) => r.id);
}

// The attributes of a block that name a signal. Edits can change them, and new blocks can have them.
const SIGNALS = ['signal', 'wsignal', 'signalR', 'wsignalR'];

// Places outside the tiles that mention an element by name: routes, block events, locomotives, signals of blocks and so on.
export function mentions(plan, i) {
  const id = plan.id(i);
  if (!id) return 0;
  const numeric = /^\d+$/.test(id),
    quoted = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    token = new RegExp(`(^|[\\[,;\\s])${quoted}($|[\\],;\\s]|[+-]\\])`);
  const inFile = plan.uses.filter(
    (u) =>
      u.owner !== i &&
      !(u.own && u.tag === 'bk' && SIGNALS.includes(u.name)) &&
      !(u.owner !== undefined && plan.els[u.owner].gone) &&
      !(u.name === 'blockid' && DRAWN.has(u.tag)) &&
      u.name !== 'routeids' &&
      !(numeric && !/(^id|ids?|^bk[abc]|signal|block)$/.test(u.name)) &&
      // Of an element of the plan, the value that it has now.
      token.test(u.own ? (plan.get(u.owner, u.name) ?? '') : u.value),
  ).length;
  const bySignal = plan
    .live()
    .filter((e) => e.i !== i && e.tag === 'bk')
    .flatMap((e) => SIGNALS.map((name) => plan.get(e.i, name) ?? ''))
    .filter((value) => token.test(value)).length;
  return inFile + bySignal;
}

export function blockIdUsers(plan, i) {
  const id = plan.id(i);
  return id
    ? plan
        .live()
        .filter((e) => e.i !== i && plan.get(e.i, 'blockid') === id)
        .map((e) => e.i)
    : [];
}

// Renames an element and the Block IDs that point to it. Only safe when mentions() is 0.
export function renameChanges(plan, i, name) {
  return [
    { i, attr: 'id', value: name },
    ...(plan.original(i, 'prev_id') !== undefined ? [{ i, attr: 'prev_id', value: name }] : []),
    ...blockIdUsers(plan, i).map((u) => ({ i: u, attr: 'blockid', value: name })),
  ];
}

export function idProblem(plan, i, name) {
  if (!name) return tr('id.empty');
  return plan.live().some((e) => e.i !== i && e.tag === plan.els[i].tag && plan.id(e.i) === name) ? tr('id.taken') : '';
}
