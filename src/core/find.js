// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Finds elements by their ID, address or text.

// Finds elements by text. where: '' for the usual fields, 'id', 'blockid', 'addr', 'desc', or 'all' for every attribute.
// Addresses and track numbers must match exactly, the rest may match in part. Returns [{ i, attr, value }], best first.
export function search(plan, text, where = '') {
  const q = text.trim().toLowerCase(),
    out = [];
  if (!q) return out;
  const part =
      { '': ['id', 'blockid', 'desc', 'text', 'iid'], id: ['id'], blockid: ['blockid'], desc: ['desc', 'text'] }[
        where
      ] || [],
    exact =
      where === 'addr'
        ? ['addr', 'addr1', 'addr2']
        : where === '' && q !== '0'
          ? ['addr', 'addr1', 'addr2', 'tknr']
          : [];
  for (const { i, attrs } of plan.live()) {
    const names =
        where === 'all' ? [...new Set(['id', ...attrs.keys(), ...Object.keys(plan.edits.get(i) || {})])] : part,
      has = (a) => (plan.get(i, a) || '').toLowerCase();
    const attr = names.find((a) => has(a).includes(q)) || exact.find((a) => has(a) === q);
    if (!attr) continue;
    const v = has(attr);
    out.push({
      i,
      attr,
      value: plan.get(i, attr),
      rank: attr !== 'id' ? 3 : v === q ? 0 : v.startsWith(q) ? 1 : 2,
    });
  }
  return out.sort((a, b) => a.rank - b.rank).map(({ i, attr, value }) => ({ i, attr, value }));
}
