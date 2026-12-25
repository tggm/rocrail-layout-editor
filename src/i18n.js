// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The texts of the interface. They are in lang/en.json and lang/de.json, and build.js puts both into the page as TEXTS.
'use strict';
const I18n = (() => {
  const all = typeof TEXTS !== 'undefined' ? TEXTS : { en: require('./lang/en.json'), de: require('./lang/de.json') };
  const filled = (v) => (typeof v === 'string' ? v !== '' : !!v && !!v.one && !!v.other);
  const self = {
    lang: 'en',
    // A language is offered only when it has every text.
    complete: (lang) => Object.keys(all.en).every((k) => filled(all[lang]?.[k])),
    has: (key) => key in all.en,
    // The text for a key. {name} is filled in from values. A text with one and other goes by the number n.
    tr(key, values = {}) {
      const mine = all[self.lang]?.[key],
        entry = filled(mine) ? mine : all.en[key];
      if (entry === undefined) return key;
      return (typeof entry === 'string' ? entry : values.n === 1 ? entry.one : entry.other).replace(
        /\{(\w+)\}/g,
        (m, k) => (k in values ? String(values[k]) : m),
      );
    },
  };
  return self;
})();
if (typeof module !== 'undefined') module.exports = I18n;
