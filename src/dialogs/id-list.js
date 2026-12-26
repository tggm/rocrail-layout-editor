// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The list of IDs to choose from, under an input of Properties or of a table.
import { I18n } from '../lang/i18n.js';
import { references } from '../core/rename.js';
import { state } from '../state.js';
import { el } from '../dom.js';
import { kindName } from '../names.js';

const { tr } = I18n;

// The IDs to choose from, under the input. Browsers draw their own list too differently: Firefox leaves out the IDs.
// scroller: the part of the page that scrolls with the input. onPick: called when an ID was chosen from the list.
export function refList(input, scroller, onPick) {
  const list = el('ul', { className: 'choices', id: `${input.id}-list`, hidden: true }),
    all = references(state.plan).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  let at = -1,
    place = '';
  for (const [k, v] of Object.entries({
    role: 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': 'false',
    'aria-controls': list.id,
  }))
    input.setAttribute(k, v);
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', tr('props.refs'));
  const close = () => {
    list.hidden = true;
    at = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };
  const pick = (id) => {
    input.value = id;
    close();
    input.dispatchEvent(new Event('input'));
    close();
    onPick?.();
  };
  const mark = (n) => {
    at = n;
    [...list.children].forEach((o, i) => o.setAttribute('aria-selected', String(i === n)));
    const o = list.children[n];
    if (o) {
      o.scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', o.id);
    }
  };
  const open = (filter) => {
    const q = filter ? input.value.trim().toLowerCase() : '',
      found = all.filter((r) => r.id.toLowerCase().includes(q));
    if (!found.length || (filter && found.some((r) => r.id === input.value.trim()) && found.length === 1)) {
      close();
      return;
    }
    list.replaceChildren(
      ...found.map((r, n) => {
        const o = el(
          'li',
          { id: `${list.id}-${n}` },
          el('strong', { textContent: r.id }),
          el('span', { textContent: kindName(r.tag, 1) }),
        );
        o.setAttribute('role', 'option');
        o.onclick = () => pick(r.id);
        return o;
      }),
    );
    const b = input.getBoundingClientRect(),
      below = innerHeight - b.bottom - 12,
      up = below < 200 && b.top > below;
    list.hidden = false;
    place = `${b.left} ${b.top}`;
    input.setAttribute('aria-expanded', 'true');
    Object.assign(list.style, {
      left: `${b.left}px`,
      width: `${b.width}px`,
      maxHeight: `${Math.min(300, up ? b.top - 12 : below)}px`,
      top: up ? '' : `${b.bottom + 4}px`,
      bottom: up ? `${innerHeight - b.top + 4}px` : '',
    });
    mark(found.findIndex((r) => !filter && r.id === input.value));
  };
  // Keeps the focus in the input while the mouse uses the list or its scroll bar.
  list.addEventListener('pointerdown', (e) => e.preventDefault());
  list.addEventListener('mousedown', (e) => e.preventDefault());
  input.addEventListener('click', () => {
    if (list.hidden) open(false);
    else close();
  });
  input.addEventListener('input', () => open(true));
  input.addEventListener('blur', close);
  // Not when the input itself did not move, such as after a move of the focus that scrolled.
  scroller.onscroll = () => {
    const { left, top } = input.getBoundingClientRect();
    if (`${left} ${top}` !== place) close();
  };
  input.addEventListener('keydown', (e) => {
    const n = list.children.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) open(false);
      else mark(e.key === 'ArrowDown' ? (at + 1) % n : (Math.max(at, 0) + n - 1) % n);
    } else if (e.key === 'Enter' && !list.hidden && at >= 0) {
      e.preventDefault();
      pick(list.children[at].firstChild.textContent);
    } else if (e.key === 'Escape' && !list.hidden) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  });
  return list;
}
