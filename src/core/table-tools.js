// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Tables and spreadsheets: pasting cells, numbering rows, and the text of a CSV file.
import { I18n } from '../lang/i18n.js';
import { int } from './shapes.js';
import { tableChanges, tableColumns, tableList, tableRows } from './tables.js';

const { tr } = I18n;

// The cells that a spreadsheet puts on the clipboard: rows of texts. A cell with a tab, a line break or a quote is in quotes.
export function parseCells(text) {
  const rows = [[]];
  let rest = text.replace(/(\r\n|\r|\n)$/, '');
  for (;;) {
    const [all, quoted, plain, end] = rest.match(/^(?:"((?:[^"]|"")*)"(?=[\t\r\n]|$)|([^\t\r\n]*))(\t|\r\n|\r|\n|$)/);
    rows.at(-1).push(quoted === undefined ? plain : quoted.replaceAll('""', '"'));
    if (!end) return rows;
    if (end !== '\t') rows.push([]);
    rest = rest.slice(all.length);
  }
}

// The value for the file, from a text as the table shows it or as the file has it. undefined: leave the cell as it is.
function valueFrom({ type, options }, text) {
  if (type === 'text') return text;
  const v = text.trim(),
    same = (other) => other.toLowerCase() === v.toLowerCase();
  if (type === 'signal') return same(tr('tables.noSignalSet')) ? '' : v;
  if (type === 'ref') return v;
  if (!v) return undefined;
  if (type === 'bool') {
    if ([tr('props.on'), 'true', '1'].some(same)) return 'true';
    if ([tr('props.off'), 'false', '0'].some(same)) return 'false';
  }
  if (type === 'choice' && !Object.hasOwn(options, v)) return Object.keys(options).find((k) => same(options[k])) ?? v;
  return v;
}

// Pasted cells, from the first of these rows and columns on: { changes, error, left }. Give changes to plan.apply().
// With an error there are no changes. left: how many pasted rows have no row in the table.
// Columns that are only read are passed over. Pasted IDs must be those of the rows, so that no value ends up in another row.
export function pasteChanges(plan, els, columns, cells) {
  // The rows that get the same value in the same column are looked at together.
  const groups = new Map(),
    left = Math.max(0, cells.length - els.length),
    fail = (i, column, reason) => ({
      changes: [],
      error: tr('tables.paste.error', { id: plan.id(i) || tr('noId'), column: column.label, reason }),
      left: 0,
    });
  for (const [n, i] of els.slice(0, cells.length).entries())
    for (const [k, column] of columns.slice(0, cells[n].length).entries()) {
      const text = cells[n][k];
      if (column.type === 'id' && text.trim() !== plan.id(i)) return fail(i, column, tr('tables.paste.otherId'));
      if (column.readOnly) continue;
      const value = valueFrom(column, text);
      if (value === undefined) continue;
      const key = `${k} ${value}`;
      if (groups.has(key)) groups.get(key).els.push(i);
      else groups.set(key, { column, value, els: [i] });
    }
  const changes = [];
  for (const g of groups.values()) {
    const planned = tableChanges(plan, g.els, g.column.name, g.value);
    if (planned.error) return fail(g.els[0], g.column, planned.error);
    if (planned.skipped.length) return fail(planned.skipped[0], g.column, tr('error.ownBlockId'));
    changes.push(...planned.changes);
  }
  return { changes, error: '', left };
}

// The numbers from start on for these rows, one more for each: { changes, error }.
export function numberChanges(plan, els, attr, start) {
  const changes = [];
  for (const [n, i] of els.entries()) {
    // The first one says what is wrong with the number that was typed.
    const planned = tableChanges(plan, [i], attr, n ? String(int(start.trim()) + n) : start);
    if (planned.error) return { changes: [], error: planned.error };
    changes.push(...planned.changes);
  }
  return { changes, error: '' };
}

// A CSV file with these rows and the columns of all tabs, as the table shows them. The fields that only the tab
// All fields has are left out.
export function csvText(plan, tag, els, separator) {
  const columns = new Map(),
    cells = new Map(els.map((i) => [i, {}]));
  for (const { name: tab } of tableList(plan).find((t) => t.tag === tag).tabs) {
    if (tab === 'all') continue;
    for (const c of tableColumns(tag, tab)) columns.set(c.name, c.label);
    for (const r of tableRows(plan, tag, tab)) if (cells.has(r.i)) Object.assign(cells.get(r.i), r.cells);
  }
  // A spreadsheet would read a text that starts like this as a formula.
  const safe = (s) => (/^[=+\-@\t\r]/.test(s) && !/^-?\d+$/.test(s) ? `'${s}` : s),
    quoted = (s) => (/["\r\n\t;,]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s),
    line = (texts) => texts.map((s) => quoted(safe(s))).join(separator);
  return [
    line([...columns.values()]),
    ...els.map((i) => line([...columns.keys()].map((name) => cells.get(i)[name].text))),
    '',
  ].join('\r\n');
}
