// Writes a plan with every element type in its four orientations, to check the drawings by eye.
// Run with: node test/make-all-types.js all-types.xml
import fs from 'node:fs';

const L = {};
let n = 0,
  y = 1;
const put = (tag, x, yy, a) => {
  (L[tag] ||= []).push(
    `    <${tag} id="${a.id || tag + ++n}" x="${x}" y="${yy}" z="0"${Object.entries(a)
      .filter(([k]) => k !== 'id')
      .map(([k, v]) => ` ${k}="${v}"`)
      .join('')}/>`,
  );
};
const O = ['west', 'north', 'east', 'south'];
let col = 1;
const row = (label, tag, a, size = 1) => {
  put('tx', col, y, { text: label, cx: 4, cy: 1 });
  O.forEach((ori, i) => put(tag, col + 5 + i * (size + 1), y, { ...a, ori }));
  y += size + 1;
};
for (const t of [
  'straight',
  'curve',
  'buffer',
  'connector',
  'concurveleft',
  'concurveright',
  'dir',
  'dirall',
  'tracknr',
  'curvenr',
])
  row(t, 'tk', { type: t, ...(/nr$/.test(t) ? { tknr: 7 } : {}) });
col = 15;
y = 1;
for (const t of ['left', 'right', 'threeway', 'twoway', 'decoupler']) row(t, 'sw', { type: t, addr1: ++n });
row('crossing 90', 'sw', { type: 'crossing', rectcrossing: 'true' });
row('raster left', 'sw', { type: 'crossing', swtype: 'raster', dir: 'true' });
row('raster right', 'sw', { type: 'crossing', swtype: 'raster' });
row('sensor', 'fb', { addr: 1 });
row('curved sensor', 'fb', { addr: 1, curve: 'true' });
col = 29;
y = 1;
row('crossing left', 'sw', { type: 'crossing', dir: 'true' }, 2);
row('crossing right', 'sw', { type: 'crossing' }, 2);
row('ccrossing', 'sw', { type: 'ccrossing' }, 2);
row('dcrossing left', 'sw', { type: 'dcrossing', dir: 'true', addr1: ++n }, 2);
row('dcrossing right', 'sw', { type: 'dcrossing', addr1: ++n }, 2);
row('small block', 'bk', { smallsymbol: 'true' }, 2);
row('signal', 'sg', {});
row('output', 'co', {});
col = 47;
y = 1;
row('block', 'bk', {}, 4);
row('staging', 'sb', {}, 4);
row('sel. table', 'seltab', { nrtracks: 4 }, 4);
put('tx', col, y, { text: 'turntable', cx: 4, cy: 1 });
put('tt', col + 5, y, { symbolsize: 5, id: 'tt1' });
y += 6;
// The traverser and the larger accessories, then the small ones, road, signals and outputs.
row('traverser', 'tt', { traverser: 'true' }, 8);
for (const [nr, size] of [
  [1, 2],
  [40, 4],
  [41, 4],
  [51, 4],
  [52, 4],
  [53, 2],
  [54, 3],
])
  row(`accessory ${nr}`, 'sw', { type: 'accessory', accnr: nr }, size);
col = 15;
y = 24;
for (const nr of [2, 4, 5, 6, 10, 11, 12, 20, 24, 55]) row(`accessory ${nr}`, 'sw', { type: 'accessory', accnr: nr });
for (const t of [0, 1, 4, 5, 7, 8]) row(`output ${t}`, 'co', { svgtype: t });
row('slip subleft', 'sw', { type: 'dcrossing', subtype: 'subleft', addr1: ++n }, 2);
row('slip subright', 'sw', { type: 'dcrossing', subtype: 'subright', addr1: ++n }, 2);
row('decoder', 'dec', { show: 'true' });
col = 1;
y = 24;
for (const t of ['light', 'semaphore'])
  for (const s of ['main', 'distant', 'shunting', 'blockstate']) row(`${t} ${s}`, 'sg', { type: t, signal: s });
for (const t of ['straight', 'curve', 'dir', 'dirall', 'curve90', 'dcurve'])
  row(`road ${t}`, 'tk', { type: t, road: 'true' });
for (const t of ['left', 'right', 'threeway', 'twoway']) row(`road ${t}`, 'sw', { type: t, road: 'true', addr1: ++n });
row('road sensor', 'fb', { road: 'true', addr: ++n });
col = 29;
y = 28;
row('road 90', 'sw', { type: 'crossing', rectcrossing: 'true', road: 'true' }, 1);
row('road ccrossing', 'sw', { type: 'ccrossing', road: 'true' }, 2);
row('road small', 'bk', { smallsymbol: 'true', road: 'true' }, 2);
if (!process.argv[2]) {
  console.error('Give the name of the file to write.');
  process.exit(1);
}
fs.writeFileSync(
  process.argv[2],
  `<?xml version="1.0" encoding="UTF-8"?>\n<plan title="All types">\n  <zlevel title="Level 0"/>\n${Object.entries(L)
    .map(([t, v]) => `  <${t}list>\n${v.join('\n')}\n  </${t}list>\n`)
    .join('')}</plan>\n`,
);
