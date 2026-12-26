// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The buttons for the tables, such as Blocks, and the tabs with the groups of columns of one table.
import { I18n } from '../../lang/i18n.js';
import { tableList } from '../../core/tables.js';
import { state } from '../../state.js';
import { $, el } from '../../dom.js';
import { shown, settings } from './shown.js';

const { tr } = I18n;

// What to know about a tab, beside the tabs.
function hint() {
  const { tab } = settings();
  if (settings().onlyDifferent && shown.columns.length < 3 && !settings().field.trim()) return tr('tables.allSame');
  if (shown.tag === 'st') return tr('tables.hint.routes');
  if (tab === 'all') return tr('tables.hint.all');
  if (shown.tag === 'fb') return tr('tables.hint.number');
  if (shown.tag !== 'bk') return '';
  if (tab === 'sensors') return tr('tables.hint.sensors');
  if (tab === 'signals') return shown.signals.length ? '' : tr('tables.hint.signals');
  return ['wait', 'speed'].includes(tab) ? tr('tables.hint.unused') : '';
}
export function drawHint() {
  $('table-hint').textContent = hint();
}
export function drawTabs() {
  const list = tableList(state.plan),
    table = list.find((t) => t.tag === shown.tag),
    { tab } = settings(),
    several = table.tabs.length > 1,
    // The buttons are made again, and the chosen one gets the focus back.
    focused = document.activeElement.closest('#table-tabs, #block-tabs');
  $('table-tabs').replaceChildren(
    ...list.map(({ tag, label, count }) => {
      const b = el('button', { type: 'button', textContent: `${label} (${count})` });
      b.dataset.tag = tag;
      b.setAttribute('aria-pressed', String(tag === shown.tag));
      return b;
    }),
  );
  $('block-tabs').hidden = !several;
  $('block-tabs').replaceChildren(
    ...(several ? table.tabs : []).map(({ name, label }) => {
      const b = el('button', {
        type: 'button',
        id: `tab-${name}`,
        textContent: label,
        tabIndex: name === tab ? 0 : -1,
      });
      b.dataset.tab = name;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(name === tab));
      b.setAttribute('aria-controls', 'table-view');
      return b;
    }),
  );
  $('field-label').hidden = tab !== 'all';
  drawHint();
  const view = $('table-view');
  if (several) {
    view.setAttribute('role', 'tabpanel');
    view.setAttribute('aria-labelledby', `tab-${tab}`);
  } else {
    view.removeAttribute('role');
    view.removeAttribute('aria-labelledby');
  }
  $('table').setAttribute(
    'aria-label',
    [...new Set([table.label, table.tabs.find((t) => t.name === tab).label])].join(': '),
  );
  focused?.querySelector('[aria-pressed=true], [aria-selected=true]')?.focus();
}
// showTable: for another table, by its tag. showTab: for another group of columns, by its name.
export function startTabs({ showTable, showTab }) {
  $('table-tabs').addEventListener('click', (e) => {
    const { tag } = e.target.closest('button')?.dataset ?? {};
    if (tag && tag !== shown.tag) showTable(tag);
  });
  const choose = (tab) => {
    if (tab && tab !== settings().tab) showTab(tab);
  };
  $('block-tabs').addEventListener('click', (e) => choose(e.target.closest('button')?.dataset.tab));
  $('block-tabs').addEventListener('keydown', (e) => {
    const all = [...$('block-tabs').children],
      at = all.indexOf(e.target),
      last = all.length - 1,
      next = { ArrowRight: at < last ? at + 1 : 0, ArrowLeft: at > 0 ? at - 1 : last, Home: 0, End: last }[e.key];
    if (at < 0 || next === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    choose(all[next].dataset.tab);
  });
}
