// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// What the whole interface works on: the open plan, the selection and the level that is shown.

// One object, because a file that imports a variable cannot give it a new value, but it can change a property.
export const state = {
  // The open plan, or null.
  plan: null,
  // The numbers of the selected elements.
  sel: new Set(),
  // The number of the level that is shown.
  level: 0,
};
