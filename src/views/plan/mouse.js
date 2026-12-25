// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// What the mouse does on the plan.
import { state } from '../../state.js';
import { $, focusPlan } from '../../dom.js';
import { hideColours } from '../../components/colours.js';
import { closeMenu } from '../../components/menu.js';
import { openProperties } from '../../dialogs/properties.js';
import { canvas, visible, select } from './canvas.js';
import { view, size, paintView, zoomAt, point, toTiles, hit } from './zoom.js';
import { tool, setTool, pointer, endDrag, buildItems, moveBy, paintGhost, build, moveSelection } from './placing.js';
import { openPlanMenu } from './menu.js';

export function startMouse() {
  canvas.addEventListener('pointerdown', (e) => {
    closeMenu();
    hideColours();
    if (!state.plan || e.button === 2) return;
    pointer.hover = null;
    if (e.button === 1) e.preventDefault();
    const p = point(e),
      on = hit(p),
      pan = e.button === 1 || pointer.space,
      plain = !e.shiftKey && !e.ctrlKey && !e.metaKey;
    pointer.drag = {
      pan,
      build: !pan && !!tool,
      move: !pan && !tool && plain && on !== undefined && state.sel.has(on),
      id: e.pointerId,
      x0: p.x,
      y0: p.y,
      x1: p.x,
      y1: p.y,
      vx: view.x,
      vy: view.y,
    };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.toggle('panning', pointer.drag.pan);
    focusPlan();
    if (pointer.drag.build) paintGhost();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.plan) return;
    if (!pointer.drag) {
      const p = point(e);
      pointer.hover = p;
      if (tool) paintGhost();
      else {
        const i = hit(p);
        canvas.classList.toggle('grab-sel', i !== undefined && state.sel.has(i));
      }
      return;
    }
    if (e.pointerId !== pointer.drag.id) return;
    const p = point(e);
    pointer.drag.x1 = p.x;
    pointer.drag.y1 = p.y;
    if (pointer.drag.pan) {
      view.x = pointer.drag.vx + p.x - pointer.drag.x0;
      view.y = pointer.drag.vy + p.y - pointer.drag.y0;
      paintView();
      return;
    }
    if (pointer.drag.build || pointer.drag.move) {
      paintGhost();
      return;
    }
    const m = $('marquee');
    m.hidden = Math.hypot(p.x - pointer.drag.x0, p.y - pointer.drag.y0) < 5;
    Object.assign(m.style, {
      left: `${Math.min(pointer.drag.x0, p.x)}px`,
      top: `${Math.min(pointer.drag.y0, p.y)}px`,
      width: `${Math.abs(p.x - pointer.drag.x0)}px`,
      height: `${Math.abs(p.y - pointer.drag.y0)}px`,
    });
  });
  canvas.addEventListener('pointerleave', () => {
    if (!pointer.drag) {
      pointer.hover = null;
      $('ghost').replaceChildren();
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!pointer.drag || e.pointerId !== pointer.drag.id) return;
    const d = pointer.drag,
      add = e.shiftKey || e.ctrlKey || e.metaKey;
    if (d.build) {
      const items = buildItems();
      endDrag();
      pointer.hover = point(e);
      build(items);
      return;
    }
    const by = d.move ? moveBy() : null;
    endDrag();
    if (d.pan) return;
    if (by && (by.dx || by.dy)) {
      moveSelection(by.dx, by.dy);
      return;
    }
    if (Math.hypot(d.x1 - d.x0, d.y1 - d.y0) < 5) {
      const i = hit({ x: d.x0, y: d.y0 });
      if (i === undefined) {
        if (!add) select([]);
        return;
      }
      if (!add) select([i]);
      else {
        const n = new Set(state.sel);
        if (!n.delete(i)) n.add(i);
        select(n);
      }
      return;
    }
    const a = toTiles({ x: Math.min(d.x0, d.x1), y: Math.min(d.y0, d.y1) }),
      b = toTiles({ x: Math.max(d.x0, d.x1), y: Math.max(d.y0, d.y1) });
    const inside = visible().filter((i) => {
      const q = state.plan.box(i);
      return q.x < b.x && q.x + q.w > a.x && q.y < b.y && q.y + q.h > a.y;
    });
    select(add ? [...state.sel, ...inside] : inside);
  });
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('dblclick', (e) => {
    if (state.plan && !tool && hit(point(e)) !== undefined && state.sel.size) openProperties();
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!state.plan) return;
      e.preventDefault();
      closeMenu();
      const p = point(e);
      zoomAt(view.k * Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0015), p.x, p.y);
    },
    { passive: false },
  );
  canvas.addEventListener('contextmenu', (e) => {
    if (!state.plan) return;
    e.preventDefault();
    endDrag();
    if (tool) {
      setTool(null);
      return;
    }
    const p = e.clientX || e.clientY ? point(e) : { x: size().w / 2, y: size().h / 2 },
      i = hit(p);
    if (i !== undefined && !state.sel.has(i)) select([i]);
    openPlanMenu(p, i !== undefined);
  });
}
