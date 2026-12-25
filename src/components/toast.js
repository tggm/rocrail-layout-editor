// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The short message near the bottom of the page.
import { $ } from '../dom.js';

let timer;
export function say(t, bad) {
  const s = $('toast');
  s.textContent = t;
  s.classList.toggle('bad', !!bad);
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
export function hideBadToast() {
  if ($('toast').classList.contains('bad')) $('toast').hidden = true;
}
