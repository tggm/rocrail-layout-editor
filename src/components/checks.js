// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The list of what may be wrong in the plan.
import { I18n } from '../lang/i18n.js';
import { check } from '../core/checks.js';
import { state } from '../state.js';
import { $, el } from '../dom.js';

const { tr } = I18n;

// Selects elements and brings them into view.
let showElements;
export function renderChecks() {
  const checks = check(state.plan);
  $('checks').replaceChildren(
    ...checks.map((c) => {
      const b = el('button', {
        type: 'button',
        className: 'link',
        textContent: c.els.length === 1 ? tr('checks.selectOne') : tr('checks.selectMany', { n: c.els.length }),
      });
      b.onclick = () => showElements(c.els);
      return el(
        'li',
        { className: c.level },
        el('strong', { textContent: c.title }),
        el('span', { textContent: c.text }),
        ...(c.items || []).map((t) => el('span', { textContent: t })),
        ...(c.els.length ? [b] : []),
      );
    }),
  );
  $('no-checks').hidden = checks.length > 0;
}
export function startChecks(parts) {
  ({ showElements } = parts);
}
