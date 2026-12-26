// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Finding elements by their ID, an address, a text or any other value.
import { I18n } from '../lang/i18n.js';
import { fieldOf } from '../core/fields.js';
import { search } from '../core/find.js';
import { state } from '../state.js';
import { $, el, focusPlan } from '../dom.js';
import { nameOf } from '../names.js';

const { tr } = I18n;

// Selects elements and brings them into view. A piece that is being placed is put away.
let goTo;
export function renderFind() {
  const found = state.plan ? search(state.plan, $('find').value, $('find-in').value) : [],
    max = 50,
    note = $('find-note'),
    here = found.filter((f) => state.plan.level(f.i) === state.level),
    group = here.length ? here : found.filter((f) => state.plan.level(f.i) === state.plan.level(found[0].i));
  note.hidden = !$('find').value.trim();
  note.textContent = found.length
    ? tr(found.length > max ? 'find.countMax' : 'find.count', { n: found.length, max })
    : tr('find.none');
  $('find-all').hidden = found.length < 2;
  $('find-all').textContent = tr(group.length < found.length ? 'find.selectLevel' : 'find.selectAll', {
    n: group.length,
  });
  $('find-all').onclick = () => goTo(group.map((f) => f.i));
  $('find-list').replaceChildren(
    ...found.slice(0, max).map(({ i, attr, value }) => {
      const b = el(
        'button',
        { type: 'button' },
        el('strong', { textContent: state.plan.id(i) || tr('noId') }),
        el('span', {
          textContent: `${nameOf(i)}${attr === 'id' ? '' : `, ${fieldOf(state.plan.els[i].tag, attr)?.label || attr}: ${value.length > 60 ? `${value.slice(0, 60)}…` : value}`}`,
        }),
      );
      b.onclick = () => goTo([i]);
      return el('li', {}, b);
    }),
  );
}
export function startFind(parts) {
  ({ goTo } = parts);
  $('find').oninput = renderFind;
  $('find-in').onchange = renderFind;
  $('find').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('find-list').querySelector('button')?.click();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      $('find').value = '';
      renderFind();
      focusPlan();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      $('find').select();
    }
  });
}
