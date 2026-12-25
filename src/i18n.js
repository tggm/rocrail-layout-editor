// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The texts of the interface. They are in lang/en.json and lang/de.json, and build.js puts both into the page.
import en from './lang/en.json' with { type: 'json' };
import de from './lang/de.json' with { type: 'json' };

const all = { en, de };
const filled = (v) => (typeof v === 'string' ? v !== '' : !!v && !!v.one && !!v.other);
export const I18n = {
  lang: 'en',
  // A language is offered only when it has every text.
  complete: (lang) => Object.keys(all.en).every((k) => filled(all[lang]?.[k])),
  has: (key) => key in all.en,
  // The text for a key. {name} is filled in from values. A text with one and other goes by the number n.
  tr(key, values = {}) {
    const mine = all[I18n.lang]?.[key],
      entry = filled(mine) ? mine : all.en[key];
    if (entry === undefined) return key;
    return (typeof entry === 'string' ? entry : values.n === 1 ? entry.one : entry.other).replace(
      /\{(\w+)\}/g,
      (m, k) => (k in values ? String(values[k]) : m),
    );
  },
};
