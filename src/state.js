// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// What the whole interface works on: the open plan, the selection and the level that is shown.
// The parts of the page register what they do when the plan or the language changes.

// One object, because a file that imports a variable cannot give it a new value, but it can change a property.
export const state = {
  // The open plan, or null.
  plan: null,
  // What is shown of it: 'plan' or 'tables'.
  view: 'plan',
  // Whether the table that is shown is only for reading.
  readOnlyTable: false,
  // The numbers of the elements that are selected on the plan.
  sel: new Set(),
  // The number of the level that is shown.
  level: 0,
};

// Takes deleted elements out of the selection.
export function dropDeleted() {
  state.sel = new Set([...state.sel].filter((i) => !state.plan.els[i].gone));
}

const changeListeners = [];
export function onChange(fn) {
  changeListeners.push(fn);
}
// To be called after every change to the plan. Calls the functions in the order they were added.
export function refresh() {
  for (const fn of changeListeners) fn();
}

const languageListeners = [];
export function onLanguage(fn) {
  languageListeners.push(fn);
}
// To be called after the language has changed. Calls the functions in the order they were added.
export function languageChanged() {
  for (const fn of languageListeners) fn();
}
