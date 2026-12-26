// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The buttons Plan and Tables: which of the two views is shown.
import { state } from '../state.js';
import { $, focusPlan } from '../dom.js';
import { hideColours } from '../components/colours.js';
import { closeMenu } from '../components/menu.js';
import { showLegend } from '../components/legend.js';
import { hideToast } from '../components/toast.js';
import { endDrag, setTool } from './plan/placing.js';
import { finishEdit } from './tables/edit.js';
import { openTables, leaveTables, forgetTables } from './tables/table.js';

// Draws everything of the plan view again.
let renderPlan;
// The plan changed while the tables were shown, and the plan view does not have it yet.
let stale = false;

// To be called after every change to the plan. The plan view waits while it is not shown.
export function planChanged() {
  if (state.view === 'plan') renderPlan();
  else stale = true;
}
function setView(name) {
  state.view = name;
  document.body.classList.toggle('tables', name === 'tables');
  for (const v of ['plan', 'tables']) $(`view-${v}`).setAttribute('aria-pressed', String(v === name));
  showLegend(null);
}
// Goes to the other view. The level, the selection and the zoom of the plan stay as they are.
// Does nothing while a cell of the table has a wrong value.
export function showView(name) {
  if (name === state.view || !finishEdit()) return;
  hideToast();
  if (name === 'tables') {
    endDrag();
    setTool(null);
    hideColours();
    closeMenu();
    setView(name);
    openTables();
    return;
  }
  leaveTables();
  setView(name);
  if (stale) renderPlan();
  stale = false;
}
// For another plan, or none: the plan view, and nothing is left of the tables of the last plan.
export function resetView() {
  forgetTables();
  stale = false;
  setView('plan');
}
export function startViewSwitch(parts) {
  ({ renderPlan } = parts);
  $('view-plan').onclick = () => {
    showView('plan');
    if (state.view === 'plan') focusPlan();
  };
  $('view-tables').onclick = () => showView('tables');
}
