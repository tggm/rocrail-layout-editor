// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The language of the page: which one, the buttons to change it, and the texts of the page itself.
import { I18n } from '../lang/i18n.js';
import { languageChanged } from '../state.js';
import { $ } from '../dom.js';
import { recall, remember } from '../settings.js';

const { tr } = I18n;

// Fills in the texts of the page. data-t is the text of an element, data-t-title and so on are attributes, data-v is the value {v}.
// Elements with data-slot keep their place in a sentence: the text has their name in braces.
export function applyTexts() {
  for (const n of document.querySelectorAll('[data-t]')) {
    const text = tr(n.dataset.t, { v: n.dataset.v }),
      slots = new Map([...n.children].filter((c) => c.dataset.slot).map((c) => [c.dataset.slot, c]));
    if (slots.size) n.replaceChildren(...text.split(/\{(\w+)\}/).map((part, k) => (k % 2 ? slots.get(part) : part)));
    else n.textContent = text;
  }
  for (const a of ['title', 'aria-label', 'placeholder'])
    for (const n of document.querySelectorAll(`[data-t-${a}]`)) n.setAttribute(a, tr(n.getAttribute(`data-t-${a}`)));
  document.documentElement.lang = I18n.lang;
  document
    .querySelectorAll('#language button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === I18n.lang)));
}
// German is offered once every text is translated.
const LANGUAGES = ['en', 'de'].filter((l) => I18n.complete(l));
// The plan, the selection and the undo history stay as they are.
function setLanguage(lang) {
  if (lang === I18n.lang) return;
  I18n.lang = lang;
  remember('layout-editor-language', lang);
  languageChanged();
}
export function startLanguage() {
  // The first visit follows the language of the browser.
  const spoken = recall('layout-editor-language');
  I18n.lang = LANGUAGES.includes(spoken)
    ? spoken
    : LANGUAGES.includes('de') && /^de\b/i.test(navigator.language || '')
      ? 'de'
      : 'en';
  $('language').hidden = LANGUAGES.length < 2;
  applyTexts();
  document.querySelectorAll('#language button').forEach((b) => {
    b.onclick = () => setLanguage(b.dataset.lang);
  });
}
