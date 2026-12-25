// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The list of elements that this editor does not know.
import { I18n } from '../lang/i18n.js';
import { $, el } from '../dom.js';

const { tr } = I18n;

// Stops: the plan in use stays as it is, and the new one is not opened.
export function openUnknown(list, name) {
  const what = (u) => `<${u.tag}${u.type ? ` type="${u.type}"` : ''}>`,
    shown = list.slice(0, 200);
  $('u-text').textContent = tr('unknown.text', { name });
  $('u-body').replaceChildren(
    ...shown.map((u) =>
      el(
        'tr',
        {},
        el('td', { textContent: what(u) }),
        el('td', { textContent: u.id || tr('unknown.noId') }),
        el('td', { textContent: tr('unknown.position', { x: u.x, y: u.y }) }),
      ),
    ),
  );
  $('u-more').hidden = list.length <= shown.length;
  $('u-more').textContent = tr('unknown.more', { n: list.length - shown.length });
  $('unknown').showModal();
}
