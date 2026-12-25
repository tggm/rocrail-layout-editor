// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The menu of the right mouse button. It shows a list of entries, and does not know what they do.
import { $, el, focusPlan } from '../dom.js';

// p: the place in the plan area, in pixels. items: for each entry its text, the key that does the same, and what it does.
export function showMenu(p, items) {
  const m = $('menu');
  m.replaceChildren(
    ...items.map(([t, hint, go]) => {
      const b = el(
        'button',
        { type: 'button' },
        el('span', { textContent: t }),
        el('span', { className: 'hint', textContent: hint }),
      );
      b.setAttribute('role', 'menuitem');
      b.onclick = () => {
        closeMenu();
        focusPlan();
        go();
      };
      return b;
    }),
  );
  m.hidden = false;
  const { clientWidth: w, clientHeight: h } = $('canvas');
  m.style.left = `${Math.max(8, Math.min(p.x, w - m.offsetWidth - 8))}px`;
  m.style.top = `${Math.max(8, Math.min(p.y, h - m.offsetHeight - 8))}px`;
  m.firstChild.focus({ preventScroll: true });
}
export const closeMenu = () => {
  $('menu').hidden = true;
};
export function startMenu() {
  $('menu').addEventListener('keydown', (e) => {
    const b = [...$('menu').children],
      n = b.indexOf(document.activeElement),
      s = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (s) {
      e.preventDefault();
      b[(n + s + b.length) % b.length].focus();
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (!$('menu').contains(e.target) && e.target !== $('canvas')) closeMenu();
  });
}
