// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The buttons Undo and Redo.
import { state, refresh } from '../state.js';
import { $ } from '../dom.js';

export function renderUndo() {
  $('undo').disabled = !state.plan.past.length;
  $('redo').disabled = !state.plan.future.length;
}
export const undo = () => {
    if (state.plan.undo()) refresh();
  },
  redo = () => {
    if (state.plan.redo()) refresh();
  };
export function startUndo() {
  $('undo').onclick = undo;
  $('redo').onclick = redo;
}
