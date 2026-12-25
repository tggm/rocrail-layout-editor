// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The symbols are redrawn and changed, 2026, after those in Rocrail's release of December 2014:
// Copyright (C) 2002-2014 Rob Versluis, Rocrail.net, GPL-2.0-or-later
// The size of a tile, and the small pieces that several drawings share.
import { svg } from '../dom.js';

// The side of a tile, in the units of the drawings.
export const T = 42;

export const rail = (y = 21, w = 42) => [
  svg('path', { class: 'body', d: `M0 ${y}H${w}` }),
  svg('path', { class: 'core', d: `M13 ${y}H29` }),
];
export const thin = (d) => svg('path', { class: 'thin', d }),
  boxed = (d) => svg('path', { class: 'box', d }),
  dot = (x, y, r, c = 'lamp') => svg('circle', { class: c, cx: x, cy: y, r });
export function boxText(label, w, h, vertical, big) {
  const long = vertical ? h : w,
    size = Math.min(big || 16, (long - 12) / (Math.max(label.length, 1) * 0.52));
  return svg(
    'text',
    {
      x: w / 2,
      y: h / 2,
      'font-size': Math.max(size, 4),
      ...(vertical ? { transform: `rotate(-90 ${w / 2} ${h / 2})` } : {}),
    },
    label,
  );
}
