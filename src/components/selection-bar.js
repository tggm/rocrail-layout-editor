// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The panel above the plan that shows what is selected, with its buttons.
import { I18n } from '../lang/i18n.js';
import { state } from '../state.js';
import { $ } from '../dom.js';
import { count, nameOf, byKind } from '../names.js';

const { tr } = I18n;

export function renderSelection() {
  const n = state.sel.size,
    kinds = byKind([...state.sel]);
  $('selection').hidden = !n;
  if (n) {
    const [f] = state.sel;
    $('sel-title').textContent = n === 1 ? state.plan.id(f) || tr('noId') : tr('selection.count', { n });
    $('sel-detail').textContent = n === 1 ? nameOf(f) : kinds.map(([k, e]) => count(k, e.length)).join(', ');
  }
}
// turn: rotates the selection. select: selects other elements.
export function startSelectionBar({ openProperties, turn, select }) {
  $('sel-props').onclick = () => openProperties();
  $('sel-rotate').onclick = () => turn(true);
  $('sel-clear').onclick = () => select([]);
}
