// Writes src/demo-plan.xml, the plan behind "Try the example": a station on a loop line, a goods yard, an engine depot
// and a hidden yard on a second level. Run it after a change here, then build.
// Everything is drawn first. The names, the Block IDs and the routes follow from the drawing.
import fs from 'node:fs';
import path from 'node:path';
import { CCW, OPP, STEP, TURNS, shape } from '../src/core/shapes.js';

const els = [];
const add = (tag, x, y, attrs = {}, z = 0) => {
  const el = { tag, x, y, z, attrs };
  els.push(el);
  return el;
};
const tk = (x, y, type = 'straight', ori, z) => add('tk', x, y, { type, ...(ori && { ori }) }, z);
const run = (y, from, to, z) => {
  for (let x = from; x <= to; x++) tk(x, y, 'straight', undefined, z);
};
const column = (x, from, to, attrs = {}) => {
  for (let y = from; y <= to; y++) add('tk', x, y, { type: 'straight', ori: 'north', ...attrs });
};
let turnout = 0,
  sensor = 0,
  signal = 100,
  output = 200;
const sw = (x, y, type, ori, attrs = {}, z = 0) =>
  add('sw', x, y, { type, ...(ori && { ori }), addr1: ++turnout, ...attrs }, z);
const fb = (x, y, desc, z = 0, attrs = {}) => add('fb', x, y, { desc, addr: ++sensor, ...attrs }, z);
const sg = (x, y, attrs = {}, z = 0) => add('sg', x, y, { type: 'light', signal: 'main', addr: ++signal, ...attrs }, z);
const tx = (x, y, text, cx, z = 0, attrs = {}) => add('tx', x, y, { text, cx, cy: 1, ...attrs }, z);

// A block with a sensor at each end, and signals where a train can leave. The + side of a block is its west end.
function block(x, y, attrs, { z = 0, west = true, east = true, look = {} } = {}) {
  const bk = add('bk', x, y, attrs, z);
  bk.sensors = [fb(x - 1, y, `${attrs.desc}, west`, z), fb(x + 4, y, `${attrs.desc}, east`, z)];
  if (west) bk.signalR = sg(x - 2, y, { ori: 'west', ...look }, z);
  if (east) bk.signal = sg(x + 5, y, { ori: 'east', ...look }, z);
  return bk;
}

// ---- Level 0: the station
tk(2, 4, 'curve', 'north');
tk(3, 4);
const westThroat = fb(4, 4, 'Station turnouts, west');
[4, 5, 6].forEach((y, i) => {
  sw(5 + i, y, 'right');
  tk(5 + i, y + 1, 'curve', 'east');
});
[
  [4, 6, 30],
  [5, 7, 29],
  [6, 8, 28],
  [7, 8, 28],
].forEach(([y, from, to], i) => {
  run(y, from, 14);
  run(y, 23, to);
  const goods = i === 3;
  block(17, y, {
    desc: goods ? 'Goods loop' : `Platform ${i + 1}`,
    platform: goods ? '' : i + 1,
    len: [220, 220, 200, 180][i],
    type: goods ? 'goods' : 'none',
    wait: 'true',
    waitmode: goods ? 'fixed' : 'random',
    ...(goods ? { waittime: 20 } : { minwaittime: 5, maxwaittime: [30, 30, 15][i] }),
    speed: 'mid',
    stopspeed: 'min',
    mainline: goods ? 'false' : 'true',
  });
});
[4, 5, 6].forEach((y, i) => {
  sw(31 - i, y, 'left');
  tk(31 - i, y + 1, 'curve', 'south');
});
const eastThroat = fb(32, 4, 'Station turnouts, east');
tk(33, 4, 'curve');
tx(17, 2, 'Central Station', 5, 0, { bold: 'true' });
add('sw', 17, 3, { type: 'accessory', accnr: 52, desc: 'Platform roof' });
add('sw', 17, 8, { type: 'accessory', accnr: 52, desc: 'Platform roof' });

// ---- the line back, with two blocks
column(33, 5, 11);
tk(33, 12, 'curve', 'south');
add('sw', 32, 12, { type: 'accessory', accnr: 12, desc: 'Level crossing', addr1: ++turnout });
tk(31, 12);
const LINE_BLOCK = { len: 260, type: 'none', wait: 'false', speed: 'cruise', maxkmh: 120, mainline: 'true' };
block(25, 12, { desc: 'Main line, east', ...LINE_BLOCK });
run(12, 20, 22);
const junction = fb(19, 12, 'Junction');
tk(18, 12);
sw(17, 12, 'left');
run(12, 15, 16);
sw(14, 12, 'right');
tk(13, 12);
block(7, 12, { desc: 'Main line, west', ...LINE_BLOCK });
run(12, 3, 4);
tk(2, 12, 'curve', 'east');
column(2, 5, 11);

// ---- the junction: from the line to the hidden yard, the depot and the goods yard
tk(12, 13, 'connector', 'east').attrs.tknr = 10;
tk(13, 13);
sw(14, 13, 'right', 'east');
tk(15, 13);
sw(16, 13, 'dcrossing', undefined, { dir: 'false', addr2: ++turnout });
tk(18, 13);
tk(19, 13, 'curve');
tx(8, 13, 'To the hidden yard', 4);

// ---- the goods yard
column(19, 14, 14);
tk(19, 15, 'curve', 'east');
tk(20, 15);
sw(21, 15, 'threeway', 'east', { addr2: ++turnout });
tk(21, 14, 'curve', 'north');
tk(21, 16, 'curve', 'east');
[14, 15, 16].forEach((y, i) => {
  sw(22, y, 'decoupler');
  block(
    25,
    y,
    { desc: `Goods yard ${i + 1}`, len: 160, type: 'goods', terminalstation: 'true', speed: 'min' },
    { east: false, look: { signal: 'shunting' } },
  );
  tk(30, y);
  tk(31, y, 'buffer');
});
tx(25, 13, 'Goods yard', 4, 0, { bold: 'true' });

// ---- the engine depot
column(16, 14, 15);
tk(16, 16, 'curve', 'south');
run(16, 14, 15);
block(
  8,
  16,
  {
    desc: 'Engine depot',
    len: 60,
    type: 'light',
    wait: 'true',
    waitmode: 'fixed',
    waittime: 60,
    speed: 'min',
    terminalstation: 'true',
  },
  { west: false, look: { type: 'semaphore' } },
);
run(16, 5, 6);
add('tt', 0, 14, { desc: 'Turntable', symbolsize: 5 });
tx(0, 13, 'Engine depot', 4, 0, { bold: 'true' });

// ---- the town
const road = { road: 'true' };
for (let x = 8; x <= 31; x++) {
  if (x === 14) fb(x, 9, 'Bus stop', 0, road);
  else if (x === 22) add('sw', x, 9, { type: 'right', ...road, addr1: ++turnout, desc: 'Road to the factory' });
  else add('tk', x, 9, { type: 'straight', ...road });
}
column(22, 10, 11, road);
add('tk', 32, 9, { type: 'curve', ...road });
column(32, 10, 11, road);
column(32, 13, 18, road);
add('tk', 32, 19, { type: 'curve', ori: 'south', ...road });
for (let x = 8; x <= 31; x++) add('tk', x, 19, { type: 'straight', ...road });
[
  [53, 9, 10],
  [53, 12, 10],
  [51, 16, 10],
  [55, 15, 10],
  [54, 23, 10],
  [53, 8, 17],
  [53, 11, 17],
  [55, 14, 17],
  [51, 20, 17],
  [54, 27, 17],
].forEach(([accnr, x, y]) => add('sw', x, y, { type: 'accessory', accnr }));
tx(8, 8, 'Town', 2, 0, { bold: 'true' });

// ---- the lights
tx(26, 1, 'Lights', 3);
[
  [0, 'Station lights'],
  [0, 'Street lights'],
  [1, 'Goods yard lights'],
].forEach(([svgtype, desc], i) => add('co', 26 + 2 * i, 2, { svgtype, desc, addr: ++output }));

// ---- Level 1: the hidden yard
tk(2, 4, 'connector', 'east', 1).attrs.tknr = 10;
tk(3, 4, 'straight', undefined, 1);
const hidden = fb(4, 4, 'Hidden yard turnouts', 1);
sw(5, 4, 'twoway', 'east', {}, 1);
tk(5, 3, 'curve', 'north', 1);
tk(5, 5, 'curve', 'east', 1);
sw(6, 5, 'right', undefined, {}, 1);
tk(6, 6, 'curve', 'east', 1);
[
  [3, 6],
  [5, 7],
  [6, 7],
].forEach(([y, from], i) => {
  run(y, from, 7, 1);
  block(
    10,
    y,
    {
      desc: `Hidden yard ${i + 1}`,
      len: 240,
      type: 'none',
      terminalstation: 'true',
      wait: 'true',
      waitmode: 'random',
      minwaittime: 30,
      maxwaittime: 120,
      speed: 'mid',
    },
    { z: 1, east: false },
  );
  tk(15, y, 'straight', undefined, 1);
  tk(16, y, 'buffer', undefined, 1);
});
tx(10, 1, 'Hidden yard', 4, 1, { bold: 'true' });
tx(1, 2, 'To the main line', 4, 1);

// ---- Some free space at the left, on both levels
for (const el of els) el.x += 2;

// ---- Names: 1, 2, 3 and so on for each kind, from top to bottom and left to right.
const NAMES = {
  ...{ bk: 'block', tk: 'track', fb: 'sensor', sw: 'switch', sg: 'signal' },
  ...{ tx: 'text', co: 'output', tt: 'turntable' },
};
els.sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
const count = {};
for (const el of els) el.id = `${NAMES[el.tag]}${(count[el.tag] = (count[el.tag] || 0) + 1)}`;

// ---- The tiles, and the way through each of them
const turned = (side, ori) => {
  for (let n = TURNS[ori] || 0; n > 0; n--) side = CCW[side];
  return side;
};
const tiles = new Map(),
  key = (z, x, y) => `${z}:${x}:${y}`;
for (const el of els) {
  if (el.tag === 'tx') continue;
  const s = shape(el.tag, (name) => (el.attrs[name] === undefined ? null : String(el.attrs[name])));
  if (!s.known) throw new Error(`${el.id}: unknown shape`);
  if (s.w > 1 && el.attrs.ori && ['tk', 'sw', 'bk'].includes(el.tag)) throw new Error('only unturned long pieces here');
  for (let i = 0; i < s.w * s.h; i++) {
    const k = key(el.z, el.x + (i % s.w), el.y + Math.floor(i / s.w));
    if (tiles.has(k)) throw new Error(`${el.id} is on top of ${tiles.get(k).el.id}`);
    tiles.set(k, { el, sides: [...(s.sides[i] || '')].map((side) => turned(side, el.attrs.ori)) });
  }
}
// The positions of a turnout by the two sides that they join, facing west. The names are those of Rocrail's own routes.
const POSITIONS = {
  left: { EW: 'straight', ES: 'turnout' },
  right: { EW: 'straight', SW: 'turnout' },
  threeway: { EW: 'straight', ES: 'left', EN: 'right' },
  twoway: { EN: 'straight', ES: 'turnout' },
  dcrossing: { EW: 'straight', NS: 'turnout', ES: 'left', NW: 'right' },
};
const at = (z, x, y) => tiles.get(key(z, x, y));
// Where a train that comes in on one side can leave an element: [side, position].
function exits({ el, sides }, from) {
  const positions = el.tag === 'sw' && !el.attrs.road && POSITIONS[el.attrs.type];
  if (!positions) return sides.filter((s) => s !== from).map((s) => [s, '']);
  return Object.entries(positions)
    .map(([ends, name]) => [[...ends].map((s) => turned(s, el.attrs.ori)), name])
    .filter(([ends]) => ends.includes(from))
    .map(([ends, name]) => [ends.find((s) => s !== from), name]);
}
const connectors = els.filter((el) => el.attrs.type === 'connector');
// The next tile, or the other connector with the same number.
function step({ z, x, y }, side) {
  const next = { z, x: x + STEP[side][0], y: y + STEP[side][1], from: OPP[side] },
    tile = at(z, next.x, next.y);
  if (tile?.el.attrs.type !== 'connector') return [next, []];
  const other = connectors.find((el) => el !== tile.el && el.attrs.tknr === tile.el.attrs.tknr),
    out = turned('W', other.attrs.ori);
  return [{ z: other.z, x: other.x + STEP[out][0], y: other.y + STEP[out][1], from: OPP[out] }, [tile.el, other]];
}
// Every track must go on in the next tile. Roads end in the town, and the track to the turntable ends at its edge.
for (const [k, { el, sides }] of tiles) {
  const [z, x, y] = k.split(':').map(Number);
  for (const side of sides) {
    const next = at(z, x + STEP[side][0], y + STEP[side][1]);
    if (el.attrs.road || next?.el.tag === 'tt') continue;
    if (!next?.sides.includes(OPP[side])) throw new Error(`${el.id} at ${x}, ${y}: nothing to the ${side}`);
  }
}

// ---- Routes: every way from one block to the next
const routes = [];
const isBlock = (el) => el.tag === 'bk',
  nameOf = (bk, side) => `[${bk.id}${side === 'W' ? '+' : '-'}]`;
function follow(start, startSide, place, side, passed, commands) {
  const [next, joined] = step(place, side),
    tile = at(next.z, next.x, next.y);
  if (!tile || tile.el.tag === 'tt') return;
  passed = [...passed, ...joined];
  if (isBlock(tile.el)) {
    routes.push({
      id: `${nameOf(start, startSide)}-${nameOf(tile.el, next.from)}`,
      from: [start, startSide],
      to: [tile.el, next.from],
      passed,
      commands,
    });
    return;
  }
  if (passed.includes(tile.el) && tile.el.attrs.type !== 'dcrossing') throw new Error('a route goes in a circle');
  for (const [out, position] of exits(tile, next.from)) {
    // A slip has two tiles. The way out may be on the other one.
    const onto = [next.x, tile.el.x, tile.el.x + 1].find((x) => {
      const t = at(next.z, x, next.y);
      return t?.el === tile.el && t.sides.includes(out);
    });
    follow(
      start,
      startSide,
      { ...next, x: onto },
      out,
      [...passed, tile.el],
      position ? [...commands, [tile.el, position]] : commands,
    );
  }
}
const ends = (bk) => [
  ['W', bk],
  ['E', { ...bk, x: bk.x + 3 }],
];
for (const bk of els.filter(isBlock)) for (const [side, place] of ends(bk)) follow(bk, side, place, side, [], []);

// Two ways between the same two ends would have the same ID. The one with fewer turnouts stays.
routes.sort((a, b) => a.commands.length - b.commands.length);
const taken = new Set();
for (let i = 0; i < routes.length; i++) {
  if (taken.has(routes[i].id)) routes.splice(i--, 1);
  else taken.add(routes[i].id);
}
routes.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));

// ---- Block IDs: a track belongs to the block it leads to. Between turnouts it belongs to the sensor of that section.
const SECTIONS = [westThroat, eastThroat, junction, hidden];
for (const bk of els.filter(isBlock))
  for (const [side, place] of ends(bk)) {
    let next = place,
      out = side;
    for (;;) {
      [next] = step(next, out);
      const tile = at(next.z, next.x, next.y);
      if (!tile || SECTIONS.includes(tile.el) || !['tk', 'fb', 'sg', 'sw'].includes(tile.el.tag)) break;
      if (tile.el.tag === 'sw' && !['accessory', 'decoupler'].includes(tile.el.attrs.type)) break;
      // A decoupler or a level crossing does not divide the track.
      tile.el.attrs.blockid = bk.id;
      const [way] = exits(tile, next.from);
      if (!way) break;
      out = way[0];
    }
  }
for (const { el, sides } of tiles.values())
  if (
    sides.length &&
    ['tk', 'sw'].includes(el.tag) &&
    !el.attrs.road &&
    !el.attrs.blockid &&
    el.attrs.type !== 'accessory'
  )
    el.attrs.blockid = (el.z === 1 ? hidden : el.y > 8 ? junction : el.x < 18 ? westThroat : eastThroat).id;
for (const el of els) {
  const through = routes.filter((r) => r.passed.includes(el)).map((r) => r.id);
  if (through.length) el.attrs.routeids = through.join(',');
}

// ---- Colours: one light colour of the editor for each area, for its name and its track. The main line and the turnouts
// between the areas stay plain.
const AREAS = [
  ['#9cc4ff', 'Central Station', /^Platform/],
  ['#ffe066', 'Goods yard', /^Goods/],
  ['#a4dc97', 'Engine depot', /^Engine/],
  ['#8fd8d2', 'Hidden yard', /^Hidden yard \d/],
];
for (const [colour, title, blocks] of AREAS) {
  const ids = els.filter((el) => isBlock(el) && blocks.test(el.attrs.desc)).map((el) => el.id),
    [bgred, bggreen, bgblue] = colour.match(/\w\w/g).map((n) => parseInt(n, 16));
  for (const el of els)
    if (ids.includes(el.attrs.blockid) || el.attrs.text === title) Object.assign(el.attrs, { bgred, bggreen, bgblue });
}

// ---- The file
const escape = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const xml = (tag, attrs, inner = '') => {
  const text = Object.entries(attrs)
    .map(([k, v]) => ` ${k}="${escape(v)}"`)
    .join('');
  return inner ? `    <${tag}${text}>\n${inner}    </${tag}>\n` : `    <${tag}${text}/>\n`;
};
const events = (bk) => {
  const [west, east] = bk.sensors.map((s) => s.id);
  return [
    [west, 'enter', 'all'],
    [east, 'in', 'all'],
    [east, 'enter', 'all-reverse'],
    [west, 'in', 'all-reverse'],
  ]
    .map(([id, action, from]) => `      <fbevent id="${id}" action="${action}" from="${from}" byroute="${from}"/>\n`)
    .join('');
};
const list = (name, items) => (items.length ? `  <${name}>\n${items.join('')}  </${name}>\n` : '');
const lists = ['bk', 'sw', 'fb', 'tk', 'sg', 'tx', 'co', 'tt'].map((tag) =>
  list(
    `${tag}list`,
    els
      .filter((el) => el.tag === tag)
      .map((el) => {
        const { x, y, z, id } = el,
          signals = isBlock(el) ? { signal: el.signal?.id ?? '', signalR: el.signalR?.id ?? '' } : {};
        return xml(tag, { id, x, y, z, ...el.attrs, ...signals }, isBlock(el) ? events(el) : '');
      }),
  ),
);
const routeList = list(
  'stlist',
  routes.map(({ id, from, to, commands }) =>
    xml(
      'st',
      {
        ...{ id, bka: from[0].id, bkaside: from[1] === 'W', bkb: to[0].id, bkbside: to[1] === 'W' },
        ...{ show: 'false', x: 0, y: 0 },
      },
      commands.map(([el, cmd]) => `      <swcmd id="${el.id}" type="sw" cmd="${cmd}"/>\n`).join(''),
    ),
  ),
);
fs.writeFileSync(
  path.join(import.meta.dirname, '../src/demo-plan.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<plan title="Demo plan">\n` +
    `  <zlevel title="Main level" z="0"/>\n  <zlevel title="Hidden yard" z="1"/>\n${lists.join('')}${routeList}</plan>\n`,
);
console.log(`src/demo-plan.xml: ${els.length} elements, ${routes.length} routes`);
