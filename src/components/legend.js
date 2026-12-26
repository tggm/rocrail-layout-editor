// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The legend of keys and mouse actions at the bottom of the page.
import { I18n } from '../lang/i18n.js';
import { state } from '../state.js';
import { $, el } from '../dom.js';

const { tr } = I18n;

// The texts are in lang/: legend.drag is the key, legend.drag.does what it does.
const LEGENDS = {
  select: ['drag', 'move', 'add', 'rotate', 'view', 'zoom', 'menu', 'ids', 'find'],
  tables: ['edit', 'old', 'next', 'cells', 'range', 'paste', 'filter', 'bold'],
  // A table that is only read.
  reading: ['show', 'cells', 'filter'],
  build: ['place', 'rotate', 'view', 'zoom', 'back'],
};
// The keys of the view that is shown. tool: the piece that is being placed, or null.
export function showLegend(tool) {
  const table = state.readOnlyTable ? 'reading' : 'tables',
    rows = [...LEGENDS[state.view === 'tables' ? table : tool ? 'build' : 'select']];
  if (tool && tool.tag === 'tk' && tool.attrs.type === 'straight') rows.splice(1, 0, 'line');
  $('legend').replaceChildren(
    ...rows.map((k) => el('span', {}, el('b', { textContent: tr(`legend.${k}`) }), `: ${tr(`legend.${k}.does`)}`)),
  );
}
