// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The colours of tiles: the buttons to choose one, and the panel that opens from the selection.
import { I18n } from '../lang/i18n.js';
import { state, refresh } from '../state.js';
import { $, el, focusPlan } from '../dom.js';

const { tr } = I18n;

const COLOURS = [
  ['yellow', '#ffe066'],
  ['orange', '#ffb35c'],
  ['red', '#ff8577'],
  ['pink', '#ff9fc6'],
  ['purple', '#cdb4f5'],
  ['blue', '#9cc4ff'],
  ['teal', '#8fd8d2'],
  ['green', '#a4dc97'],
  ['grey', '#c0c6c2'],
  ['white', '#ffffff'],
];
// The buttons to choose a colour. current: the colour now, '' for none, null when there are several.
export function swatches(current, pickColour) {
  const box = el('div', { className: 'swatches' }),
    other = el('input', { type: 'color', value: current || '#ffe066' }),
    none = el('button', { type: 'button', className: 'none', textContent: tr('colour.none') }),
    mark = (hex) =>
      box
        .querySelectorAll('button')
        .forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.hex ?? '') === hex)));
  for (const [key, hex] of COLOURS) {
    const name = tr(`colour.${key}`),
      b = el('button', { type: 'button', title: name });
    b.setAttribute('aria-label', name);
    b.dataset.hex = hex;
    b.style.setProperty('--c', hex);
    b.onclick = () => {
      mark(hex);
      pickColour(hex);
    };
    box.append(b);
  }
  none.onclick = () => {
    mark('');
    pickColour('');
  };
  other.onchange = () => {
    mark(other.value);
    pickColour(other.value);
  };
  box.append(el('label', {}, `${tr('colour.other')} `, other), none);
  if (current !== null) mark(current);
  return { box, mark };
}
// The colour of the selection, '' for none, null when there are several.
const colourNow = () => {
  const now = new Set([...state.sel].map((i) => state.plan.colour(i)));
  return now.size > 1 ? null : [...now][0];
};
// Shows another colour as chosen in the open panel.
let markPanel;
export function openColours() {
  const p = $('colours');
  if (!p.hidden) {
    p.hidden = true;
    return;
  }
  const { box, mark } = swatches(colourNow(), (hex) => {
    state.plan.apply(state.plan.colourChanges([...state.sel], hex));
    refresh();
  });
  markPanel = mark;
  p.replaceChildren(box);
  p.hidden = false;
  p.querySelector('button').focus();
}
// After a change, such as undo, the selection can have another colour.
export function renderColours() {
  if ($('colours').hidden) return;
  if (state.sel.size) markPanel(colourNow());
  else hideColours();
}
export function hideColours() {
  $('colours').hidden = true;
}
export function startColours() {
  $('sel-colour').onclick = openColours;
  $('colours').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      hideColours();
      focusPlan();
    }
  });
}
