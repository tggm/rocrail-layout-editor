// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Changing values in the table: the cell that is open for typing, and the change to one or more rows.
import { I18n } from '../../lang/i18n.js';
import { tableChanges } from '../../core/tables.js';
import { numberChanges } from '../../core/table-tools.js';
import { state, refresh } from '../../state.js';
import { $, el } from '../../dom.js';
import { say } from '../../components/toast.js';
import { refList } from '../../dialogs/id-list.js';
import { shown, rowsFor } from './shown.js';
import { newNote, writeNote } from './notes.js';
import { drawCell, updateCell, controlOf, neighbour } from './cells.js';

const { tr } = I18n;

// The cell that is open for typing, or null: { i, column, td, input, note, start, chosen }.
// start: what the input had before any typing. That can be another text than in the plan, for example without line breaks.
// chosen: the value was picked from a list, so it counts even when it is the old one.
let open = null;
const cellNow = () => shown.cells.get(open.i)[open.column.name],
  changed = () => open.chosen || open.input.value !== open.start;
export const isOpen = (td) => open?.td === td;
// The element whose cell is open.
export const openRow = () => open?.i;
// Whether there is something typed that the plan does not have yet.
export const unfinished = () => !!open && changed();

// What to know about the cell while nothing is wrong with the text.
const hint = () => cellNow().unused || (open.input.tagName === 'TEXTAREA' ? tr('tables.lines') : '');
// A text with several lines keeps the kind of line break that it has in the plan.
const typed = () =>
  open.input.tagName === 'TEXTAREA'
    ? open.input.value.replace(/\n/g, cellNow().value.match(/\r\n|\r|\n/)[0])
    : open.input.value;
function showNote(text, wrong) {
  open.input.setAttribute('aria-invalid', String(wrong));
  writeNote(open.note, text, wrong);
  if (wrong) open.td.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
// Moves the table sideways when a part of the cell is under the columns that stay in place, or outside.
function showWhole(td) {
  const view = $('table-view'),
    edge = view.getBoundingClientRect().left,
    { left, right } = td.getBoundingClientRect(),
    under = left - edge - parseFloat(getComputedStyle(view).scrollPaddingLeft);
  if (getComputedStyle(td).position === 'sticky') return;
  if (under < 0) view.scrollLeft += under;
  else view.scrollLeft += Math.max(0, Math.min(under, right - edge - view.clientWidth));
}
function recheck() {
  const { error } = plannedFor(open.i, open.column, typed());
  showNote(error || hint(), !!error);
}
function close() {
  const { i, column, td } = open;
  // First, because taking the input away also makes it lose the focus.
  open = null;
  drawCell(td, column, shown.cells.get(i)[column.name]);
}
// For a cell whose row is gone, or a table that is no longer shown.
export function dropEdit() {
  open = null;
}

// Gives the row a new value, and all other selected rows when it is one of them. That is one undo step.
function plannedFor(i, column, value) {
  const els = rowsFor(i);
  return { els, ...tableChanges(state.plan, els, column.name, value) };
}
function apply({ els, changes, skipped }, value) {
  if (!changes.length) return;
  const n = state.plan.apply(changes);
  refresh();
  if (els.length > 1)
    say(
      [tr('props.changed', { n }), ...(skipped.length ? [tr('props.skipped', { id: value.trim() })] : [])].join('. '),
    );
}
// For yes/no and choices, which have no wrong values. Nothing changes while another cell has one.
export function setValue(i, column, value, td) {
  if (finishEdit()) apply(plannedFor(i, column, value), value);
  updateCell(td, column, shown.cells.get(i)[column.name]);
}

// Closes the cell without its typing.
export const closeEdit = () => {
  if (open) close();
};
// Gives the selected rows numbers that count up, from the top of the table to the bottom, starting with what was typed.
function numberRows() {
  const { i, column, input, td } = open,
    { changes, error } = numberChanges(state.plan, rowsFor(i), column.name, input.value);
  if (error) {
    showNote(error, true);
    input.focus({ preventScroll: true });
    return;
  }
  close();
  const n = state.plan.apply(changes);
  if (n) refresh();
  say(tr('props.changed', { n }));
  controlOf(td)?.focus({ preventScroll: true });
}
// Below the cell, when several rows are selected.
function numberButton() {
  const b = el('button', {
    type: 'button',
    id: 'cell-number',
    textContent: tr('tables.number', { n: rowsFor(open.i).length }),
  });
  // The cell keeps the focus, so that it is not closed before the click arrives.
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', numberRows);
  return b;
}

// Writes what was typed and closes the cell. With a wrong value the cell stays open and says what is wrong.
function keep() {
  if (!changed()) {
    close();
    return true;
  }
  const value = typed(),
    plan = plannedFor(open.i, open.column, value);
  if (plan.error) {
    open.chosen = false;
    showNote(plan.error, true);
    return false;
  }
  close();
  apply(plan, value);
  return true;
}
// To be called before anything that needs the finished plan, or that would take the open cell away.
// Says whether it may go on: with a wrong value it goes back to the cell instead.
export function finishEdit() {
  if (!open || keep()) return true;
  open.input.focus({ preventScroll: true });
  say(tr('tables.fixFirst'), true);
  return false;
}
function onKey(e) {
  // The list of IDs has used the key.
  if (e.defaultPrevented || e.isComposing) return;
  const { td } = open;
  if (e.key === 'Enter' && e.shiftKey && open.input.tagName === 'TEXTAREA') return;
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && $('cell-number')) {
    e.preventDefault();
    numberRows();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (keep()) controlOf(td).focus();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    close();
    controlOf(td).focus();
  } else if (e.key === 'Tab') {
    e.preventDefault();
    if (!keep()) return;
    const next = neighbour(controlOf(td), e.shiftKey) ?? controlOf(td);
    next.focus();
    // Typing goes on in the next cell.
    if (next.matches('.cell') && next !== controlOf(td)) next.click();
  }
}
// before: the text and the start of this cell, when the table is drawn again.
export function openCell(i, column, td, before) {
  const cell = shown.cells.get(i)[column.name],
    // An input would take the line breaks out of the text.
    lines = column.type === 'text' && /[\r\n]/.test(cell.value),
    input = el(lines ? 'textarea' : 'input', { id: 'cell-input', autocomplete: 'off', spellcheck: false }),
    note = newNote({ id: 'cell-note' });
  input.value = cell.value;
  const start = before?.start ?? input.value;
  if (before) input.value = before.text;
  if (column.type === 'int') input.inputMode = 'numeric';
  input.setAttribute('aria-label', column.label);
  input.setAttribute('aria-describedby', note.id);
  note.setAttribute('role', 'status');
  open = { i, column, td, input, note, start, chosen: false };
  td.replaceChildren(input, note);
  td.removeAttribute('title');
  writeNote(note, cell.problem || hint(), !!cell.problem);
  if (column.type === 'ref')
    td.append(
      refList(input, $('table-view'), () => {
        open.chosen = true;
        if (keep()) controlOf(td).focus();
      }),
    );
  if (column.count && rowsFor(i).length > 1) td.append(numberButton());
  input.addEventListener('keydown', onKey);
  input.addEventListener('input', () => {
    if (input.getAttribute('aria-invalid') === 'true') recheck();
  });
  input.addEventListener('blur', () => {
    // When the whole window loses the focus, the cell stays open.
    if (open?.input === input && document.activeElement !== input) keep();
  });
  if (before) {
    recheck();
    return;
  }
  // It was visible enough to be clicked. Scrolling would move the rows away from under the mouse.
  showWhole(td);
  input.focus({ preventScroll: true });
  input.select();
  if (column.type === 'ref') input.click();
}
// Draws the open cell again in a new table, with what was typed. cellOf: finds a cell by the element and the column.
export function reopen(cellOf) {
  if (!open) return;
  const { i, column, input, start } = open,
    td = cellOf(i, column.name);
  if (td)
    openCell(
      i,
      shown.columns.find((c) => c.name === column.name),
      td,
      { text: input.value, start },
    );
  else open = null;
}
