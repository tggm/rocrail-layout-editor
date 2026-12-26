// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The table of routes. It is only read: Rocrail makes most routes itself, and can make them again.
import { I18n } from '../lang/i18n.js';
import { routeList } from './checks.js';

const { tr } = I18n;

// By name, in the order of the table.
export const ROUTE_COLUMNS = {
  id: { label: 'id' },
  desc: { label: 'field.desc' },
  from: { label: 'tables.route.from', help: 'tables.route.from.help' },
  to: { label: 'tables.route.to', help: 'tables.route.to.help' },
  commands: { label: 'tables.route.commands', help: 'tables.route.commands.help' },
  made: { label: 'tables.route.made', help: 'tables.route.made.help' },
  missing: { label: 'tables.route.missing', help: 'tables.route.missing.help' },
};

// The side of a block where a route begins or ends, as Rocrail writes it in the ID of the route.
const side = (value) => ({ true: '+', false: '−' })[value] ?? '';

// The rows for tableRows(): [{ i, cells }]. i is the place of the route in plan.routes.
// items: [{ id, i, note, missing }], the elements that a cell names. i is undefined when the element is not on the plan.
// A name that starts with $ belongs to another plan, so it is not missing.
export function routeRows(plan) {
  return routeList(plan).map(({ id, route, missing, ends, commands }, n) => {
    const { get, el, steps } = route,
      cell = (text, more) => ({
        value: text,
        text,
        isSet: true,
        differs: false,
        problem: '',
        mark: '',
        unused: '',
        ...more,
      }),
      list = (items) => cell(items.map((s) => [s.id, s.note].filter(Boolean).join(' ')).join(', '), { items }),
      item = (name, from, note) => ({ id: name, i: from.get(name), note, missing: missing.includes(name) }),
      end = (block, which) => list(get(block) ? [item(get(block), ends, side(get(which)))] : []);
    return {
      i: n,
      cells: {
        // A route that is on the plan can be shown there.
        id: cell(id, { items: [{ id, i: el && !el.gone ? el.i : undefined, note: '', missing: false }] }),
        desc: cell((el ? plan.get(el.i, 'desc') : get('desc')) ?? ''),
        from: end('bka', 'bkaside'),
        to: end('bkb', 'bkbside'),
        commands: list(
          steps.map((s) => item(s.id, commands, s.cmd === 'track' ? `${s.cmd} ${s.track}`.trim() : s.cmd)),
        ),
        // Plans of older versions have the second mark.
        made: cell(
          tr(
            get('autogen') === 'true' || get('modid') === 'auto-generated'
              ? 'tables.route.byRocrail'
              : 'tables.route.byHand',
          ),
        ),
        missing: cell(missing.join(', '), { problem: missing.length ? tr('tables.route.broken') : '' }),
      },
    };
  });
}
