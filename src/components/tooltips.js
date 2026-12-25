// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The tooltips of the buttons that have a longer explanation.
import { $ } from '../dom.js';

// They open to the right of the left edge of a button, and move left when the plan area ends before they do. Esc hides them.
export function startTooltips() {
  document.querySelectorAll('.has-tip').forEach((t) => {
    const tip = t.querySelector('.tip'),
      place = () => {
        tip.style.left = `${Math.min(0, $('stage').getBoundingClientRect().right - 16 - tip.offsetWidth - t.getBoundingClientRect().left)}px`;
      };
    for (const e of ['pointerenter', 'focusin']) t.addEventListener(e, place);
    for (const e of ['pointerleave', 'focusout']) t.addEventListener(e, () => t.classList.remove('quiet'));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && t.matches(':hover, :focus-within')) t.classList.add('quiet');
    });
  });
}
