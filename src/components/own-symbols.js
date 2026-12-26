// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The panel for the user's own SVG symbols. They are kept in this browser only.
import { I18n } from '../lang/i18n.js';
import { state, refresh } from '../state.js';
import { $, el } from '../dom.js';
import { recall, remember, forget } from '../settings.js';
import { MAX_TILES, setOwnSymbols, readSymbol } from '../symbols/own.js';
import { say } from './toast.js';
import { pieces } from './palette.js';

const { tr } = I18n;

const SYMBOL = /^(accessory-\d+|button-\d+|.*signalaspect-0)(-off|-on)?\.svg$/i,
  STORE = 'layout-editor-symbols',
  goodSize = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_TILES;
// Puts away the piece that is being placed.
let dropPiece;
export function useSymbols(map) {
  setOwnSymbols(map);
  dropPiece();
  const box = $('own'),
    open = el('button', {
      type: 'button',
      id: 'own-open',
      textContent: map.size ? tr('own.another') : tr('own.choose'),
    }),
    row = el(
      'div',
      { className: 'own' },
      el('p', { textContent: map.size ? tr('own.count', { n: map.size }) : tr('own.intro') }),
      open,
    );
  open.onclick = () => $('folder').click();
  if (map.size) {
    const x = el('button', { type: 'button', id: 'own-remove', textContent: tr('own.stop') });
    x.onclick = () => {
      forget(STORE);
      useSymbols(new Map());
    };
    row.append(x);
  }
  const nr = (k) => parseInt(k.split('-')[1], 10),
    usable = [...map.keys()]
      .filter((k) => /^(accessory|button)-/.test(k))
      .sort((a, b) => a.split('-')[0].localeCompare(b.split('-')[0]) || nr(a) - nr(b));
  box.replaceChildren(
    el('summary', { textContent: tr('own.title') }),
    row,
    pieces(
      usable.map((k) =>
        k[0] === 'a'
          ? ['', 'sw', { type: 'accessory', accnr: String(nr(k)) }, tr('own.accessory', { number: nr(k) })]
          : ['', 'co', { svgtype: String(nr(k)) }, tr('own.output', { number: nr(k) })],
      ),
    ),
  );
  if (state.plan) refresh();
}
async function loadSymbols(list) {
  // When a name appears twice the first folder wins. The plain themes come before the dynamic ones.
  const found = [...list].filter((f) => SYMBOL.test(f.name) && f.size < 200000),
    place = (f) => f.webkitRelativePath || f.name,
    variant = (f) => (/-off\./i.test(f.name) ? 0 : /-on\./i.test(f.name) ? 2 : 1),
    map = new Map();
  let bad = 0;
  found.sort(
    (a, b) =>
      variant(a) - variant(b) ||
      /dynthemes/i.test(place(a)) - /dynthemes/i.test(place(b)) ||
      place(a).localeCompare(place(b)),
  );
  for (const f of found) {
    const name = f.name.replace(/(-off|-on)?\.svg$/i, ''),
      key = /signalaspect/i.test(name) ? name : name.toLowerCase();
    if (map.has(key)) continue;
    const s = readSymbol(await f.text());
    if (s) map.set(key, s);
    else bad++;
  }
  if (!map.size) {
    say(tr('own.noneFound'), true);
    return;
  }
  const kept = remember(STORE, JSON.stringify([...map]));
  useSymbols(map);
  $('own').open = true;
  say(
    [tr(bad ? 'own.loadedSome' : 'own.loaded', { n: map.size, bad }), ...(kept ? [] : [tr('own.notKept')])].join('. '),
  );
}
export function startOwnSymbols(parts) {
  ({ dropPiece } = parts);
  $('folder').onchange = (e) => {
    loadSymbols(e.target.files);
    e.target.value = '';
  };
  $('palette').append(el('details', { id: 'own' }));
  let remembered = [];
  try {
    remembered = JSON.parse(recall(STORE) || '[]').filter(
      ([k, s]) => typeof k === 'string' && goodSize(s.w) && goodSize(s.h) && /^data:image\/svg\+xml/.test(s.href),
    );
  } catch (_) {
    /* nothing usable */
  }
  useSymbols(new Map(remembered));
}
