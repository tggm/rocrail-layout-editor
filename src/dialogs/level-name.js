// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The window that asks for the name of a level.
import { I18n } from '../lang/i18n.js';
import { levelList, freeLevel, levelNameProblem, addLevel, renameLevel } from '../core/levels.js';
import { state, refresh } from '../state.js';
import { $ } from '../dom.js';
import { say } from '../components/toast.js';

const { tr } = I18n;

// One dialog for a new level and for a new name. renaming: the number of the level, or null for a new one.
let renaming = null;
export function askLevelName(z) {
  renaming = z;
  $('l-title').textContent = z === null ? tr('levels.newTitle') : tr('levels.renameTitle');
  $('l-ok').textContent = z === null ? tr('levels.add') : tr('levels.rename');
  $('l-note').textContent = '';
  $('l-name').value =
    z === null ? `Level ${freeLevel(state.plan)}` : levelList(state.plan).find((l) => l.z === z).title;
  $('level-name').showModal();
  $('l-name').focus();
  $('l-name').select();
}
// setLevel: shows another level.
export function startLevelName({ setLevel }) {
  $('l-name').oninput = () => {
    $('l-note').textContent = '';
  };
  $('l-form').onsubmit = (e) => {
    e.preventDefault();
    const name = $('l-name').value.trim(),
      problem = levelNameProblem(state.plan, renaming, name);
    if (problem) {
      $('l-note').textContent = problem;
      $('l-name').focus();
      return;
    }
    $('level-name').close();
    if (renaming === null) {
      setLevel(addLevel(state.plan, name));
      refresh();
      say(tr('levels.added', { name }));
    } else {
      renameLevel(state.plan, renaming, name);
      refresh();
    }
  };
}
