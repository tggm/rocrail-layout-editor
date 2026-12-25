// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The windows About and Change log.
import { I18n } from '../lang/i18n.js';
import { $ } from '../dom.js';

const { tr } = I18n;

export function startAbout() {
  for (const id of ['show-about', 'about-first']) $(id).onclick = () => $('about').showModal();
  $('show-news').onclick = () => $('news').showModal();
  $('copy-eth').onclick = async () => {
    const b = $('copy-eth');
    let t = tr('about.copied');
    try {
      await navigator.clipboard.writeText($('eth').textContent);
    } catch (_) {
      getSelection().selectAllChildren($('eth'));
      t = tr('about.pressCopy');
    }
    b.textContent = t;
    setTimeout(() => {
      b.textContent = tr('about.copy');
    }, 2500);
  };
}
