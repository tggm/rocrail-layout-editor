// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Shows a level, or brings elements into view.
import { state } from '../../state.js';
import { focusPlan } from '../../dom.js';
import { renderFind } from '../../components/find.js';
import { renderLevels } from '../../components/levels.js';
import { bounds, draw, select } from './canvas.js';
import { view, size, panelEnd, barStart, fit } from './zoom.js';
import { setTool } from './placing.js';

export function setLevel(z) {
  setTool(null);
  state.level = z;
  state.sel = new Set();
  renderLevels();
  draw();
  fit();
  renderFind();
}
export function showElements(els) {
  setTool(null);
  const z = state.plan.level(els[0]);
  if (z !== state.level && !els.some((i) => state.plan.level(i) === state.level)) setLevel(z);
  select(els.filter((i) => state.plan.level(i) === state.level));
  const b = bounds(state.sel),
    { w } = size(),
    x = b.x * view.k + view.x,
    y = b.y * view.k + view.y;
  if (x < 0 || y < panelEnd() + 2 || x + b.w * view.k > w || y + b.h * view.k > barStart() - 2)
    fit([...state.sel], view.k > 1 ? view.k : 1);
  focusPlan();
}
export function goTo(els) {
  if (els.length) showElements(els);
}
