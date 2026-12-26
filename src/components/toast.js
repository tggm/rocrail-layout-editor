// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The short message near the bottom of the page.
import { state } from '../state.js';
import { $ } from '../dom.js';

let timer;
export function say(t, bad) {
  const s = $('toast');
  s.textContent = t;
  s.classList.toggle('bad', !!bad);
  // Above the buttons below the plan, which can have more than one row. A table has only the legend below it.
  const { top, height } = (
    state.view === 'tables' ? $('legend') : document.querySelector('.bar')
  ).getBoundingClientRect();
  s.style.bottom = height ? `${Math.max(16, innerHeight - top + 8)}px` : '';
  s.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(
    () => {
      s.hidden = true;
    },
    bad ? 9000 : 3500,
  );
}
export function hideToast() {
  $('toast').hidden = true;
}
