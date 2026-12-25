// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Light up Block ID: shows which elements have the selected block or sensor as Block ID.
import { I18n } from '../../lang/i18n.js';
import { lightUp } from '../../core/light-up.js';
import { levelList } from '../../core/levels.js';
import { state } from '../../state.js';
import { $ } from '../../dom.js';
import { cap, nameOf } from '../../names.js';

const { tr } = I18n;

// lighting: Light up Block ID is on. litShown: something may still be lit on the screen, and has to be cleared.
export let lighting = false;
let litShown = false;
export const setLighting = (on) => {
  lighting = on;
};
// Only on the screen: the plan does not change. nodes: the drawing of each element, by its number.
export function paintLit(nodes) {
  const on = lighting && state.sel.size > 0;
  $('lit-note').hidden = !on;
  if (!on && !litShown) return;
  litShown = on;
  $('layer')
    .querySelectorAll('.glow')
    .forEach((n) => n.remove());
  const { ids, lit, owners } = on ? lightUp(state.plan, [...state.sel]) : { ids: [], lit: [], owners: [] },
    shine = new Set([...lit, ...owners]),
    named = new Set(owners);
  nodes.forEach((n, i) => {
    const s = shine.has(i) && state.plan.shape(i),
      track =
        s &&
        (n.querySelector('.road-fill') ||
          (n.querySelector('.core[d*=M]') &&
            ['tk', 'sw', 'fb', 'sg'].includes(state.plan.els[i].tag) &&
            s.type !== 'accessory' &&
            s.signal !== 'blockstate' &&
            !s.custom));
    n.classList.toggle('lit', shine.has(i));
    n.classList.toggle('lit-box', shine.has(i) && !track);
    n.classList.toggle('owner', named.has(i) && !state.sel.has(i));
    // Pieces without a line inside, and the block or sensor that is named, get an outline.
    if (n.matches('.lit-box, .owner')) {
      const h = n.querySelector('.hit'),
        c = h.cloneNode();
      c.setAttribute('class', 'glow');
      h.before(c);
    }
  });
  if (on) $('lit-note').textContent = litText(ids, lit, owners);
}
function litText(ids, lit, owners) {
  if (!ids.length) return state.sel.size === 1 ? tr('lit.none.one') : tr('lit.none.other');
  const n = lit.length,
    one = ids.length === 1,
    titles = new Map(levelList(state.plan).map((l) => [l.z, l.title]));
  const total = one
    ? n
      ? tr('lit.count', { n, id: ids[0] })
      : tr('lit.count.zero', { id: ids[0] })
    : n
      ? tr('lit.several', { n, ids: ids.length })
      : tr('lit.several.zero', { ids: ids.length });
  const others = [...titles]
    .map(([z, title]) => ({ title, n: z === state.level ? 0 : lit.filter((i) => state.plan.level(i) === z).length }))
    .filter((l) => l.n)
    .map((l) => tr('lit.onLevel', { n: l.n, level: l.title }));
  const far = one
    ? owners
        .filter((i) => state.plan.level(i) !== state.level)
        .map((i) =>
          tr('lit.elsewhere', {
            what: `${cap(nameOf(i))} ${state.plan.id(i)}`,
            level: titles.get(state.plan.level(i)),
          }),
        )
    : [];
  return [
    [total, ...others].join(', '),
    ...far,
    ...(one && n && !owners.length ? [tr('lit.missing', { id: ids[0] })] : []),
  ].join('. ');
}
