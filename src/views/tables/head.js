// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The head of the table: the names of the columns, their widths, and by which one the rows are sorted.
import { I18n } from '../../lang/i18n.js';
import { tableList, tableColumns, isReadOnly } from '../../core/tables.js';
import { state } from '../../state.js';
import { $, el } from '../../dom.js';
import { shown, sorting } from './shown.js';
import { pickBox } from './rows.js';

const { tr } = I18n;

// In pixels, by the name or else the type of a column. The description gets the room that is left in the
// fullest tab, so that it has the same width in all of them. The rest goes to the events or commands, or else to the last column.
// Every tab fits in a window of 1280 pixels, with the German names.
const WIDTH = {
    ...{ pick: 52, id: 160, desc: 145, blockid: 170, iid: 215, addr: 150, activelow: 125, level: 130 },
    ...{ len: 90, terminalstation: 140, allowchgdir: 172, type: 148, commuter: 118, platform: 106 },
    ...{ wait: 110, waittime: 155, minwaittime: 145, maxwaittime: 145, departdelay: 155 },
    ...{ speedpercent: 110, exitspeedpercent: 110, stopspeedpercent: 110, maxkmh: 110 },
    ...{
      mainline: 112,
      gomanual: 172,
      allowbbt: 84,
      freeblockonenter: 148,
      centertrain: 120,
      acceptident: 98,
      acceptghost: 126,
    },
    ...{ sensors: 300, events: 420, signal: 215 },
    ...{
      'route-id': 212,
      'route-from': 190,
      'route-to': 190,
      'route-commands': 260,
      'route-made': 115,
      'route-missing': 145,
    },
    ...{ int: 85, bool: 130, choice: 140 },
  },
  widthOf = (c) =>
    c.type === 'raw'
      ? Math.max(110, 40 + 10 * c.name.length)
      : c.type === 'signal'
        ? WIDTH.signal
        : (WIDTH[c.type.startsWith('route-') ? c.type : c.name] ?? WIDTH[c.type] ?? 130),
  // The boxes to select rows. A table that is only read has none.
  pickWidth = (tag) => (isReadOnly(tag) ? 0 : WIDTH.pick),
  // The columns that take the room that is left, if the table has one of them.
  ELASTIC = ['events', 'route-commands'];

// The most room that all columns but the description need, in any tab of any table.
const fullest = () =>
  Math.max(
    ...tableList(state.plan).flatMap(({ tag, tabs }) =>
      tabs
        .filter(({ name }) => name !== 'all')
        .map(({ name }) =>
          tableColumns(tag, name).reduce((sum, c) => sum + (c.name === 'desc' ? 0 : widthOf(c)), pickWidth(tag)),
        ),
    ),
  );

export function drawHead() {
  const pick = pickWidth(shown.tag),
    idWidth = widthOf(shown.columns[0]),
    wide = (shown.columns.find((c) => ELASTIC.includes(c.type)) ?? shown.columns.at(-1)).name,
    descWidth = `max(${WIDTH.desc}px, 100cqw - ${fullest()}px)`,
    columnWidth = (c) => (c.name === 'desc' ? descWidth : c.name === wide ? '' : `${widthOf(c)}px`);
  $('table-cols').replaceChildren(
    // A hidden cell has no column.
    ...[...(pick ? [`${pick}px`] : []), ...shown.columns.map(columnWidth)].map((width) => {
      const col = el('col');
      col.style.width = width;
      return col;
    }),
  );
  $('table').style.minWidth = `${shown.columns.reduce((sum, c) => sum + widthOf(c), pick)}px`;
  // Where the columns that stay in place begin and end, for tables.css.
  const at = { id: pick, desc: pick + idWidth, rest: pick + idWidth + WIDTH.desc };
  for (const [name, x] of Object.entries(at)) $('table-view').style.setProperty(`--${name}-left`, `${x}px`);
  $('table').classList.toggle('read-only', !pick);
  const box = el('td', { className: 'pick' });
  if (pick) box.append(pickBox(tr('tables.selectAll')));
  $('table-head').replaceChildren(
    el(
      'tr',
      {},
      box,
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
