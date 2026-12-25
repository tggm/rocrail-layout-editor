// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Decides what lights up on the plan with a selection.
import { REFERENCED } from './rename.js';

// What lights up with a selection: { ids, lit, owners }. A block or sensor lights up the elements that have it as Block ID.
// Any other element, or a sensor that nothing points to, stands for its own Block ID. owners are the blocks and sensors with those IDs. Links are not followed further.
export function lightUp(plan, els) {
  const live = plan.live(),
    used = new Set(live.map((e) => plan.get(e.i, 'blockid')).filter(Boolean)),
    ids = new Set();
  for (const i of els) {
    const id = plan.id(i),
      block = plan.get(i, 'blockid'),
      target = REFERENCED.includes(plan.els[i].tag) && id;
    if (block && !(target && used.has(id))) ids.add(block);
    else if (target) ids.add(id);
  }
  const lit = live.filter((e) => ids.has(plan.get(e.i, 'blockid'))).map((e) => e.i);
  return {
    ids: [...ids],
    lit,
    owners: live
      .filter((e) => used.has(plan.id(e.i)) && REFERENCED.includes(e.tag) && ids.has(plan.id(e.i)))
      .map((e) => e.i),
  };
}
