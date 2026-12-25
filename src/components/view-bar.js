// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The buttons below the plan: zoom, IDs, Light up Block ID and the background.
import { $, focusPlan } from '../dom.js';
import { recall, remember } from '../settings.js';
import { isDark } from '../symbols/element.js';

// Shows or hides which elements have the selected block or sensor as Block ID.
let showLit;
// The colour behind the plan.
export let bg = '#dfe4e0';
export function setBackground(hex) {
  bg = hex;
  const dark = isDark(hex),
    set = (k, v) => document.documentElement.style.setProperty(k, v);
  set('--plan-bg', hex);
  set('--plan-lit', dark ? '#5f6d67' : '#18201d');
  set('--plan-ink', dark ? '#e8edea' : '#18201d');
  set('--plan-box', dark ? '#3a4541' : '#ffffff');
  set('--plan-road', dark ? '#6f7a76' : '#b4bbb7');
  set('--plan-sel', dark ? '#8dbbff' : '#0b57c2');
  set('--plan-sel-fill', dark ? 'rgba(141,187,255,.24)' : 'rgba(11,87,194,.15)');
  document
    .querySelectorAll('#swatches button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hex === hex)));
  remember('layout-editor-bg', hex);
}
function showIds(on) {
  $('canvas').classList.toggle('ids', on);
  $('show-ids').setAttribute('aria-pressed', String(on));
  $('track-ids-wrap').hidden = !on;
  remember('layout-editor-ids', on ? '1' : '');
}
function showTrackIds(on) {
  $('canvas').classList.toggle('no-track-ids', !on);
  $('track-ids').checked = on;
  remember('layout-editor-track-ids', on ? '1' : '0');
}
export const toggleIds = () => showIds(!$('canvas').classList.contains('ids'));
export function startViewBar(parts) {
  ({ showLit } = parts);
  const { zoomBy, fit, toggleLit } = parts;
  $('zoom-in').onclick = () => zoomBy(1.2);
  $('zoom-out').onclick = () => zoomBy(1 / 1.2);
  $('fit').onclick = () => fit();
  $('show-ids').onclick = () => {
    toggleIds();
    focusPlan();
  };
  $('light-up').onclick = () => {
    toggleLit();
    focusPlan();
  };
  $('track-ids').onchange = (e) => {
    showTrackIds(e.target.checked);
    focusPlan();
  };
  document.querySelectorAll('#swatches button').forEach((b) => {
    b.style.setProperty('--c', b.dataset.hex);
    b.onclick = () => setBackground(b.dataset.hex);
  });
}
// Shows what the browser remembers.
export function restoreView() {
  const ids = recall('layout-editor-ids'),
    trackIds = recall('layout-editor-track-ids');
  showIds(ids === '1');
  const light = recall('layout-editor-light-up');
  showLit(light === '1');
  showTrackIds(trackIds !== '0');
  const saved = recall('layout-editor-bg');
  setBackground([...document.querySelectorAll('#swatches button')].some((b) => b.dataset.hex === saved) ? saved : bg);
}
