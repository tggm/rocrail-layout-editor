// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// What the browser remembers between visits. It can refuse, so nothing here may fail.

// undefined when the browser does not allow it, null when nothing was kept.
export function recall(key) {
  try {
    return localStorage.getItem(key);
  } catch (_) {
    return undefined;
  }
}
// Says whether it was kept.
export function remember(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (_) {
    return false;
  }
}
export function forget(key) {
  try {
    localStorage.removeItem(key);
  } catch (_) {
    /* not available */
  }
}
