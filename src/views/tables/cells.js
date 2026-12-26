// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// What is inside a cell, by the type of its column. A cell is drawn once and then updated, so that it keeps the focus.
import { I18n } from '../../lang/i18n.js';
import { eventText } from '../../core/tables.js';
import { el } from '../../dom.js';
import { shown } from './shown.js';
import { explain } from './notes.js';

const { tr } = I18n;

// For screen readers: the column, the value, and what to know about it.
const notes = ({ problem, unused }) => [problem, unused].filter(Boolean);
const spoken = (column, cell) => [`${column.label}: ${cell.text || tr('empty')}`, ...notes(cell)].join('. ');
const option = (value, text) => el('option', { value, textContent: text });

// Opens for typing when it is clicked, see edit.js.
const typed = {
  draw: () =>
    el(
      'button',
      { type: 'button', className: 'cell' },
      el('span', { className: 'value' }),
      el('span', { className: 'mark' }),
    ),
  update(node, column, cell) {
    node.firstChild.textContent = cell.text;
    node.lastChild.textContent = cell.mark;
    node.setAttribute('aria-label', spoken(column, cell));
  },
};
// [[value, text]]. A block can also have no signal.
const optionsOf = (column) =>
  column.type === 'signal'
    ? [['', tr('tables.noSignalSet')], ...shown.signals.map((id) => [id, id])]
    : Object.entries(column.options);
// Has all its options only once it is used: a big plan has thousands of these lists.
const choice = {
  draw(column) {
    const node = el('select'),
      fill = () => {
        const now = node.value,
          options = optionsOf(column),
          unknown = [...node.options].filter((o) => o.value === now && options.every(([v]) => v !== now));
        node.replaceChildren(...unknown, ...options.map(([v, t]) => option(v, t)));
        node.value = now;
      };
    node.addEventListener('pointerdown', fill);
    node.addEventListener('focus', fill);
    return el('div', { className: 'choice' }, node, el('span', { className: 'mark' }));
  },
  update(box, column, cell) {
    const [node, mark] = box.children,
      text = cell.text || (column.type === 'signal' ? tr('tables.noSignalSet') : ''),
      mine = [...node.options].find((o) => o.value === cell.value);
    if (mine) mine.textContent = text;
    else node.append(option(cell.value, text));
    mark.textContent = cell.mark;
    node.value = cell.value;
    node.setAttribute('aria-label', [column.label, ...notes(cell)].join('. '));
  },
};
const yesNo = {
  draw: () => el('label', { className: 'yes-no' }, el('input', { type: 'checkbox' }), el('span')),
  update(node, column, cell) {
    const [box, text] = node.children;
    box.checked = cell.value === 'true';
    // An unknown value stays in the file until someone clicks the box.
    box.indeterminate = !!cell.problem;
    box.setAttribute('aria-label', cell.problem ? spoken(column, cell) : column.label);
    text.textContent = cell.text;
  },
};
const readOnly = {
  draw: () => el('span', { className: 'value' }),
  update(node, column, cell) {
    node.textContent = cell.text;
  },
};
// Shows the element on the plan when it is clicked.
const link = {
  draw: () => el('button', { type: 'button', className: 'link', title: tr('tables.show') }),
  update(node, column, cell) {
    node.textContent = cell.text || tr('noId');
  },
};
// Elements, one below the other or side by side. Each one shows its element on the plan when it is clicked.
const items = {
  draw: (column) => el('ul', { className: `items ${column.type}` }),
  update(node, column, { items }) {
    const at = [...node.querySelectorAll('button')].indexOf(document.activeElement);
    node.replaceChildren(
      ...items.map((item) => {
        const id = item.id || tr('noId'),
          known = item.i !== undefined,
          li = el(
            'li',
            {},
            known ? el('button', { type: 'button', className: 'link', title: tr('tables.show') }, id) : id,
          );
        if (known) li.firstChild.dataset.show = item.i;
        const note = column.type === 'events' ? eventText(item) : item.note;
        if (note) li.append(el('span', { className: 'value', textContent: note }));
        if (item.missing ?? !known) li.append(el('span', { className: 'mark', textContent: tr('tables.missing') }));
        return li;
      }),
    );
    if (at >= 0) (node.querySelectorAll('button')[at] ?? node.querySelector('button'))?.focus({ preventScroll: true });
  },
};
// By the type of the column. A type that is not here is only shown as text.
const CONTENT = {
  id: link,
  text: typed,
  int: typed,
  ref: typed,
  choice,
  signal: choice,
  bool: yesNo,
  sensors: items,
  events: items,
  'route-id': items,
  'route-from': items,
  'route-to': items,
  'route-commands': items,
};
const contentOf = (column) => CONTENT[column.type] ?? readOnly;

export function updateCell(td, column, cell) {
  contentOf(column).update(td.firstChild, column, cell);
  td.classList.toggle('differs', cell.differs);
  td.classList.toggle('wrong', !!cell.problem);
  td.classList.toggle('unused', !!cell.unused);
  td.classList.toggle('none', column.type === 'signal' && !cell.value);
  if (td.querySelector('.cell-note')) explain(td, cell);
  // Long texts are cut, and the note of a problem is short.
  if (column.type !== 'id' && !cell.items) td.title = [cell.text, ...notes(cell)].filter(Boolean).join('\n');
}
export function drawCell(td, column, cell) {
  td.replaceChildren(contentOf(column).draw(column));
  updateCell(td, column, cell);
}

// Whether a cell looks the same with both.
export const sameCell = (a, b) =>
  ['value', 'text', 'differs', 'problem', 'unused'].every((k) => a?.[k] === b[k]) &&
  JSON.stringify(a.items) === JSON.stringify(b.items);

// What can have the focus in a cell.
const CONTROL = 'button, input, select, textarea';
export const controlOf = (td) => td?.querySelector(CONTROL) ?? null;
// The next one in the table, or the one before.
export function neighbour(control, back) {
  const all = [...control.closest('tbody').querySelectorAll(CONTROL)];
  return all[all.indexOf(control) + (back ? -1 : 1)] ?? null;
}
