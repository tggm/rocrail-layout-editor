// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// What elements are called in the texts of the page.
import { I18n } from './lang/i18n.js';
import { state } from './state.js';

const { tr } = I18n;

const KINDS = ['tk', 'sw', 'x', 'fb', 'bk', 'sb', 'sg', 'co', 'tx', 'tt', 'seltab', 'dec', 'st'];
export const kindName = (k, n) => tr(`kind.${k}`, { n });
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const count = (k, n) => `${n} ${kindName(k, n)}`;
// What an element is, in words: "level crossing" reads better than "turnout" for accessories.
export const nameOf = (i) => {
  const k = state.plan.kind(i),
    s = state.plan.shape(i);
  return s.type === 'traverser'
    ? tr('kind.traverser')
    : s.road
      ? tr(`road.${s.type === 'accessory' ? 'accessory' : k}`)
      : s.type === 'accessory'
        ? tr('kind.accessory')
        : kindName(k, 1);
};
export const byKind = (els) =>
  KINDS.map((k) => [k, els.filter((i) => state.plan.kind(i) === k)]).filter(([, e]) => e.length);
