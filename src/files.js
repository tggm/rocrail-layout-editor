// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Opening, closing and downloading a plan file, and what the top bar says about it.
import { I18n } from './lang/i18n.js';
import { Plan } from './core/plan.js';
import { levelList } from './core/levels.js';
import { state, refresh } from './state.js';
import { $, el, focusPlan } from './dom.js';
import { say, hideToast } from './components/toast.js';
import { changeList, openChanges } from './dialogs/changes.js';
import { openUnknown } from './dialogs/unknown.js';
import { select } from './views/plan/canvas.js';
import { fit } from './views/plan/zoom.js';
import { setTool, endDrag } from './views/plan/placing.js';
import { finishEdit, unfinished } from './views/tables/edit.js';
import { resetView } from './views/view-switch.js';
import EXAMPLE from './example-station.xml';

const { tr } = I18n;

const BLANK =
  '<?xml version="1.0" encoding="UTF-8"?>\n<plan title="New plan">\n  <zlevel title="Level 0"/>\n  <tklist>\n  </tklist>\n</plan>\n';
export function renderFile() {
  const dirty = !!state.plan?.dirty;
  $('show-changes').textContent = tr('file.changes', { n: state.plan ? changeList().length : 0 });
  $('file-name').textContent = state.plan ? state.plan.name : '';
  $('file-name').title = state.plan ? state.plan.name : '';
  $('file-state').textContent = dirty ? tr('file.dirty') : '';
  document.title = state.plan ? `${dirty ? '• ' : ''}${state.plan.name} - ${tr('app.name')}` : tr('app.title');
}
function load(bytes, name) {
  let next;
  hideToast();
  try {
    next = new Plan(bytes, name);
  } catch (e) {
    if (e.unknown) {
      openUnknown(e.unknown, name);
      return;
    }
    say(tr('file.notOpened', { name, reason: e.message }), true);
    return;
  }
  resetView();
  endDrag();
  setTool(null);
  state.plan = next;
  state.sel = new Set();
  $('find').value = '';
  document.body.classList.add('loaded');
  const all = levelList(state.plan);
  state.level = (all.find((l) => l.count) || all[0]).z;
  ['download', 'show-changes'].forEach((id) => {
    $(id).disabled = false;
  });
  refresh();
  fit();
  focusPlan();
}
// A value that is still being typed in a table is kept first. With a wrong one, nothing happens to the plan.
const mayReplace = (closing) =>
  finishEdit() && (!state.plan?.dirty || confirm(tr(closing ? 'file.loseClose' : 'file.loseOpen')));
async function openFile(file) {
  if (file && mayReplace()) load(new Uint8Array(await file.arrayBuffer()), file.name);
}
function closePlan() {
  if (!mayReplace(true)) return;
  resetView();
  endDrag();
  setTool(null);
  select([]);
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  state.plan = null;
  state.sel = new Set();
  document.body.classList.remove('loaded');
  ['download', 'show-changes', 'undo', 'redo'].forEach((id) => {
    $(id).disabled = true;
  });
  renderFile();
  hideToast();
}
function download() {
  if (!finishEdit()) return;
  const a = el('a', {
    href: URL.createObjectURL(new Blob([state.plan.serialize()], { type: 'application/xml' })),
    download: state.plan.name,
  });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  state.plan.markSaved();
  refresh();
  say(tr('file.downloaded', { name: state.plan.name }));
}
const pick = () => {
  if (finishEdit()) $('picker').click();
};
export function startFiles() {
  $('picker').onchange = (e) => {
    openFile(e.target.files[0]);
    e.target.value = '';
  };
  $('open').onclick = pick;
  $('open-first').onclick = pick;
  $('close').onclick = closePlan;
  $('new-plan').onclick = () => load(new TextEncoder().encode(BLANK), 'plan.xml');
  $('example').onclick = () => load(new TextEncoder().encode(EXAMPLE), 'example-station.xml');
  $('download').onclick = download;
  $('show-changes').onclick = openChanges;
  for (const t of ['dragover', 'drop'])
    window.addEventListener(t, (e) => {
      if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
      e.preventDefault();
      if (t === 'drop' && !document.querySelector('dialog[open]')) openFile(e.dataTransfer.files[0]);
    });
  window.addEventListener('beforeunload', (e) => {
    if (state.plan?.dirty || unfinished()) e.preventDefault();
  });
}
