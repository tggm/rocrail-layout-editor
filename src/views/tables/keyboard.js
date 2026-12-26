// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The keys that work in the tables. Those of a cell that is open for typing are in edit.js.
import { state } from '../../state.js';
import { $ } from '../../dom.js';
import { undo, redo } from '../../components/undo.js';
import { finishEdit } from './edit.js';
import { controlOf, neighbour } from './cells.js';
import { clearFilter } from './table.js';

// The arrow keys go from cell to cell.
function moveFocus(e, key) {
  const td = e.target.closest?.('#table-body th, #table-body td');
  if (!td) return;
  e.preventDefault();
  if (key === 'arrowleft' || key === 'arrowright') {
    neighbour(e.target, key === 'arrowleft')?.focus();
    return;
  }
  const step = key === 'arrowup' ? 'previousSibling' : 'nextSibling';
  // A cell can have nothing to go to, such as the sensors of a block without any.
  let row = td.parentNode[step];
  while (row && !controlOf(row.cells[td.cellIndex])) row = row[step];
  controlOf(row?.cells[td.cellIndex])?.focus();
}
// Whether the browser shows the options now. Then all keys are for them.
function isListOpen(list) {
  try {
    return list.matches(':open');
  } catch {
    // An older browser does not know :open.
    return false;
  }
}
// In a list that is closed, browsers change the value with the arrows and with letters, which is easy to miss.
// Here it changes only in the open list. Space, F4 and Alt + arrow open it in the browser, and Enter does it here.
function onListKey(e, k) {
  const arrow = /^arrow/.test(k);
  if (isListOpen(e.target) || k === ' ' || (e.altKey && arrow)) return;
  if (k === 'enter') {
    e.preventDefault();
    try {
      e.target.showPicker();
    } catch {
      // The browser cannot do this. The other keys still open the list.
    }
  } else if (arrow && !e.shiftKey && !e.ctrlKey && !e.metaKey) moveFocus(e, k);
  else if (arrow || k.length === 1 || ['home', 'end', 'pageup', 'pagedown'].includes(k)) e.preventDefault();
}
// Esc in an open list keeps the old value, as in the other cells. Chrome on Windows chooses the marked option instead.
// It shows only the release of the key to the page, after the change. Any other key in between means a finished choice.
function startEscape() {
  let steps = 0,
    chosen = null;
  document.addEventListener(
    'change',
    () => {
      steps = state.plan?.past.length;
    },
    true,
  );
  document.addEventListener('change', (e) => {
    chosen = e.target.matches('#table-body select') && state.plan.past.length > steps ? e.target : null;
  });
  document.addEventListener(
    'keydown',
    () => {
      chosen = null;
    },
    true,
  );
  document.addEventListener('keyup', (e) => {
    if (e.key === 'Escape' && chosen && e.target === chosen) undo();
    chosen = null;
  });
}
export function startTableKeyboard() {
  startEscape();
  document.addEventListener('keydown', (e) => {
    if (!state.plan || state.view !== 'tables' || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase(),
      ctrl = e.ctrlKey || e.metaKey,
      typing = e.target.matches('input:not([type=checkbox]), textarea');
    if (ctrl && k === 'f') {
      e.preventDefault();
      if (!finishEdit()) return;
      $('table-filter').focus();
      $('table-filter').select();
    } else if (typing) {
      if (k === 'escape' && e.target === $('table-filter')) {
        e.preventDefault();
        clearFilter();
      }
    } else if (ctrl && k === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (ctrl && k === 'y') {
      e.preventDefault();
      redo();
    } else if (e.target.matches('#table-body select') && !(ctrl && k.length === 1)) onListKey(e, k);
    else if (ctrl || e.altKey || e.shiftKey) return;
    else if (/^arrow/.test(k)) moveFocus(e, k);
    else if (k === 'f2' && e.target.matches('.cell')) {
      e.preventDefault();
      e.target.click();
    }
  });
}
