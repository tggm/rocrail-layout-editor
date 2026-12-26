// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The note below a cell: what is wrong with its value, or why Rocrail does not use it now.
import { $, el } from '../../dom.js';

export const newNote = (props = {}) => el('p', { className: 'cell-note', hidden: true, ...props });
// wrong: in red. The note must be on the page already.
export function writeNote(note, text, wrong) {
  note.textContent = text;
  note.hidden = !text;
  note.classList.toggle('error', wrong);
  // Next to the right edge of the table, it goes to the left.
  note.classList.remove('to-left');
  const view = $('table-view').getBoundingClientRect();
  note.classList.toggle('to-left', note.getBoundingClientRect().right > view.right - 20);
}
// For lists and boxes, as long as they have the focus. A cell for typing has its own note, see edit.js.
export function explain(td, { problem, unused }) {
  const text = problem || unused;
  if (!text) {
    stopExplaining(td);
    return;
  }
  const note = td.querySelector('.cell-note') ?? newNote();
  td.append(note);
  writeNote(note, text, !!problem);
}
export const stopExplaining = (td) => td.querySelector('.cell-note')?.remove();
