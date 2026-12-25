// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// What all dialogs share: the buttons that close them, and the focus back to the plan.
import { state } from '../state.js';
import { focusPlan } from '../dom.js';

export function startClosing() {
  document.querySelectorAll('dialog').forEach((d) => {
    d.querySelectorAll('[data-close]').forEach((b) => {
      b.onclick = () => d.close();
    });
    d.addEventListener('close', () => {
      if (state.plan) focusPlan();
    });
  });
}
