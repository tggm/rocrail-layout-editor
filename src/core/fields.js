// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The fields that Properties shows for each kind of element, and the changes that come from its form.
import { I18n } from '../lang/i18n.js';
import { int, footprint } from './shapes.js';
import { references } from './rename.js';
import { obstacles } from './placing.js';

const { tr, has } = I18n;
// The names and help texts are in lang/: field.addr, field.addr.help, option.ori.west.
// default is what Rocrail uses when the attribute is not in the file. Only the tables show it.
// place: a number that says where something is connected. It is not a setting with a usual value.
export const FIELDS = {
  blockid: { type: 'ref', default: '' },
  desc: { type: 'text', default: '' },
  text: { type: 'text' },
  iid: { type: 'text', default: '' },
  bus: { type: 'int', default: '0', place: true },
  addr: { type: 'int', count: true, default: '0', place: true },
  addr1: { type: 'int', count: true },
  port: { type: 'int' },
  port1: { type: 'int' },
  addr2: { type: 'int' },
  port2: { type: 'int' },
  inv: { type: 'bool' },
  activelow: { type: 'bool', default: 'false' },
  len: { type: 'int', default: '0' },
  terminalstation: { type: 'bool', default: 'false' },
  allowchgdir: { type: 'bool', default: 'true' },
  electrified: { type: 'bool', default: 'false' },
  show: { type: 'bool' },
  bg: { type: 'colour' },
  tknr: { type: 'int', count: true },
  cx: { type: 'int', min: 1 },
  cy: { type: 'int', min: 1 },
  ori: { type: 'facing', options: ['west', 'north', 'east', 'south'] },
  accnr: { type: 'int' },
  svgtype: { type: 'int' },
  type: { type: 'choice', options: ['light', 'semaphore'] },
  signal: { type: 'choice', options: ['main', 'distant', 'shunting', 'blockstate'] },
  symbolsize: { type: 'int', min: 1 },
  // Only in the tables. A name with bk. is an attribute of blocks, where type and signal mean something else.
  'bk.type': {
    type: 'choice',
    options: ['none', 'local', 'ice', 'goods', 'shunting', 'turntable', 'regional', 'light', 'lightgoods', 'post'],
    default: 'none',
  },
  'bk.commuter': { type: 'choice', options: ['no', 'yes', 'only'], default: 'yes' },
  'bk.platform': { type: 'text' },
  'bk.mainline': { type: 'bool', default: 'false' },
  'bk.gomanual': { type: 'bool', default: 'true' },
  'bk.allowbbt': { type: 'bool', default: 'true' },
  'bk.freeblockonenter': { type: 'bool', default: 'false' },
  'bk.centertrain': { type: 'bool' },
  'bk.acceptident': { type: 'bool', default: 'false' },
  'bk.acceptghost': { type: 'bool', default: 'false' },
  'bk.wait': { type: 'bool', default: 'true' },
  'bk.waitmode': { type: 'choice', options: ['random', 'fixed', 'loc', 'none'], default: 'none' },
  'bk.waittime': { type: 'int', default: '10' },
  'bk.minwaittime': { type: 'int', default: '1' },
  'bk.maxwaittime': { type: 'int', default: '30' },
  'bk.departdelay': { type: 'int', default: '0' },
  'bk.speed': { type: 'choice', options: ['min', 'mid', 'cruise', 'max', 'percent'], default: 'cruise' },
  'bk.speedpercent': { type: 'int', max: 100, default: '80' },
  'bk.exitspeed': { type: 'choice', options: ['min', 'mid', 'cruise', 'max', 'percent'], default: 'cruise' },
  'bk.exitspeedpercent': { type: 'int', max: 100, default: '80' },
  'bk.stopspeed': { type: 'choice', options: ['min', 'mid', 'percent'], default: 'mid' },
  'bk.stopspeedpercent': { type: 'int', max: 100 },
  'bk.maxkmh': { type: 'int', default: '0' },
  'bk.signal': { type: 'signal', default: '' },
  'bk.wsignal': { type: 'signal', default: '' },
  'bk.signalR': { type: 'signal', default: '' },
  'bk.wsignalR': { type: 'signal', default: '' },
};
// The field of an attribute on elements with this tag.
export const fieldOf = (tag, attr) => FIELDS[`${tag}.${attr}`] || FIELDS[attr];
// The IDs that a block can name as its signals.
export const signalIds = (plan) =>
  new Set(
    plan
      .live()
      .filter((e) => e.tag === 'sg' && plan.id(e.i))
      .map((e) => plan.id(e.i)),
  );
for (const [attr, f] of Object.entries(FIELDS)) {
  const values = f.options;
  Object.defineProperties(f, {
    label: { get: () => tr(`field.${attr}`) },
    help: { get: () => (has(`field.${attr}.help`) ? tr(`field.${attr}.help`) : '') },
  });
  if (values)
    Object.defineProperty(f, 'options', {
      get: () => Object.fromEntries(values.map((v) => [v, tr(`option.${attr}.${v}`)])),
    });
}
const BY_KIND = {
  tk: ['blockid'],
  sw: ['blockid', 'desc', 'iid', 'bus', 'addr1', 'port1', 'inv', 'show'],
  x: ['blockid', 'desc', 'show'],
  fb: ['blockid', 'desc', 'iid', 'bus', 'addr', 'activelow', 'show'],
  bk: ['desc', 'len', 'terminalstation', 'allowchgdir', 'electrified', 'show'],
  sb: ['desc', 'show'],
  sg: ['type', 'signal', 'blockid', 'desc', 'iid', 'bus', 'addr', 'port1', 'show'],
  co: ['svgtype', 'blockid', 'desc', 'iid', 'bus', 'addr', 'port', 'show'],
  tt: ['symbolsize', 'desc', 'iid', 'bus', 'addr', 'show'],
  seltab: ['desc', 'iid', 'bus', 'show'],
  tx: ['text', 'cx', 'cy'],
  dec: ['show'],
  st: ['show'],
};
export function commonFields(plan, els) {
  if (!els.length) return [];
  // Together with other elements, a crossing without a motor offers no address, so that numbering turnouts cannot turn it into a slip.
  const alone = els.every((i) => plan.kind(i) === 'x'),
    slip = (i) =>
      plan.get(i, 'type') === 'crossing' && plan.get(i, 'rectcrossing') !== 'true' && (alone || plan.shape(i).motor);
  const lists = els.map((i) => {
    const k = plan.kind(i),
      f = BY_KIND[k];
    return k === 'x' && slip(i)
      ? BY_KIND.sw
      : k === 'tk' && /nr$/.test(plan.get(i, 'type') || '')
        ? [...f, 'tknr']
        : k === 'sw' && ['threeway', 'dcrossing'].includes(plan.get(i, 'type'))
          ? [...f.slice(0, 6), 'addr2', 'port2', ...f.slice(6)]
          : k === 'sw' && plan.get(i, 'type') === 'accessory'
            ? ['accnr', ...f]
            : f;
  });
  return [...lists[0].filter((f) => lists.every((l) => l.includes(f))), 'ori', 'bg'];
}
// Turns form input into changes. form: { attr: { value, count } }, only for fields the user touched.
export function plannedChanges(plan, els, form) {
  const refs = new Set(references(plan).map((r) => r.id)),
    changes = [],
    errors = {},
    skipped = [];
  const order = [...els].sort((a, b) => {
    const p = plan.box(a),
      q = plan.box(b);
    return plan.level(a) - plan.level(b) || p.y - q.y || p.x - q.x;
  });
  for (const [attr, { value, count }] of Object.entries(form)) {
    const { type, min = 0, max = Infinity, options } = fieldOf(plan.els[els[0]]?.tag, attr),
      v = value.trim();
    if (type === 'colour') {
      changes.push(...plan.colourChanges(order, v).filter((c) => (plan.get(c.i, c.attr) ?? '0') !== c.value));
      continue;
    }
    if (type === 'int' && (!/^\d{1,9}$/.test(v) || int(v) < min || int(v) > max)) {
      errors[attr] = max === Infinity ? tr('error.number', { min }) : tr('error.range', { min, max });
      continue;
    }
    if ((type === 'choice' && !Object.hasOwn(options, v)) || (type === 'bool' && !['true', 'false'].includes(v))) {
      errors[attr] = tr('error.choice');
      continue;
    }
    if (type === 'signal' && v && !signalIds(plan).has(v)) {
      errors[attr] = tr('error.noSuchSignal');
      continue;
    }
    if (type === 'ref' && v && !refs.has(v)) {
      errors[attr] = tr('error.noSuchId');
      continue;
    }
    if (type === 'facing') {
      const turned = order.filter((i) => plan.ori(i) !== v),
        t = order.map((i) => {
          const { x, y } = plan.box(i);
          return { i, x, y, ...footprint(plan.shape(i), v) };
        }),
        used = new Set();
      let total = 0;
      for (const q of t)
        if (!plan.hidden(q.i) && plan.els[q.i].tag !== 'tx')
          for (let n = 0; n < q.w * q.h; n++) {
            used.add(`${plan.level(q.i)}:${q.x + (n % q.w)}:${q.y + Math.floor(n / q.w)}`);
            total++;
          }
      if (turned.length && (obstacles(plan, t).blockers.length || used.size < total))
        errors[attr] = tr('error.noRoomToFace');
      else turned.forEach((i) => changes.push({ i, attr, value: v }));
      continue;
    }
    order.forEach((i, n) => {
      if (type === 'ref' && v && v === plan.id(i)) {
        skipped.push(i);
        return;
      }
      const next = type === 'int' ? String(int(v) + (count ? n : 0)) : type === 'text' ? value : v;
      if ((plan.get(i, attr) ?? '') !== next) changes.push({ i, attr, value: next });
    });
  }
  return { changes, errors, skipped };
}
