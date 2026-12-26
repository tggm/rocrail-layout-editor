// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The window Properties: the values of the selected elements, for one or for many at once.
import { I18n } from '../lang/i18n.js';
import { FIELDS, commonFields, plannedChanges } from '../core/fields.js';
import { mentions, renameChanges, idProblem } from '../core/rename.js';
import { state, refresh } from '../state.js';
import { $, el } from '../dom.js';
import { kindName, cap, nameOf, byKind } from '../names.js';
import { swatches } from '../components/colours.js';
import { say } from '../components/toast.js';
import { refList } from './id-list.js';

const { tr } = I18n;

// tab: the kind of element that is shown, or 'all'. form: what was filled in, by attribute. newId: the new ID, or null.
let tab = 'all',
  form = {},
  newId = null;
const targets = () => [...state.sel].filter((i) => tab === 'all' || state.plan.kind(i) === tab);
export function openProperties(focus) {
  tab = 'all';
  form = {};
  renderProperties();
  if (!$('properties').open) $('properties').showModal();
  const f = (focus && $(focus)) || $('fields').querySelector('input:enabled, select') || $('apply');
  f.focus();
  if (focus) f.select();
}
function renderProperties() {
  const kinds = byKind([...state.sel]),
    els = targets(),
    one = els.length === 1 && state.sel.size === 1,
    i0 = els[0];
  newId = null;
  $('p-title').textContent = one ? state.plan.id(i0) || tr('noId') : tr('props.title', { n: els.length });
  const b = state.plan.box(i0);
  $('p-sub').textContent = one
    ? tr('props.position', {
        what: `${cap(nameOf(i0))}${['tk', 'sw', 'x'].includes(state.plan.kind(i0)) && state.plan.shape(i0).type !== 'accessory' ? ` (${tr(`type.${state.plan.shape(i0).type}`)})` : ''}`,
        x: b.x,
        y: b.y,
        facing: tr(`facing.${state.plan.ori(i0)}`),
      })
    : tr('props.shared');
  $('tabs').hidden = kinds.length < 2;
  $('tabs').replaceChildren(
    ...[
      ['all', tr('props.all', { n: state.sel.size })],
      ...kinds.map(([k, e]) => [k, `${cap(kindName(k, 2))} (${e.length})`]),
    ].map(([k, t]) => {
      const x = el('button', { type: 'button', textContent: t });
      x.setAttribute('aria-pressed', String(k === tab));
      x.onclick = () => {
        tab = k;
        form = {};
        renderProperties();
        [...$('tabs').children].find((c) => c.textContent === t).focus();
      };
      return x;
    }),
  );
  const fields = commonFields(state.plan, els);
  $('fields').replaceChildren(...(one ? [idField(i0)] : []), ...fields.map((a) => field(a, els)));
  if (!fields.length) $('fields').append(el('p', { textContent: tr('props.noneShared') }));
  $('raw').hidden = !one;
  if (one)
    $('raw-list').replaceChildren(
      ...[...state.plan.els[i0].attrs.keys()].map((a) =>
        el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: state.plan.get(i0, a) || tr('empty') })),
      ),
    );
  updatePlanned();
}
function field(attr, els) {
  const f = FIELDS[attr],
    values = [...new Set(els.map((i) => state.plan.get(i, attr) ?? ''))],
    mixed = values.length > 1,
    id = `f-${attr}`,
    n = els.length;
  const wrap = el('div', { className: 'field' }),
    label = el('label', { htmlFor: id, textContent: f.label });
  let input;
  // The kind of line break in a text with several lines, or undefined. The page itself knows only \n.
  const lineBreak = f.type === 'text' && !mixed ? values[0].match(/\r\n|\r|\n/)?.[0] : undefined,
    counting = f.count && n > 1,
    read = () => {
      form[attr] = {
        value: lineBreak ? input.value.replace(/\n/g, lineBreak) : input.value,
        count: counting && $(`${id}-count`).checked,
      };
      if (!mixed && form[attr].value === values[0] && !form[attr].count) delete form[attr];
      if (f.type === 'bool' && !input.value) delete form[attr];
      updatePlanned();
    };
  if (f.type === 'colour') {
    const now = [...new Set(els.map((i) => state.plan.colour(i)))],
      note = el('p', { className: 'note', id: `${id}-note` });
    note.dataset.help =
      now.length > 1 ? tr('colour.several') : now[0] ? tr('colour.now', { hex: now[0] }) : tr('colour.no');
    input = swatches(now.length > 1 ? null : now[0], (hex) => {
      form.bg = { value: hex };
      note.dataset.help = hex ? tr('colour.willBe', { hex }) : tr('colour.willBeNone');
      updatePlanned();
    }).box;
    input.id = id;
    input.setAttribute('role', 'group');
    input.setAttribute('aria-label', f.label);
    wrap.classList.add('wide');
    wrap.append(el('span', { className: 'title', textContent: f.label }), input, note);
    return wrap;
  }
  if (f.options) {
    const at = (i) => (attr === 'ori' ? state.plan.ori(i) : state.plan.get(i, attr) || Object.keys(f.options)[0]),
      now = [...new Set(els.map(at))];
    input = el('select', { id });
    if (now.length > 1) input.append(el('option', { value: '', textContent: tr('props.mixed') }));
    for (const [v, t] of Object.entries(f.options)) input.append(el('option', { value: v, textContent: t }));
    input.value = now.length > 1 ? '' : now[0];
    input.onchange = () => {
      if (!input.value || (now.length === 1 && input.value === now[0])) delete form[attr];
      else form[attr] = { value: input.value };
      updatePlanned();
    };
  } else if (f.type === 'bool') {
    input = el('select', { id });
    const v = values[0];
    if (mixed || (v !== 'true' && v !== 'false'))
      input.append(el('option', { value: '', textContent: mixed ? tr('props.mixed') : tr('props.notSet') }));
    input.append(
      el('option', { value: 'true', textContent: tr('props.on') }),
      el('option', { value: 'false', textContent: tr('props.off') }),
    );
    input.value = mixed ? '' : v === 'true' || v === 'false' ? v : '';
    input.onchange = read;
  } else {
    // An input would take the line breaks out of the text.
    input = el(lineBreak ? 'textarea' : 'input', {
      id,
      ...(lineBreak ? { rows: 3 } : { type: 'text' }),
      value: mixed ? '' : values[0],
      placeholder: mixed ? tr('props.several') : tr('props.empty'),
      autocomplete: 'off',
      spellcheck: false,
    });
    if (f.type === 'int') input.inputMode = 'numeric';
    input.oninput = read;
  }
  const help = attr === 'addr1' && els.every((i) => state.plan.kind(i) === 'x') ? tr('props.slipHelp') : f.help || '',
    note = el('p', { className: 'note', id: `${id}-note`, textContent: help });
  note.dataset.help = help;
  input.setAttribute('aria-describedby', note.id);
  wrap.append(label, input);
  if (f.type === 'ref') wrap.append(refList(input, $('properties').querySelector('.scroll')));
  if (counting) {
    const c = el('input', { type: 'checkbox', id: `${id}-count`, checked: true });
    c.onchange = () => {
      if (form[attr]) read();
    };
    wrap.append(el('label', { className: 'check' }, c, tr('props.count')));
  }
  wrap.append(note);
  return wrap;
}
function idField(i) {
  const used = mentions(state.plan, i),
    input = el('input', {
      id: 'f-id',
      type: 'text',
      value: state.plan.id(i),
      autocomplete: 'off',
      spellcheck: false,
      disabled: used > 0,
    }),
    note = el('p', { className: 'note', id: 'f-id-note' });
  note.dataset.help = used ? tr('id.used') : tr('id.follow');
  input.setAttribute('aria-describedby', note.id);
  input.oninput = () => {
    newId = input.value === state.plan.id(i) ? null : input.value;
    updatePlanned();
  };
  return el('div', { className: 'field' }, el('label', { htmlFor: 'f-id', textContent: tr('id') }), input, note);
}
function updatePlanned() {
  const els = targets(),
    { changes, errors, skipped } = plannedChanges(state.plan, els, form);
  if ($('f-id')) {
    const name = newId?.trim() ?? null,
      err = name === null ? '' : idProblem(state.plan, els[0], name),
      note = $('f-id-note');
    note.textContent = err || note.dataset.help;
    note.classList.toggle('error', !!err);
    $('f-id').setAttribute('aria-invalid', String(!!err));
    if (err) errors.id = err;
    else if (name !== null && name !== state.plan.id(els[0])) changes.push(...renameChanges(state.plan, els[0], name));
  }
  const n = new Set(changes.map((c) => c.i)).size;
  for (const attr of commonFields(state.plan, els)) {
    const note = $(`f-${attr}-note`),
      err = errors[attr];
    let t = err || note.dataset.help;
    if (!err && attr === 'blockid' && skipped.length) t = tr('props.skipped', { id: form.blockid.value.trim() });
    if (!err && form[attr]?.count)
      t = tr('props.range', {
        from: parseInt(form[attr].value, 10),
        to: parseInt(form[attr].value, 10) + els.length - 1,
      });
    note.textContent = t;
    note.classList.toggle('error', !!err);
    $(`f-${attr}`).setAttribute('aria-invalid', String(!!err));
  }
  $('planned').textContent = Object.keys(errors).length
    ? tr('props.fix')
    : n
      ? tr('props.willChange', { n })
      : tr('props.nothing');
  $('apply').disabled = !n || Object.keys(errors).length > 0;
  return changes;
}
export function startProperties() {
  $('p-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('apply').disabled) return;
    const n = state.plan.apply(updatePlanned());
    $('properties').close();
    refresh();
    say(tr('props.changed', { n }));
  });
}
