// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The interface.
import { I18n } from './lang/i18n.js';
import { Plan } from './core/plan.js';
import { levelList } from './core/levels.js';
import { state, dropDeleted, onChange, refresh, onLanguage } from './state.js';
import { $, el, focusPlan } from './dom.js';
import { ownSymbols } from './symbols/own.js';
import { applyTexts, startLanguage } from './components/language.js';
import { startTooltips } from './components/tooltips.js';
import { say, hideToast, hideBadToast } from './components/toast.js';
import { renderUndo, startUndo } from './components/undo.js';
import { hideColours, startColours } from './components/colours.js';
import { closeMenu, startMenu } from './components/menu.js';
import { renderChecks, startChecks } from './components/checks.js';
import { renderFind, startFind } from './components/find.js';
import { keepLevel, startLevels } from './components/levels.js';
import { drawPalette, startPalette } from './components/palette.js';
import { useSymbols, startOwnSymbols } from './components/own-symbols.js';
import { startSelectionBar } from './components/selection-bar.js';
import { startViewBar, restoreView } from './components/view-bar.js';
import { startAbout } from './dialogs/about.js';
import { startClosing } from './dialogs/closing.js';
import { changeList, openChanges } from './dialogs/changes.js';
import { openUnknown } from './dialogs/unknown.js';
import { startLevelName } from './dialogs/level-name.js';
import { openProperties, startProperties } from './dialogs/properties.js';
import { draw, select, showLit, toggleLit } from './views/plan/canvas.js';
import { fit, zoomBy } from './views/plan/zoom.js';
import { setTool, pickPiece, dropPiece, turn } from './views/plan/placing.js';
import { setLevel, showElements, goTo } from './views/plan/show.js';
import { startMouse } from './views/plan/mouse.js';
import { startKeyboard } from './views/plan/keyboard.js';
import EXAMPLE from './example-station.xml';

const { tr } = I18n;

startLanguage();
startMouse();
startMenu();
startKeyboard();
startPalette({ pickPiece });
startOwnSymbols({ dropPiece });
startProperties();
startTooltips();
startAbout();
startClosing();
startChecks({ showElements });
startFind({ goTo });
startLevels({ setLevel });
startLevelName({ setLevel });

// ---------- files ----------
const BLANK =
  '<?xml version="1.0" encoding="UTF-8"?>\n<plan title="New plan">\n  <zlevel title="Level 0"/>\n  <tklist>\n  </tklist>\n</plan>\n';
function renderFile() {
  const dirty = !!state.plan?.dirty;
  $('show-changes').textContent = tr('file.changes', { n: state.plan ? changeList().length : 0 });
  $('file-name').textContent = state.plan ? state.plan.name : '';
  $('file-name').title = state.plan ? state.plan.name : '';
  $('file-state').textContent = dirty ? tr('file.dirty') : '';
  document.title = state.plan ? `${dirty ? '• ' : ''}${state.plan.name} - ${tr('app.name')}` : tr('app.name');
}
function load(bytes, name) {
  let next;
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
  setTool(null);
  state.plan = next;
  state.sel = new Set();
  $('find').value = '';
  hideToast();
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
startColours();

const mayReplace = (closing) => !state.plan?.dirty || confirm(tr(closing ? 'file.loseClose' : 'file.loseOpen'));
async function openFile(file) {
  if (file && mayReplace()) load(new Uint8Array(await file.arrayBuffer()), file.name);
}
function closePlan() {
  if (!mayReplace(true)) return;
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
const pick = () => $('picker').click();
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
startUndo();
$('show-changes').onclick = openChanges;
startSelectionBar({ openProperties, turn, select });
startViewBar({ zoomBy, fit, showLit, toggleLit });
for (const t of ['dragover', 'drop'])
  window.addEventListener(t, (e) => {
    if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
    e.preventDefault();
    if (t === 'drop' && !document.querySelector('dialog[open]')) openFile(e.dataTransfer.files[0]);
  });
window.addEventListener('beforeunload', (e) => {
  if (state.plan?.dirty) e.preventDefault();
});

// ---------- what follows a change ----------
// The order matters: the functions are called from top to bottom.
// After every change to the plan
onChange(hideBadToast);
// Before drawing, because it can show another level
onChange(keepLevel);
// Before drawing, which also shows how many elements are selected
onChange(dropDeleted);
onChange(draw);
onChange(renderChecks);
onChange(renderFind);
onChange(renderUndo);
onChange(renderFile);
// After the language has changed
onLanguage(hideToast);
onLanguage(hideColours);
onLanguage(closeMenu);
onLanguage(applyTexts);
onLanguage(() => setTool(null));
onLanguage(drawPalette);
// With an open plan, this also draws everything that depends on the plan again
onLanguage(() => useSymbols(ownSymbols()));
// Without a plan, only the file name and the title are left
onLanguage(() => {
  if (!state.plan) renderFile();
});

// ---------- start ----------
setTool(null);
renderFile();
restoreView();
