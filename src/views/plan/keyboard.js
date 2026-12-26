// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The keys that work on the plan.
import { CLOCKWISE, ANTICLOCKWISE } from '../../core/shapes.js';
import { state } from '../../state.js';
import { $, focusPlan } from '../../dom.js';
import { closeMenu } from '../../components/menu.js';
import { undo, redo } from '../../components/undo.js';
import { toggleIds } from '../../components/view-bar.js';
import { openProperties } from '../../dialogs/properties.js';
import { canvas, visible, select } from './canvas.js';
import { fit, zoomBy } from './zoom.js';
import { tool, setTool, pointer, endDrag, paintGhost, moveSelection, turn, removeSelection } from './placing.js';

const stopPan = () => {
  pointer.space = false;
  canvas.classList.remove('pan');
};
export function startKeyboard() {
  document.addEventListener('keydown', (e) => {
    if (!state.plan || state.view !== 'plan' || document.querySelector('dialog[open]')) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(),
      ctrl = e.ctrlKey || e.metaKey,
      inMenu = $('menu').contains(e.target),
      onButton = e.target.tagName === 'BUTTON';
    // The menu is about the selection of the moment it was opened. A key that does something else closes it.
    if (!$('menu').hidden && !/^(arrow|enter$| $|tab$|escape$|shift$|control$|alt$|meta$)/.test(k)) {
      closeMenu();
      focusPlan();
    }
    if (ctrl && k === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (ctrl && k === 'y') {
      e.preventDefault();
      redo();
    } else if (ctrl && k === 'a') {
      e.preventDefault();
      setTool(null);
      select(visible());
    } else if (ctrl && k === 'f') {
      e.preventDefault();
      $('find').focus();
      $('find').select();
    } else if (ctrl || e.altKey) return;
    else if (k === 'r') {
      e.preventDefault();
      if (tool) {
        tool.ori = (e.shiftKey ? ANTICLOCKWISE : CLOCKWISE)[tool.ori];
        tool.button.dataset.ori = tool.ori;
        paintGhost();
      } else turn(!e.shiftKey);
    } else if ((k === 'delete' || k === 'backspace') && state.sel.size) {
      e.preventDefault();
      removeSelection();
    } else if (/^arrow/.test(k) && state.sel.size && !inMenu && !e.target.closest?.('#palette, aside')) {
      e.preventDefault();
      const [dx, dy] = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      moveSelection(dx, dy);
    } else if (k === ' ' && !onButton) {
      e.preventDefault();
      pointer.space = true;
      canvas.classList.add('pan');
    } else if (k === 'escape') {
      if (!$('menu').hidden) {
        closeMenu();
        focusPlan();
      } else if (pointer.drag) endDrag();
      else if (tool) setTool(null);
      else select([]);
    } else if (k === 'enter' && !onButton && state.sel.size) {
      e.preventDefault();
      openProperties();
    } else if (k === 'f') fit();
    else if (k === 'i') toggleIds();
    else if (k === '+' || k === '=') zoomBy(1.2);
    else if (k === '-') zoomBy(1 / 1.2);
  });
  document.addEventListener('keyup', (e) => {
    if (e.key === ' ') stopPan();
  });
  window.addEventListener('blur', stopPan);
}
