// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The tabs of the levels, and the buttons to add, rename and delete one.
import { I18n } from '../lang/i18n.js';
import { levelList, freeLevel, removeLevel } from '../core/levels.js';
import { state, refresh } from '../state.js';
import { $, el, focusPlan } from '../dom.js';
import { say } from './toast.js';
import { askLevelName } from '../dialogs/level-name.js';

const { tr } = I18n;

// Shows another level.
let setLevel;
export function renderLevels() {
  $('level-tabs').replaceChildren(
    ...levelList(state.plan).map(({ z, title }) => {
      const b = el('button', { type: 'button', textContent: title, title });
      b.setAttribute('aria-pressed', String(z === state.level));
      b.onclick = () => {
        if (z !== state.level) setLevel(z);
        focusPlan();
      };
      return b;
    }),
  );
  $('level-tabs').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
// Undo, or deleting the last element, can take the level away.
export function keepLevel() {
  const zs = levelList(state.plan).map((l) => l.z);
  if (!zs.includes(state.level)) setLevel(zs.filter((z) => z < state.level).pop() ?? zs[0]);
  else renderLevels();
}
export function startLevels(parts) {
  ({ setLevel } = parts);
  $('level-new').onclick = () => {
    if (freeLevel(state.plan) === undefined) say(tr('levels.full'), true);
    else askLevelName(null);
  };
  $('level-rename').onclick = () => askLevelName(state.level);
  $('level-delete').onclick = () => {
    const all = levelList(state.plan),
      n = all.findIndex((l) => l.z === state.level),
      { title, count } = all[n];
    if (all.length < 2) {
      say(tr('levels.last'), true);
      return;
    }
    if (count) {
      say(tr('levels.notEmpty', { name: title, n: count }), true);
      return;
    }
    removeLevel(state.plan, state.level);
    setLevel((all[n - 1] || all[n + 1]).z);
    refresh();
    say(tr('levels.deleted', { name: title }));
  };
}
