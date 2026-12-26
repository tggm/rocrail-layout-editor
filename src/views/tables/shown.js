// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// What the table shows: its columns, its rows in their order, and the rows that are selected. Nothing here touches the page.
import { tableColumns, tableRows, sortRows, filterRows, differentColumns, signalChoices } from '../../core/tables.js';
import { state } from '../../state.js';

// tag: the elements of the table, 'bk', 'fb' or 'st'. columns: from tableColumns(). cells: the cells of each element, by its number.
// For routes the number is the place in plan.routes.
// order: the numbers of the elements that are shown, from top to bottom. signals: the IDs that a block can have as signal.
// left: the names of the columns that are left out, see chooseColumns().
export const shown = { tag: null, columns: [], left: new Set(), cells: new Map(), order: [], signals: [] };

// What each table keeps until the plan is closed, by tag.
let kept = {};
// tab: the group of columns. selected: numbers of elements. anchor: the row that was clicked last. scroll: where the table is scrolled to.
export const settings = () =>
  (kept[shown.tag] ??= {
    tab: 'main',
    sort: { name: 'id', descending: false },
    filter: '',
    // Only the columns where the rows differ, and in the tab with all fields only the names with this text.
    onlyDifferent: false,
    field: '',
    selected: new Set(),
    anchor: null,
    scroll: { left: 0, top: 0 },
  });
export function forgetAll() {
  kept = {};
  Object.assign(shown, { tag: null, columns: [], left: new Set(), cells: new Map(), order: [], signals: [] });
}

// The column that the rows are sorted by, and the direction. A tab without that column is sorted by ID,
// and the choice is kept for the tabs that have it.
export function sorting() {
  const { name, descending } = settings().sort,
    column = shown.columns.find((c) => c.name === name);
  return column ? { column, descending } : { column: shown.columns[0], descending: false };
}
// Sorted, and without the rows that the filter hides. keep: an element that stays all the same.
function arranged(rows, keep) {
  const { column, descending } = sorting();
  const found = new Set(filterRows(rows, shown.columns, settings().filter));
  return sortRows(
    rows.filter((r) => found.has(r) || r.i === keep),
    column,
    descending,
  ).map((r) => r.i);
}

// Decides which columns are shown. Only for another tab or another choice: a column must not go away during the work.
// The ID and the description always stay.
export function chooseColumns() {
  const { tab, onlyDifferent, field } = settings(),
    all = tableColumns(shown.tag, tab, state.plan).slice(2),
    q = tab === 'all' ? field.trim().toLowerCase() : '',
    keep = new Set(
      onlyDifferent ? differentColumns(tableRows(state.plan, shown.tag, tab), all) : all.map((c) => c.name),
    );
  shown.left = new Set(all.map((c) => c.name).filter((name) => !keep.has(name) || !name.toLowerCase().includes(q)));
}

// Reads the columns and the values. The order of the rows stays as it is.
function read() {
  shown.columns = tableColumns(shown.tag, settings().tab, state.plan).filter((c) => !shown.left.has(c.name));
  shown.signals = signalChoices(state.plan);
  const rows = tableRows(state.plan, shown.tag, settings().tab);
  shown.cells = new Map(rows.map((r) => [r.i, r.cells]));
  return rows;
}
// Reads everything and puts the rows in order. Only for a new table, a new order or another filter:
// a row must not jump away while someone works on it.
export function arrange(keep) {
  shown.order = arranged(read(), keep);
}
// After a change to the plan: rows that are gone leave, and new ones go next to the row they would follow.
export function readChanges() {
  const rows = read(),
    old = new Set(shown.order);
  shown.order = shown.order.filter((i) => shown.cells.has(i));
  if (rows.every((r) => old.has(r.i))) return;
  let before = -1;
  for (const i of arranged(rows)) {
    const at = shown.order.indexOf(i);
    if (at >= 0) before = at;
    else if (!old.has(i)) shown.order.splice(++before, 0, i);
  }
}

// The selected rows that are shown. A row that the filter hides is never changed.
export const selectedRows = () => shown.order.filter((i) => settings().selected.has(i));
// The rows that a new value in this row is for.
export const rowsFor = (i) => (settings().selected.has(i) ? selectedRows() : [i]);
