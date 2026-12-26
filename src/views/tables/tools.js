// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The table and spreadsheets: pasting cells, and the CSV file.
import { I18n } from '../../lang/i18n.js';
import { csvText, parseCells, pasteChanges } from '../../core/table-tools.js';
import { tableList } from '../../core/tables.js';
import { state, refresh } from '../../state.js';
import { $, saveFile } from '../../dom.js';
import { say } from '../../components/toast.js';
import { shown, rowsFor } from './shown.js';
import { finishEdit, closeEdit, isOpen } from './edit.js';

const { tr } = I18n;

function paste(i, column, text) {
  let cells = parseCells(text),
    els = shown.order.slice(shown.order.indexOf(i));
  // One value goes to all selected rows, as when it is typed.
  if (cells.length === 1 && cells[0].length === 1) {
    els = rowsFor(i);
    cells = els.map(() => cells[0]);
  }
  const columns = shown.columns.slice(shown.columns.indexOf(column));
  if (columns.slice(0, Math.max(...cells.map((r) => r.length))).every((c) => c.readOnly)) {
    say(tr('tables.paste.readOnly'), true);
    return;
  }
  const { changes, error, left } = pasteChanges(state.plan, els, columns, cells);
  if (error) {
    say(error, true);
    return;
  }
  const n = state.plan.apply(changes);
  if (n) refresh();
  say([tr('props.changed', { n }), ...(left ? [tr('tables.paste.left', { n: left })] : [])].join('. '));
}
function onPaste(e) {
  if (!state.plan || state.view !== 'tables' || document.querySelector('dialog[open]')) return;
  const td = e.target.closest?.('#table-body th, #table-body td'),
    column = shown.columns[td?.cellIndex - 1],
    text = e.clipboardData?.getData('text/plain');
  if (!column || !text) return;
  // In a cell that is open, one value is pasted as in any other field. Several ones take the place of the typing.
  if (isOpen(td)) {
    const cells = parseCells(text);
    if (cells.length === 1 && cells[0].length === 1) return;
    if (e.target.matches('textarea') && !text.includes('\t')) return;
    closeEdit();
  } else if (!finishEdit()) return;
  e.preventDefault();
  paste(Number(td.parentNode.dataset.i), column, text);
}
// The rows that are shown, in their order. Spreadsheets expect a semicolon where the comma is in the numbers.
function saveCsv() {
  if (!finishEdit()) return;
  const separator = (1.5).toLocaleString(navigator.language).includes(',') ? ';' : ',',
    { label } = tableList(state.plan).find((t) => t.tag === shown.tag),
    name = `${state.plan.name.replace(/\.xml$/i, '')}-${label.toLowerCase()}.csv`;
  // The mark at the start tells a spreadsheet that the text is UTF-8.
  saveFile(name, `\ufeff${csvText(state.plan, shown.tag, shown.order, separator)}`, 'text/csv');
  say(tr('tables.csv.done', { name }));
}
export function startTools() {
  document.addEventListener('paste', onPaste);
  $('table-csv').onclick = saveCsv;
}
