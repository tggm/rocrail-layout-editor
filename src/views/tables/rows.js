// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Selecting rows of the table with the boxes at the left.
import { I18n } from '../../lang/i18n.js';
import { $, el } from '../../dom.js';
import { shown, settings, selectedRows } from './shown.js';

const { tr } = I18n;

export const pickBox = (label) => {
  const box = el('input', { type: 'checkbox' });
  box.setAttribute('aria-label', label);
  return box;
};
// range: from the row that was clicked last to this one. A row that is not shown any more is no start.
export function pickRow(i, on, range) {
  const { selected, anchor } = settings(),
    from = shown.order.indexOf(anchor),
    to = shown.order.indexOf(i),
    rows = range && from >= 0 ? shown.order.slice(Math.min(from, to), Math.max(from, to) + 1) : [i];
  for (const r of rows) selected[on ? 'add' : 'delete'](r);
  settings().anchor = i;
  paintPicked();
}
export function pickAll(on) {
  const { selected } = settings();
  for (const i of shown.order) selected[on ? 'add' : 'delete'](i);
  paintPicked();
}
// Marks the selected rows, and says how many rows are shown and selected.
export function paintPicked() {
  const { selected, filter } = settings(),
    n = selectedRows().length,
    // An element can be gone after undo. It is still selected when redo brings it back.
    hidden = [...selected].filter((i) => shown.cells.has(i)).length - n,
    all = $('table-head').querySelector('input');
  for (const row of $('table-body').rows) {
    const on = selected.has(Number(row.dataset.i));
    row.classList.toggle('picked', on);
    const box = row.cells[0].firstChild;
    if (box) box.checked = on;
  }
  // A table that is only read has no boxes.
  if (all) {
    all.checked = n > 0 && n === shown.order.length;
    all.indeterminate = n > 0 && !all.checked;
    all.disabled = !shown.order.length;
  }
  $('table-note').textContent = [
    ...(filter.trim() ? [`${tr('tables.shown', { n: shown.order.length, all: shown.cells.size })}.`] : []),
    ...(n ? [tr('tables.selected', { n })] : []),
    ...(hidden ? [tr('tables.hidden', { n: hidden })] : []),
  ].join(' ');
}
