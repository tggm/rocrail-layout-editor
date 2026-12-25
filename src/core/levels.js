// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Lists, adds, renames and removes the levels of a plan.
import { I18n } from '../lang/i18n.js';

const { tr } = I18n;

// Every level that has an entry in the file or an element on it: [{ z, title, count }], by number.
export function levelList(plan) {
  const m = new Map(),
    at = (z, title) => {
      if (!m.has(z)) m.set(z, { z, title: title || `Level ${z}`, count: 0 });
      return m.get(z);
    };
  for (const l of plan.levels) if (!l.gone) at(l.z, l.title);
  for (const { i } of plan.live()) at(plan.level(i)).count++;
  if (!m.size) at(0);
  return [...m.values()].sort((a, b) => a.z - b.z);
}

// Rocrail numbers levels from 0 to 9. The first number after the last level, or else the first free one.
export function freeLevel(plan) {
  const used = new Set(levelList(plan).map((l) => l.z)),
    next = Math.max(...used) + 1;
  return next <= 9 ? next : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find((z) => !used.has(z));
}

export function levelNameProblem(plan, z, name) {
  if (!name.trim()) return tr('levels.needsName');
  return levelList(plan).some((l) => l.z !== z && l.title.toLowerCase() === name.trim().toLowerCase())
    ? tr('levels.sameName')
    : '';
}

// Returns the number of the new level, or undefined when all ten are in use.
export function addLevel(plan, name) {
  const z = freeLevel(plan);
  if (z === undefined) return undefined;
  plan.applyStep([...(plan.levels.some((l) => !l.gone) ? [] : unlisted(plan)), newLevel(plan, z, name.trim())]);
  return z;
}

export function renameLevel(plan, z, name) {
  const title = name.trim(),
    l = plan.levels.find((q) => !q.gone && q.z === z);
  if (l) {
    if (l.title !== title) plan.applyStep([{ level: l, before: { title: l.title }, after: { title } }]);
    return;
  }
  if (levelList(plan).find((q) => q.z === z)?.title === title) return;
  plan.applyStep([...(plan.levels.some((q) => !q.gone) ? [] : unlisted(plan, z)), newLevel(plan, z, title)]);
}

// Only an empty level can go, and never the last one. The other levels keep their numbers.
export function removeLevel(plan, z) {
  const all = levelList(plan),
    l = all.find((q) => q.z === z);
  if (!l || l.count || all.length < 2) return false;
  const gone = plan.levels
    .filter((q) => !q.gone && q.z === z)
    .map((level) => ({ level, before: { gone: false }, after: { gone: true } }));
  plan.applyStep([...gone, ...(plan.levels.some((q) => !q.gone && q.z !== z) ? [] : unlisted(plan, z))]);
  return true;
}

// The name Level 0 goes into the file, so it is the same in every language.
// A plan without any level entry works, but once it has one, the others need one too.
function unlisted(plan, except) {
  return levelList(plan)
    .filter((l) => l.z !== except && !plan.levels.some((q) => !q.gone && q.z === l.z))
    .map((l) => newLevel(plan, l.z, l.title));
}

function newLevel(plan, z, title) {
  const level = { z, title, attrs: new Map(), gone: true, added: true };
  plan.levels.push(level);
  return { level, before: { gone: true }, after: { gone: false } };
}
