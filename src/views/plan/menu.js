// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// What the menu of the right mouse button offers on the plan.
import { I18n } from '../../lang/i18n.js';
import { state } from '../../state.js';
import { kindName, byKind } from '../../names.js';
import { isDark } from '../../symbols/element.js';
import { openColours } from '../../components/colours.js';
import { showMenu } from '../../components/menu.js';
import { bg, setBackground } from '../../components/view-bar.js';
import { openProperties } from '../../dialogs/properties.js';
import { visible, select } from './canvas.js';
import { fit } from './zoom.js';
import { turn, addSpace, removeSelection } from './placing.js';

const { tr } = I18n;

// p: the place in the plan area, in pixels. onElement: there is an element at that place.
export function openPlanMenu(p, onElement) {
  const kinds = byKind([...state.sel]),
    items = onElement
      ? [
          [tr('menu.properties'), tr('key.enter'), () => openProperties()],
          ...(kinds.length > 1
            ? kinds.map(([k, e]) => [tr('menu.only', { kinds: kindName(k, 2) }), String(e.length), () => select(e)])
            : [
                [
                  tr('menu.allKind', { kinds: kindName(kinds[0][0], 2) }),
                  '',
                  () => select(visible().filter((i) => state.plan.kind(i) === kinds[0][0])),
                ],
              ]),
          [tr('menu.rotate'), 'R', () => turn(true)],
          [tr('menu.rotateBack'), tr('key.shiftR'), () => turn(false)],
          [tr('menu.colour'), '', () => openColours()],
          [tr('menu.delete'), tr('key.delete'), () => removeSelection()],
          [tr('menu.invert'), '', () => select(visible().filter((i) => !state.sel.has(i)))],
          [tr('menu.clear'), tr('key.esc'), () => select([])],
        ]
      : [
          [tr('menu.addColumns'), '', () => addSpace(5, 0)],
          [tr('menu.addRows'), '', () => addSpace(0, 5)],
          [tr('menu.all'), tr('key.ctrlA'), () => select(visible())],
          [tr('menu.fit'), 'F', () => fit()],
          [
            isDark(bg) ? tr('menu.light') : tr('menu.dark'),
            '',
            () => setBackground(isDark(bg) ? '#dfe4e0' : '#2b3431'),
          ],
        ];
  showMenu(p, items);
}
