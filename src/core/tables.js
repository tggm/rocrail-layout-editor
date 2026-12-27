// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The tables of blocks, sensors and routes: columns, rows, sorting, filtering, and the changes for a new value.
import { I18n } from '../lang/i18n.js';
import { int } from './shapes.js';
import { fieldOf, plannedChanges, signalIds } from './fields.js';
import { references } from './rename.js';
import { repeatedAddresses } from './checks.js';
import { levelList } from './levels.js';
import { ROUTE_COLUMNS, routeRows } from './route-table.js';

const { tr, has } = I18n;

// The columns of each tab. Every tab of the blocks starts with the same two.
const TABLES = {
  bk: {
    label: 'tables.blocks',
    tabs: {
      main: {
        label: 'tables.blocks',
        columns: ['len', 'terminalstation', 'allowchgdir', 'electrified', 'type', 'commuter', 'platform'],
      },
      sensors: { label: 'tables.sensorsEvents', columns: ['sensors', 'events'] },
      wait: {
        label: 'tables.wait',
        columns: ['wait', 'waitmode', 'waittime', 'minwaittime', 'maxwaittime', 'departdelay'],
      },
      speed: {
        label: 'tables.speed',
        columns: ['speed', 'speedpercent', 'exitspeed', 'exitspeedpercent', 'stopspeed', 'stopspeedpercent', 'maxkmh'],
      },
      signals: { label: 'tables.signals', columns: ['signal', 'wsignal', 'signalR', 'wsignalR'] },
      options: {
        label: 'tables.options',
        columns: ['mainline', 'gomanual', 'allowbbt', 'freeblockonenter', 'centertrain', 'acceptident', 'acceptghost'],
      },
      // Everything else that the file has, see otherFields().
      all: { label: 'tables.all', columns: [] },
    },
  },
  fb: {
    label: 'tables.sensors',
    tabs: {
      main: { label: 'tables.sensors', columns: ['blockid', 'iid', 'bus', 'addr', 'activelow', 'level'] },
    },
  },
  // Only read, see route-table.js.
  st: { label: 'tables.routes', readOnly: true, tabs: { main: { label: 'tables.routes', columns: [] } } },
};
export const isReadOnly = (tag) => !!TABLES[tag].readOnly;
// Columns that are only read. All others are attributes with an entry in FIELDS.
const READ_ONLY = {
  id: { label: 'id' },
  level: { label: 'tables.level' },
  sensors: { label: 'tables.sensorsWith', help: 'tables.sensors.help' },
  events: { label: 'tables.events', help: 'tables.events.help' },
};

// Settings that count only together with another one: why Rocrail does not use the value now, or ''.
// get: the shown value of an attribute of the same block. Only for values that are known.
const onlyWith = (name, others) => (get) =>
  others.includes(get(name)) ? tr('tables.unused.percent', { name: fieldOf('bk', name).label }) : '';
const NO_PERCENT = ['min', 'mid', 'cruise', 'max'];
const notInMode = (modes) => (get) =>
  get('wait') === 'false'
    ? tr('tables.unused.wait')
    : modes.includes(get('waitmode'))
      ? tr('tables.unused.mode', { mode: fieldOf('bk', 'waitmode').options[get('waitmode')] })
      : '';
const UNUSED = {
  // Without a percentage of its own, the stop speed takes the one of the arrival speed.
  speedpercent: (get, isSet) =>
    get('stopspeed') === 'percent' && !isSet('stopspeedpercent') ? '' : onlyWith('speed', NO_PERCENT)(get),
  exitspeedpercent: onlyWith('exitspeed', NO_PERCENT),
  stopspeedpercent: onlyWith('stopspeed', NO_PERCENT),
  waitmode: notInMode([]),
  // Rocrail also uses the fixed time without a wait mode.
  waittime: notInMode(['random', 'loc']),
  minwaittime: notInMode(['fixed', 'loc', 'none']),
  maxwaittime: notInMode(['fixed', 'loc', 'none']),
};

const FINE = { problem: '', mark: '' };

const naturalOrder = () => new Intl.Collator(I18n.lang, { numeric: true }).compare,
  isNumber = (v) => /^-?\d+$/.test(v);

// The tables, in the order of their tabs: [{ tag, label, count, tabs: [{ name, label }] }].
export function tableList(plan) {
  return Object.entries(TABLES).map(([tag, t]) => ({
    tag,
    label: tr(t.label),
    // Most routes are only in the file, not on the plan.
    count: tag === 'st' ? plan.routes.length : plan.live().filter((e) => e.tag === tag).length,
    tabs: Object.entries(t.tabs).map(([name, { label }]) => ({ name, label: tr(label) })),
  }));
}

// The attributes of these elements in the file that no other tab has, by name.
function otherFields(plan, tag) {
  const known = new Set(['id', 'desc', ...Object.values(TABLES[tag].tabs).flatMap((t) => t.columns)]),
    found = new Set();
  for (const e of plan.live())
    if (e.tag === tag) for (const name of e.attrs.keys()) if (!known.has(name)) found.add(name);
  return [...found].sort(naturalOrder());
}

// [{ name, label, head, help, type, readOnly, bold, options, min, max }]. options: { value: text }, only for a choice.
// head: the label, or a shorter one for the head of the table. bold: whether a value that differs from the default is marked.
// plan: only for the tab with all fields.
export function tableColumns(tag, tab = 'main', plan = null) {
  // type: what cells.js shows in the cell.
  const onlyRead = (name, { label, help }, type) => ({
    name,
    label: tr(label),
    head: tr(label),
    help: help ? tr(help) : '',
    type,
    readOnly: true,
    bold: false,
    options: null,
  });
  if (tag === 'st') return Object.entries(ROUTE_COLUMNS).map(([name, texts]) => onlyRead(name, texts, `route-${name}`));
  const others = tab === 'all' && plan ? otherFields(plan, tag) : [];
  return ['id', 'desc', ...TABLES[tag].tabs[tab].columns, ...others].map((name, n) => {
    // The names are those of the file, in every language.
    if (tab === 'all' && n > 1) return { ...onlyRead(name, { label: 'id' }, 'raw'), label: name, head: name };
    if (name in READ_ONLY) return onlyRead(name, READ_ONLY[name], name);
    const f = fieldOf(tag, name),
      short = `field.${tag}.${name}.head`;
    return {
      name,
      label: f.label,
      head: has(short) ? tr(short) : f.label,
      help: f.help,
      type: f.type,
      readOnly: false,
      bold: f.default !== undefined && !f.place && ['int', 'bool', 'choice'].includes(f.type),
      options: f.options || null,
      min: f.type === 'int' ? (f.min ?? 0) : undefined,
      max: f.max,
      // Whether several rows can get numbers that count up.
      count: !!f.count,
    };
  });
}

// The value in the file, or what Rocrail uses without it. Empty when that is not known.
export function shownValue(plan, i, attr) {
  return plan.get(i, attr) ?? fieldOf(plan.els[i].tag, attr).default ?? '';
}

// Whether b, as it was typed, means the same as a.
function sameValue(field, a, b) {
  if (field.type === 'text') return a === b;
  const v = b.trim();
  return a === v || (field.type === 'int' && isNumber(a) && isNumber(v) && int(a) === int(v));
}

// False as well when the default is not known.
export function differsFromDefault(plan, i, attr) {
  const field = fieldOf(plan.els[i].tag, attr),
    value = plan.get(i, attr);
  return value !== undefined && field.default !== undefined && !sameValue(field, value, field.default);
}

// The IDs of the signals in the plan, in natural order.
export const signalChoices = (plan) => [...signalIds(plan)].sort(naturalOrder());

// For every block: the sensors that have it as Block ID, and what its own sensor events say.
function sensorsByBlock(plan) {
  const byBlock = new Map(),
    byId = new Map();
  for (const { i, tag } of plan.live()) {
    if (tag !== 'fb') continue;
    const id = plan.id(i),
      block = plan.get(i, 'blockid');
    if (id && !byId.has(id)) byId.set(id, i);
    if (!block) continue;
    if (byBlock.has(block)) byBlock.get(block).push({ i, id });
    else byBlock.set(block, [{ i, id }]);
  }
  return (i) => ({
    sensors: byBlock.get(plan.id(i)) || [],
    events: (plan.els[i].events || []).map((e) => ({ ...e, i: byId.get(e.id) })),
  });
}

// How an event is shown: what the sensor reports, and in brackets the block that the train comes from. Both as in the file.
export const eventText = ({ action, from }) => [action, from && `(${from})`].filter(Boolean).join(' ');

// { sensors: [{ i, id }], events: [{ id, action, from, i }] }. i is undefined for a sensor that is not in the plan.
export const blockSensors = (plan, i) => sensorsByBlock(plan)(i);

// A value as the table shows it.
const asText = ({ type, options }, value) =>
  type === 'choice' && Object.hasOwn(options, value)
    ? options[value]
    : type === 'bool' && value === 'true'
      ? tr('props.on')
      : type === 'bool' && value === 'false'
        ? tr('props.off')
        : value;
export const shownText = (plan, i, column) => asText(column, shownValue(plan, i, column.name));

// The live elements of a table: [{ i, cells: { NAME: cell } }], in the order of the plan. A cell has
//   value    the value to edit: the one in the file, or the default
//   text     what to show for it
//   isSet    whether the file has it
//   differs  whether to mark it, because it is a setting that differs from the default
//   problem  what is wrong with it, as a sentence, or ''
//   mark     the same in one or two words
//   unused   why Rocrail does not use this value now, as a sentence, or ''
//   items    only for sensors and events: the list from blockSensors. In the table of routes, see route-table.js
// In the table of routes, i is the place of the route in plan.routes.
export function tableRows(plan, tag, tab = 'main') {
  if (tag === 'st') return routeRows(plan);
  const columns = tableColumns(tag, tab, plan),
    names = new Set(columns.map((c) => c.name)),
    levels = new Map(levelList(plan).map((l) => [l.z, l.title])),
    repeated = new Set(names.has('addr') ? repeatedAddresses(plan) : []),
    refs = new Set(references(plan).map((r) => r.id)),
    signals = signalIds(plan),
    sensorsOf = names.has('sensors') ? sensorsByBlock(plan) : null;

  const readOnly = (i, name) => {
    if (name === 'id') return { value: plan.id(i), text: plan.id(i) };
    if (name === 'level') return { value: String(plan.level(i)), text: levels.get(plan.level(i)) };
    const items = sensorsOf(i)[name],
      text = items.map((s) => (name === 'sensors' ? s.id || tr('noId') : `${s.id}: ${eventText(s)}`)).join(', ');
    return { value: text, text, items };
  };
  const problem = (i, { name, type, options }, value) => {
    if (!value) return FINE;
    if (name === 'addr' && repeated.has(i))
      return { problem: tr('tables.sameAddress'), mark: tr('tables.sameAddress.mark') };
    if (type === 'ref' && !refs.has(value)) return { problem: tr('error.noSuchId'), mark: tr('tables.missing') };
    if (type === 'signal' && !signals.has(value)) return { problem: tr('tables.noSignal'), mark: tr('tables.missing') };
    const known =
      type === 'choice'
        ? Object.hasOwn(options, value)
        : type === 'bool'
          ? value === 'true' || value === 'false'
          : type !== 'int' || isNumber(value);
    return known ? FINE : { problem: tr('tables.unknown'), mark: tr('tables.unknown.mark') };
  };
  return plan
    .live()
    .filter((e) => e.tag === tag)
    .map(({ i }) => ({
      i,
      cells: Object.fromEntries(
        columns.map((c) => {
          if (c.type === 'raw') {
            const value = plan.get(i, c.name) ?? '';
            return [c.name, { value, text: value, isSet: true, differs: false, unused: '', ...FINE }];
          }
          if (c.readOnly) return [c.name, { isSet: true, differs: false, unused: '', ...FINE, ...readOnly(i, c.name) }];
          const value = shownValue(plan, i, c.name);
          return [
            c.name,
            {
              value,
              text: asText(c, value),
              isSet: plan.get(i, c.name) !== undefined,
              differs: c.bold && differsFromDefault(plan, i, c.name),
              unused:
                (tag === 'bk' &&
                  UNUSED[c.name]?.(
                    (name) => shownValue(plan, i, name),
                    (name) => plan.get(i, name) !== undefined,
                  )) ||
                '',
              ...problem(i, c, value),
            },
          ];
        }),
      ),
    }));
}

// Returns a new list. Numbers go before other texts, and empty cells are always last. Equal rows keep their order.
export function sortRows(rows, column, descending = false) {
  const natural = naturalOrder(),
    byNumber = ['int', 'level', 'raw'].includes(column.type),
    key = (row) => {
      const { value, text } = row.cells[column.name];
      if (!text) return { rank: 2 };
      if (byNumber && isNumber(value)) return { rank: 0, n: int(value) };
      // Off before on, in every language.
      return { rank: 1, text: column.type === 'bool' ? value : text };
    };
  return rows
    .map((row) => ({ row, key: key(row) }))
    .sort(({ key: a }, { key: b }) => {
      if (a.rank === 2 || b.rank === 2) return a.rank - b.rank;
      const order = a.rank - b.rank || (a.rank === 0 ? a.n - b.n : natural(a.text, b.text));
      return descending ? -order : order;
    })
    .map(({ row }) => row);
}

// The names of the columns where the rows are not all the same. With a single row that is every column.
export function differentColumns(rows, columns) {
  const seen = ({ text, items }) => JSON.stringify([text, items]);
  return columns
    .filter(({ name }) => rows.length < 2 || rows.some((r) => seen(r.cells[name]) !== seen(rows[0].cells[name])))
    .map((c) => c.name);
}

// The rows that have the text in one of their cells, as it is shown. Yes/no columns do not count: On is in most rows.
export function filterRows(rows, columns, text) {
  const q = text.trim().toLowerCase(),
    names = columns.filter((c) => c.type !== 'bool').map((c) => c.name);
  return q ? rows.filter((r) => names.some((name) => r.cells[name].text.toLowerCase().includes(q))) : rows;
}

// A new value for one or more rows of the same table: { changes, error, skipped }. Give changes to plan.apply().
// With an error there are no changes. skipped: sensors that would get their own ID as Block ID.
export function tableChanges(plan, els, attr, value) {
  const field = fieldOf(plan.els[els[0]]?.tag, attr),
    others = els.filter((i) => !plan.els[i].gone && !sameValue(field, shownValue(plan, i, attr), value));
  if (!others.length) return { changes: [], error: '', skipped: [] };
  const { changes, errors, skipped } = plannedChanges(plan, others, { [attr]: { value } }),
    error = errors[attr] || (skipped.length === others.length ? tr('error.ownBlockId') : '');
  if (error) return { changes: [], error, skipped };
  return {
    // Back to the default, where the file has nothing: the attribute is left out again.
    changes: changes.map((c) =>
      plan.original(c.i, attr) === undefined && field.default !== undefined && sameValue(field, c.value, field.default)
        ? { ...c, value: undefined }
        : c,
    ),
    error: '',
    skipped,
  };
}
