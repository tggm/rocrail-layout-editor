// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The head of the table: the names of the columns, their widths, and by which one the rows are sorted.
import { I18n } from '../../lang/i18n.js';
import { tableList, tableColumns } from '../../core/tables.js';
import { state } from '../../state.js';
import { $, el } from '../../dom.js';
import { shown, sorting } from './shown.js';
import { pickBox } from './rows.js';

const { tr } = I18n;

// In pixels, by the name or else the type of a column. The description gets the room that is left in the
// fullest tab, so that it has the same width in all of them. The rest goes to the events, or else to the last column.
// Every tab fits in a window of 1280 pixels, with the German names.
const WIDTH = {
    ...{ pick: 52, id: 160, desc: 145, blockid: 170, iid: 215, addr: 150, activelow: 125, level: 130 },
    ...{ len: 90, terminalstation: 140, allowchgdir: 172, type: 148, commuter: 118, platform: 106 },
    ...{ wait: 110, waittime: 155, minwaittime: 145, maxwaittime: 145, departdelay: 155 },
    ...{ speedpercent: 110, exitspeedpercent: 110, stopspeedpercent: 110, maxkmh: 110 },
    ...{ sensors: 300, events: 420, signal: 215 },
    ...{ int: 85, bool: 130, choice: 140 },
  },
  widthOf = (c) => (c.type === 'signal' ? WIDTH.signal : (WIDTH[c.name] ?? WIDTH[c.type] ?? 130));

// The most room that all columns but the description need, in any tab of any table.
const fullest = () =>
  Math.max(
    ...tableList(state.plan).flatMap(({ tag, tabs }) =>
      tabs.map(({ name }) =>
        tableColumns(tag, name).reduce((sum, c) => sum + (c.name === 'desc' ? 0 : widthOf(c)), WIDTH.pick),
      ),
    ),
  );

export function drawHead() {
  const wide = (shown.columns.find((c) => c.name === 'events') ?? shown.columns.at(-1)).name,
    descWidth = `max(${WIDTH.desc}px, 100cqw - ${fullest()}px)`,
    columnWidth = (c) => (c.name === 'desc' ? descWidth : c.name === wide ? '' : `${widthOf(c)}px`);
  $('table-cols').replaceChildren(
    ...[`${WIDTH.pick}px`, ...shown.columns.map(columnWidth)].map((width) => {
      const col = el('col');
      col.style.width = width;
      return col;
    }),
  );
  $('table').style.minWidth = `${shown.columns.reduce((sum, c) => sum + widthOf(c), WIDTH.pick)}px`;
  // Where the columns that stay in place begin and end, for tables.css.
  const at = { id: WIDTH.pick, desc: WIDTH.pick + WIDTH.id, rest: WIDTH.pick + WIDTH.id + WIDTH.desc };
  for (const [name, x] of Object.entries(at)) $('table-view').style.setProperty(`--${name}-left`, `${x}px`);
  const all = pickBox(tr('tables.selectAll'));
  $('table-head').replaceChildren(
    el(
      'tr',
      {},
      el('td', { className: 'pick' }, all),
      ...shown.columns.map((c) => {
        const th = el(
          'th',
          { scope: 'col', title: [...(c.head === c.label ? [] : [c.label]), c.help].filter(Boolean).join('\n') },
          el('button', { type: 'button' }, el('span', { textContent: c.head }), el('span', { className: 'arrow' })),
        );
        th.dataset.name = c.name;
        return th;
      }),
    ),
  );
  paintSort();
}
export function paintSort() {
  const { column, descending } = sorting();
  for (const th of $('table-head').querySelectorAll('th')) {
    const on = th.dataset.name === column.name,
      arrow = th.querySelector('.arrow');
    if (on) th.setAttribute('aria-sort', descending ? 'descending' : 'ascending');
    else th.removeAttribute('aria-sort');
    arrow.textContent = on ? (descending ? '▼' : '▲') : '';
    arrow.setAttribute('aria-hidden', 'true');
  }
}
