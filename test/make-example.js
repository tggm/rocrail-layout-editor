// Writes test/example-station.xml, a small plan for the tests: two stations joined by a double junction.
import fs from 'node:fs';
import path from 'node:path';

const out = { tk: [], sw: [], fb: [], bk: [], tx: [] };
let n = 0;
const at = (x, y, ori) => `x="${x}" y="${y}" z="0"${ori ? ` ori="${ori}"` : ''}`;
const tk = (x, y, type = 'straight', ori) =>
  out.tk.push(`<tk id="tk${++n}" type="${type}" ${at(x, y, ori)} blockid=""/>`);
const run = (y, a, b) => {
  for (let x = a; x <= b; x++) tk(x, y);
};
const fb = (id, x, y, addr) =>
  out.fb.push(
    `<fb id="${id}" ${at(x, y)} desc="" iid="" bus="0" addr="${addr}" blockid="" curve="false" activelow="false" show="true"/>`,
  );
const bk = (id, x, y) =>
  out.bk.push(
    `<bk id="${id}" ${at(x, y)} desc="" len="0" terminalstation="false" allowchgdir="true" electrified="false" smallsymbol="false" show="true"/>`,
  );
const sw = (id, x, y, type, ori, extra = '') =>
  out.sw.push(
    `<sw id="${id}" type="${type}" ${at(x, y, ori)} desc="" dir="false" swtype="default" rectcrossing="false" iid="" bus="0" addr1="0" port1="0" inv="false" blockid="" show="true"${extra}/>`,
  );
[
  [1, 16],
  [2, 17],
  [3, 17],
  [4, 16],
].forEach(([y, from], i) => {
  run(y, from, 19);
  bk(`bkStationWest${i + 1}`, 20, y);
  run(y, 24, 25);
  fb(`fbWest${i + 1}`, 26, y, i + 3);
});
[3, 4].forEach((y, i) => {
  fb(`fbEast${i + 1}`, 1, y, i + 1);
  run(y, 2, 3);
  bk(`bkStationEast${i + 1}`, 4, y);
  run(y, 8, 11);
});
tk(13, 3);
tk(14, 4);
// curve: west W-S, north S-E, east E-N, south N-W
tk(14, 2, 'curve', 'north');
tk(15, 2, 'curve', 'south');
tk(15, 1, 'curve', 'north');
tk(16, 2, 'curve', 'north');
// left: west W-E-S(east side). right: west W-E-S(west side), east E-W-N(east side). left turned east: W-E-N(west side)
sw('sw1', 12, 3, 'left');
sw('sw2', 14, 3, 'left', 'east');
sw('sw3', 12, 4, 'left', 'east');
sw('sw4', 15, 4, 'left', 'east');
sw('x1', 15, 3, 'crossing');
fb('fbSwitches', 13, 4, 7);
out.tx.push(
  `<tx id="tx1" text="East Station" ${at(4, 6)} cx="4" cy="1"/>`,
  `<tx id="tx2" text="West Station" ${at(20, 6)} cx="4" cy="1"/>`,
);
const list = (t) => `  <${t}list>\n${out[t].map((l) => '    ' + l).join('\n')}\n  </${t}list>\n`;
fs.writeFileSync(
  path.join(import.meta.dirname, 'example-station.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<plan title="Example station">\n  <zlevel title="Level 0"/>\n${['tk', 'sw', 'fb', 'bk', 'tx'].map(list).join('')}</plan>\n`,
);
