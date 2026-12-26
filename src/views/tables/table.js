// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The table: its rows, the filter above it, and what a click does. It takes any list of columns.
import { I18n } from '../../lang/i18n.js';
import { tableList, isReadOnly } from '../../core/tables.js';
import { state } from '../../state.js';
import { $, el } from '../../dom.js';
import { showLegend } from '../../components/legend.js';
import { shown, settings, sorting, arrange, chooseColumns, readChanges, forgetAll } from './shown.js';
import { updateCell, drawCell, controlOf, sameCell } from './cells.js';
import { finishEdit, dropEdit, openCell, openRow, reopen, setValue, isOpen } from './edit.js';
import { drawHead, paintSort } from './head.js';
import { drawTabs, drawHint, startTabs } from './tabs.js';
import { explain, stopExplaining } from './notes.js';
import { startTools } from './tools.js';
import { pickBox, pickRow, pickAll, paintPicked } from './rows.js';

const { tr } = I18n;

// The row of each element, by its number.
let trs = new Map();
const cellOf = (i, name) => trs.get(i)?.cells[1 + shown.columns.findIndex((c) => c.name === name)];
const scroller = $('table-view');

// ---------- drawing ----------
function drawRow(i) {
  const cells = shown.cells.get(i),
    pick = el('td', { className: 'pick' }),
    row = el('tr', {}, pick);
  if (!isReadOnly(shown.tag)) pick.append(pickBox(tr('tables.selectRow', { id: cells.id.text || tr('noId') })));
  row.dataset.i = i;
  for (const c of shown.columns) {
    const td = el(c.name === 'id' ? 'th' : 'td');
    if (c.name === 'id') td.scope = 'row';
    drawCell(td, c, cells[c.name]);
    row.append(td);
  }
  return row;
}
// Puts the rows on the page in their order. Rows that were drawn before are used again.
function placeRows() {
  for (const i of shown.order) if (!trs.has(i)) trs.set(i, drawRow(i));
  $('table-body').replaceChildren(...shown.order.map((i) => trs.get(i)));
  $('table-empty').hidden = shown.order.length > 0;
  $('table-empty').textContent = tr(shown.cells.size ? 'tables.noMatch' : 'tables.empty');
  paintPicked();
}
function drawTable() {
  trs = new Map();
  drawTabs();
  drawHead();
  $('table-filter').value = settings().filter;
  $('only-different').checked = settings().onlyDifferent;
  // Not while someone types in it: the cursor would move.
  if (document.activeElement !== $('field-search')) $('field-search').value = settings().field;
  placeRows();
}

// ---------- showing ----------
function showTable(tag) {
  shown.tag = tag;
  state.readOnlyTable = isReadOnly(tag);
  showLegend(null);
  chooseColumns();
  arrange();
  drawTable();
  scroller.scrollTo(settings().scroll);
}
// Another group of columns of the same table. It starts at the left, and at the same height.
function showTab(name) {
  if (!finishEdit()) return;
  const { scrollTop: top } = scroller;
  settings().tab = name;
  chooseColumns();
  arrange();
  drawTable();
  scroller.scrollTo({ left: 0, top });
}
// After another choice of what to show, in this tab.
function changeColumns(choice) {
  if (!finishEdit()) return false;
  Object.assign(settings(), choice);
  chooseColumns();
  arrange();
  drawTable();
  scroller.scrollLeft = 0;
  return true;
}
const keepScroll = () => {
  settings().scroll = { left: scroller.scrollLeft, top: scroller.scrollTop };
};
// Shows the table of the last time, or the first one that has rows.
export function openTables() {
  const list = tableList(state.plan);
  showTable(shown.tag ?? (list.find((t) => t.count) ?? list[0]).tag);
}
export function leaveTables() {
  keepScroll();
  dropEdit();
  trs = new Map();
  $('table-body').replaceChildren();
}
export function forgetTables() {
  dropEdit();
  forgetAll();
  trs = new Map();
  for (const part of ['table-tabs', 'block-tabs', 'table-hint', 'table-cols', 'table-head', 'table-body'])
    $(part).replaceChildren();
}
// After a language change: all texts are new, so the order and the filter can give other rows. An open cell stays.
export function redrawTables() {
  if (state.view !== 'tables') return;
  const { scrollLeft: left, scrollTop: top } = scroller;
  arrange(openRow());
  drawTable();
  reopen(cellOf);
  scroller.scrollTo({ left, top });
}
// After every change to the plan. Only the cells that are different are drawn, so the scroll place and the focus stay.
export function updateTables() {
  if (state.view !== 'tables') return;
  const before = shown.cells,
    order = shown.order,
    focused = document.activeElement.closest?.('#table-body tr'),
    place = focused && [focused.sectionRowIndex, document.activeElement.closest('th, td').cellIndex];
  readChanges();
  for (const [i, row] of trs) {
    const cells = shown.cells.get(i),
      old = before.get(i);
    if (!cells) {
      if (isOpen([...row.cells].find(isOpen))) dropEdit();
      trs.delete(i);
      continue;
    }
    shown.columns.forEach((c, n) => {
      const a = old?.[c.name],
        b = cells[c.name],
        td = row.cells[n + 1];
      if (!isOpen(td) && !sameCell(a, b)) updateCell(td, c, b);
    });
  }
  // Not the tabs: the click on a tab that finishes a cell would be lost.
  drawHint();
  if (order.length === shown.order.length && order.every((i, n) => i === shown.order[n])) return;
  // Undo and redo can also take rows away or bring them back.
  const { scrollLeft: left, scrollTop: top } = scroller;
  placeRows();
  drawTabs();
  scroller.scrollTo({ left, top });
  if (place) {
    const rows = $('table-body').rows,
      row = trs.has(Number(focused.dataset.i)) ? focused : rows[Math.min(place[0], rows.length - 1)];
    controlOf(row?.cells[place[1]])?.focus({ preventScroll: true });
  }
}

// ---------- what a click does ----------
function sortBy(name) {
  const { column, descending } = sorting();
  settings().sort = { name, descending: column.name === name && !descending };
  arrange();
  paintSort();
  placeRows();
  scroller.scrollTop = 0;
}
function filterBy(text) {
  if (!finishEdit()) {
    $('table-filter').value = settings().filter;
    return;
  }
  settings().filter = text;
  arrange();
  placeRows();
  scroller.scrollTop = 0;
}
// The cell that an event is about: { i, td, column }, or null.
function cellAt(e) {
  const td = e.target.closest('th, td'),
    row = td?.parentNode;
  return row?.dataset.i ? { i: Number(row.dataset.i), td, column: shown.columns[td.cellIndex - 1] } : null;
}
// showOnPlan: goes to the plan and selects an element there.
export function startTables({ showOnPlan }) {
  // While a cell has a wrong value, nothing else in the table or above it works.
  for (const part of [$('view-row'), $('block-bar'), scroller])
    part.addEventListener(
      'click',
      (e) => {
        if (isOpen(e.target.closest('td')) || !e.target.closest('button, input, select, td.pick') || finishEdit())
          return;
        e.preventDefault();
        e.stopPropagation();
      },
      true,
    );
  startTabs({
    showTable(tag) {
      keepScroll();
      showTable(tag);
    },
    showTab,
  });
  $('table-head').addEventListener('click', (e) => {
    const { name } = e.target.closest('th')?.dataset ?? {};
    if (name && e.target.closest('button')) sortBy(name);
    else if (e.target.matches('input')) pickAll(e.target.checked);
  });
  $('table-body').addEventListener('click', (e) => {
    const at = cellAt(e);
    if (!at) return;
    const { i, td, column } = at;
    if (!column) {
      // The whole cell works as the box.
      const box = td.firstChild;
      pickRow(i, e.target === box ? box.checked : !box.checked, e.shiftKey);
    } else if (column.type === 'id') {
      if (e.target.matches('button')) showOnPlan(i);
    } else if (e.target.dataset.show) {
      showOnPlan(Number(e.target.dataset.show));
    } else if (e.target.closest('.cell')) openCell(i, column, td);
  });
  $('table-body').addEventListener('change', (e) => {
    const at = cellAt(e);
    // The input of an open cell also reports a change, when it is taken away.
    if (!at?.column || !e.target.matches('.yes-no input, select')) return;
    setValue(at.i, at.column, e.target.type === 'checkbox' ? String(e.target.checked) : e.target.value, at.td);
  });
  $('table-body').addEventListener('focusin', (e) => {
    const at = cellAt(e);
    if (at?.column && e.target.matches('select, .yes-no input')) explain(at.td, shown.cells.get(at.i)[at.column.name]);
  });
  $('table-body').addEventListener('focusout', (e) => {
    if (e.target.matches('select, .yes-no input')) stopExplaining(e.target.closest('td'));
  });
  $('table-filter').addEventListener('input', (e) => filterBy(e.target.value));
  $('only-different').addEventListener('change', (e) => {
    if (!changeColumns({ onlyDifferent: e.target.checked })) e.target.checked = settings().onlyDifferent;
  });
  $('field-search').addEventListener('input', (e) => {
    if (!changeColumns({ field: e.target.value })) e.target.value = settings().field;
  });
  startTools();
}
export const clearFilter = () => {
  $('table-filter').value = '';
  filterBy('');
};
