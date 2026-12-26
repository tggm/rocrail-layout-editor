// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The list of changes that are not downloaded yet.
import { I18n } from '../lang/i18n.js';
import { fieldOf } from '../core/fields.js';
import { state } from '../state.js';
import { $, el } from '../dom.js';
import { kindName, cap } from '../names.js';

const { tr } = I18n;

// The three colour numbers of a tile count as one change.
export function changeList() {
  const out = [],
    seen = new Map(),
    hex = (v) =>
      v.some((n) => parseInt(n, 10))
        ? `#${v.map((n) => (parseInt(n, 10) || 0).toString(16).padStart(2, '0')).join('')}`
        : '';
  for (const c of state.plan.diff()) {
    if (!/^bg(red|green|blue)$/.test(c.attr || '')) {
      out.push(c);
      continue;
    }
    if (seen.has(c.i)) continue;
    seen.set(c.i, 1);
    out.push({
      i: c.i,
      attr: 'bg',
      before: hex(['bgred', 'bggreen', 'bgblue'].map((a) => state.plan.original(c.i, a))),
      after: state.plan.colour(c.i),
    });
  }
  return [...state.plan.levelDiff(), ...out];
}
// A value as Properties and the tables show it. Only a choice has another text than the file.
const shown = (field, value) =>
  field?.type === 'choice' && Object.hasOwn(field.options, value) ? field.options[value] : value || tr('empty');
export function openChanges() {
  const d = changeList(),
    label = {
      x: tr('changes.column'),
      y: tr('changes.row'),
      ori: tr('field.ori'),
      id: tr('id'),
      prev_id: tr('changes.previousId'),
    };
  $('c-empty').hidden = d.length > 0;
  $('c-table').hidden = !d.length;
  $('c-body').replaceChildren(
    ...d.slice(0, 2000).map((c) => {
      const field = c.level ? null : fieldOf(state.plan.els[c.i].tag, c.attr);
      return c.level
        ? el(
            'tr',
            {},
            el('td', { textContent: c.level.title || `Level ${c.level.z}` }),
            ...(c.whole
              ? [
                  el('td', {
                    colSpan: 3,
                    textContent: tr(c.whole === 'added' ? 'changes.levelAdded' : 'changes.levelRemoved'),
                  }),
                ]
              : [
                  el('td', { textContent: tr('changes.levelName') }),
                  el('td', { textContent: c.before || tr('empty') }),
                  el('td', { textContent: c.after }),
                ]),
          )
        : el(
            'tr',
            {},
            el('td', { textContent: state.plan.id(c.i) || state.plan.els[c.i].tag }),
            ...(c.whole
              ? [
                  el('td', {
                    colSpan: 3,
                    textContent: tr(c.whole === 'added' ? 'changes.added' : 'changes.removed', {
                      what: cap(kindName(state.plan.kind(c.i), 1)),
                    }),
                  }),
                ]
              : [
                  el('td', { textContent: label[c.attr] || field?.label || c.attr }),
                  el('td', { textContent: shown(field, c.before) }),
                  el('td', { textContent: shown(field, c.after) }),
                ]),
          );
    }),
  );
  $('changes').showModal();
}
