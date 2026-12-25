import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { Plan, UnknownElements } from '../src/core/plan.js';
import { commonFields, plannedChanges } from '../src/core/fields.js';
import { setSymbols, shape } from '../src/core/shapes.js';
import { mentions, renameChanges, idProblem } from '../src/core/rename.js';
import { lightUp } from '../src/core/light-up.js';
import { cellMap, brokenRoutes, check } from '../src/core/checks.js';
import { levelList, freeLevel, levelNameProblem, addLevel, renameLevel, removeLevel } from '../src/core/levels.js';
import { occupied, landing, place, obstacles, moved, withinPlan, move, rotate } from '../src/core/placing.js';
import { search } from '../src/core/find.js';
import { I18n } from '../src/lang/i18n.js';
import { PALETTE } from '../src/components/palette-pieces.js';

// Only the example is in the repository. Plans in docs/samples, next to the repository, are tested too when they are there.
const extra = path.join(import.meta.dirname, '../../docs/samples'),
  plans = fs.existsSync(extra) ? fs.readdirSync(extra).filter((f) => f.endsWith('.xml')) : [];
const files = ['example-station.xml', ...plans],
  file = (f) => (f === files[0] ? path.join(import.meta.dirname, '../src', f) : path.join(extra, f));
const has = (f) => files.includes(f);
const open = (f) => new Plan(new Uint8Array(fs.readFileSync(file(f))), f);
const xml = (s) => new Plan(new TextEncoder().encode(s));
const str = (p) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(p.serialize());
const at = (p, id) => p.els.findIndex((e, i) => p.id(i) === id);
const find = (p, re) => check(p).find((c) => re.test(c.title));

for (const f of files) {
  test(`${f}: saving without edits gives the same bytes`, () =>
    assert.deepEqual(Buffer.from(open(f).serialize()), fs.readFileSync(file(f))));
  test(`${f}: one edit changes one value, and undo restores the bytes`, () => {
    const p = open(f),
      i = p.els.findIndex((e) => e.tag === 'fb'),
      before = p.text;
    assert.equal(p.apply([{ i, attr: 'addr', value: '4321' }]), 1);
    const a = p.els[i].attrs.get('addr');
    assert.equal(str(p), before.slice(0, a.start) + '4321' + before.slice(a.end));
    assert.ok(p.dirty);
    p.undo();
    assert.ok(!p.dirty);
    assert.equal(str(p), before);
    p.redo();
    assert.notEqual(str(p), before);
  });
  test(`${f}: no overlaps`, () => assert.equal(find(open(f), /overlap/), undefined));
}
test('every track joins its neighbours in the example and the demo plan', () => {
  const step = { W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] },
    opp = { W: 'E', E: 'W', N: 'S', S: 'N' };
  for (const [f, loose] of [
    ['example-station.xml', 6],
    ['rocrail-2014-demo.xml', 0],
    ['gbert-railroad.xml', 0],
  ].filter(([f]) => has(f))) {
    const p = open(f),
      m = cellMap(p),
      bad = [];
    for (const [k, c] of m) {
      const [z, x, y] = k.split(':').map(Number);
      for (const d of c.sides) {
        const n = m.get(`${z}:${x + step[d][0]}:${y + step[d][1]}`);
        if (!n || !n.sides.includes(opp[d])) bad.push(`${p.id(c.i)} ${d}`);
      }
    }
    const inner = bad.filter((b) => !/^x\d/.test(b));
    assert.equal(inner.length, loose, f + ': ' + bad.join(', '));
  }
});
test('odd XML survives: comments, entities, single quotes, BOM, CRLF, > in values', () => {
  const s =
    '\ufeff<?xml version="1.0"?>\r\n<!-- <tk id="no"/> -->\r\n<plan>\r\n<tklist><tk id=\'a"b\' x="1" y="1" note="1 > 0 &amp; &#233;" /></tklist>\r\n<fblist><fb id="é&amp;1" x="2" y="1"/></fblist></plan>\r\n';
  const p = xml(s);
  assert.equal(p.els.length, 2);
  assert.equal(p.id(0), 'a"b');
  assert.equal(p.get(0, 'note'), '1 > 0 & é');
  assert.equal(str(p), s);
  p.apply([
    { i: 0, attr: 'blockid', value: 'é&1' },
    { i: 0, attr: 'id', value: 'it\'s "x"' },
  ]);
  assert.equal(str(p), s.replace('&#233;" />', '&#233;" blockid="é&amp;1" />').replace("'a\"b'", '\'it&apos;s "x"\''));
});
test('a Latin-1 file keeps its bytes', () => {
  const b = Buffer.from('<plan><fblist><fb id="Süd" addr="1"/></fblist></plan>', 'latin1'),
    p = new Plan(new Uint8Array(b));
  assert.equal(p.id(0), 'Süd');
  assert.deepEqual(Buffer.from(p.serialize()), b);
  p.apply([{ i: 0, attr: 'desc', value: 'ü€' }]);
  assert.equal(
    Buffer.from(p.serialize()).toString('latin1'),
    '<plan><fblist><fb id="Süd" addr="1" desc="ü&#8364;"/></fblist></plan>',
  );
});
test('files that are not plans are refused', () => {
  for (const s of ['', 'hello', '<rocrail/>', '<plan><tklist></plan>', '<plan><tklist>']) assert.throws(() => xml(s));
});
test('checks on the example', () => {
  const p = open('example-station.xml');
  assert.equal(find(p, /turnouts without/).els.length, 4);
  assert.equal(find(p, /dead-end/).els.length, 6);
  assert.equal(find(p, /sensor/), undefined);
  const s = p.els.filter((e) => e.tag === 'fb').map((e) => e.i);
  p.apply(s.map((i) => ({ i, attr: 'addr', value: '1' })));
  assert.equal(find(p, /sensors share/).els.length, 7);
  p.apply([{ i: 0, attr: 'blockid', value: 'bkSwitches' }]);
  assert.equal(find(p, /does not exist/).els.length, 1);
  p.apply([
    { i: 0, attr: 'x', value: p.get(1, 'x') },
    { i: 0, attr: 'y', value: p.get(1, 'y') },
  ]);
  assert.equal(find(p, /overlap/).els.length, 2);
});
test('mass edit: shared fields, counting, self reference, validation', () => {
  const p = open('example-station.xml'),
    ids = ['sw4', 'sw1', 'sw3', 'sw2'].map((x) => at(p, x)),
    s = at(p, 'fbSwitches');
  assert.deepEqual(commonFields(p, [0, ids[0], s]), ['blockid', 'ori', 'bg']);
  assert.ok(commonFields(p, ids).includes('addr1'));
  assert.deepEqual(commonFields(p, [0, at(p, 'bkStationWest1')]), ['ori', 'bg']);
  p.apply(plannedChanges(p, ids, { addr1: { value: '5', count: true } }).changes);
  assert.deepEqual(
    ['sw1', 'sw2', 'sw3', 'sw4'].map((x) => p.get(at(p, x), 'addr1')),
    ['5', '6', '7', '8'],
  );
  const r = plannedChanges(p, [0, s], { blockid: { value: 'fbSwitches' } });
  assert.equal(r.changes.length, 1);
  assert.deepEqual(r.skipped, [s]);
  assert.ok(plannedChanges(p, [0], { blockid: { value: 'nope' } }).errors.blockid);
  assert.ok(plannedChanges(p, ids, { addr1: { value: '-1' } }).errors.addr1);
});
test('a later edit after saving and undoing counts as unsaved', () => {
  const p = open('example-station.xml'),
    e = (v) => p.apply([{ i: 0, attr: 'blockid', value: v }]);
  e('fbEast1');
  p.markSaved();
  assert.ok(!p.dirty);
  p.undo();
  e('fbEast2');
  assert.ok(p.dirty);
});
test('crossings and slips: motors, properties and checks', () => {
  const sw = (id, x, more) => `<sw id="${id}" x="${x}" y="1" ${more}/>`,
    p = xml(
      `<plan><swlist>${[sw('plain', 1, 'type="crossing"'), sw('one', 4, 'type="crossing" addr1="7" subtype="subleft"'), sw('port', 7, 'type="crossing" port1="3"'), sw('rect', 10, 'type="crossing" rectcrossing="true" addr1="7"'), sw('centre', 12, 'type="ccrossing" addr1="7"'), sw('two', 15, 'type="dcrossing" addr1="8" addr2="9"'), sw('half', 18, 'type="dcrossing" subtype="subleft" addr1="10"'), sw('turnout', 21, 'type="left" addr1="7"')].join('')}</swlist></plan>`,
    );
  const i = (id) => at(p, id),
    fields = (...ids) => commonFields(p, ids.map(i)),
    ids = (c) => (c ? c.els.map((n) => p.id(n)) : []);
  assert.deepEqual(
    ['plain', 'one', 'port', 'rect', 'centre'].map((id) => !!p.shape(i(id)).motor),
    [false, true, true, false, false],
  );
  assert.ok(!p.shape(i('one')).slips, 'subtype is only for a dcrossing');
  for (const id of ['plain', 'one', 'port']) {
    assert.ok(fields(id).includes('addr1') && fields(id).includes('port1') && !fields(id).includes('addr2'), id);
    assert.equal(`${p.box(i(id)).w}x${p.box(i(id)).h}`, '2x1');
  }
  for (const id of ['rect', 'centre']) assert.ok(!fields(id).includes('addr1') && !fields(id).includes('port1'), id);
  for (const id of ['two', 'half'])
    assert.ok(
      ['addr1', 'port1', 'addr2', 'port2'].every((f) => fields(id).includes(f)),
      id,
    );
  assert.ok(!fields('turnout', 'plain').includes('addr1'), 'numbering turnouts leaves a plain crossing alone');
  assert.ok(fields('turnout', 'one').includes('addr1'));
  assert.deepEqual(ids(find(p, /turnouts? without an address/)), []);
  assert.deepEqual(ids(find(p, /turnouts share an address/)), ['one', 'turnout']);
  assert.deepEqual(ids(find(p, /without a second address/)), ['half']);
  p.apply([
    { i: i('half'), attr: 'port2', value: '1' },
    { i: i('one'), attr: 'addr1', value: '0' },
  ]);
  assert.equal(find(p, /second address/), undefined);
  assert.equal(find(p, /share an address/), undefined);
  assert.ok(!p.shape(i('one')).motor);
});
test('track of type accessory: one tile, a warning, and a straight on top repairs it', () => {
  const p = xml(
      '<plan><tklist><tk id="a" type="accessory" accnr="1" tknr="1" blockid="b" x="1" y="1"/><tk id="c" type="straight" x="2" y="1"/></tklist></plan>',
    ),
    bad = () => find(p, /of type accessory/);
  assert.deepEqual(p.box(0), { x: 1, y: 1, w: 1, h: 1 });
  assert.deepEqual(bad().els, [0]);
  assert.equal(str(p).includes('type="accessory"'), true);
  place(p, [{ tag: 'tk', attrs: { type: 'straight', x: 1, y: 1, z: 0 } }]);
  assert.equal(bad(), undefined);
  assert.equal(p.get(p.lastAdded[0], 'blockid'), 'b');
});
test('a plan with unknown elements is not opened, and every one is listed', () => {
  const bad = (s) => {
    try {
      xml(s);
    } catch (e) {
      assert.ok(e instanceof UnknownElements, e.message);
      return e.unknown.map((u) => `${u.tag}:${u.type}:${u.id}:${u.x}:${u.y}`);
    }
    return [];
  };
  assert.deepEqual(
    bad(
      '<plan><swlist><sw id="s" type="future" x="3" y="4"/></swlist><gizmolist><gizmo id="g" x="7" y="2"/></gizmolist><sglist><sg id="q" signal="laser" x="1" y="1"/></sglist></plan>',
    ).sort(),
    ['gizmo::g:7:2', 'sg:laser:q:1:1', 'sw:future:s:3:4'],
  );
  assert.deepEqual(bad('<plan><newlist><tk id="t" x="1" y="1"/></newlist></plan>'), ['tk::t:1:1']);
  // Things without a place on the plan are kept and ignored, and hidden routes are not on the plan.
  assert.deepEqual(
    bad(
      '<plan><wio/><newlist><thing id="a"/></newlist><lclist><lc id="l"/></lclist><stlist><st id="r" x="0" y="0" show="false"/></stlist></plan>',
    ),
    [],
  );
});
test('the plan with all elements: sizes and symbols', { skip: !has('all-elements.xml') }, () => {
  const p = open('all-elements.xml'),
    size = (id) => {
      const b = p.box(at(p, id));
      return `${b.w}x${b.h}`;
    };
  assert.deepEqual(
    ['sw29', 'sw32', 'sw33', 'sw34', 'sw35', 'sw36', 'sw37', 'tt1', 'tt2', 'dec1', 'seltab1', 'bk11'].map(size),
    ['1x1', '4x2', '4x1', '2x2', '3x2', '1x1', '4x2', '5x5', '4x8', '1x1', '12x1', '2x1'],
  );
  assert.equal(find(p, /own theme/), undefined);
  const i = at(p, 'sw36');
  p.apply([{ i, attr: 'accnr', value: '777' }]);
  assert.deepEqual(find(p, /own theme/).els, [i]);
});
test('sizes of the numbered symbols', () => {
  const p = xml(
    `<plan><swlist>${[1, 10, 41, 51, 53, 54, 55, 105].map((n) => `<sw id="${n}" type="accessory" accnr="${n}" x="1" y="1"/>`).join('')}</swlist></plan>`,
  );
  assert.equal(p.els.map(({ i }) => `${p.box(i).w}x${p.box(i).h}`).join(' '), '1x2 1x1 4x1 4x2 2x2 3x2 1x1 6x2');
});
test('a sensor with symbol 1 is a plain sensor, unless the user has that symbol', () => {
  const p = xml(
      '<plan><fblist><fb id="a" accnr="1" x="1" y="1"/><fb id="b" accnr="0" x="1" y="2"/><fb id="c" accnr="4" x="3" y="1"/></fblist></plan>',
    ),
    look = () => [0, 1, 2].map((i) => `${p.shape(i).type} ${p.box(i).w}x${p.box(i).h}`).join(', ');
  assert.equal(look(), 'straight 1x1, straight 1x1, accessory 1x1');
  setSymbols(new Map([['accessory-1', { w: 2, h: 1 }]]));
  try {
    assert.equal(look(), 'accessory 2x1, straight 1x1, accessory 1x1');
  } finally {
    setSymbols(new Map());
  }
});
test('symbols from files give their size, also when rotated', () => {
  const p = xml(
      '<plan><swlist><sw id="a" type="accessory" accnr="60" x="5" y="5" ori="north"/></swlist><colist><co id="b" svgtype="9" x="9" y="9"/></colist><sglist><sg id="s" usesymbolprefix="true" symbolprefix="nl" x="1" y="1"/></sglist></plan>',
    ),
    size = () => [0, 1, 2].map((i) => `${p.box(i).w}x${p.box(i).h}`).join(' ');
  assert.equal(size(), '1x1 1x1 1x1');
  assert.equal(find(p, /own theme/).els.length, 3);
  setSymbols(
    new Map([
      ['accessory-60', { w: 5, h: 2 }],
      ['button-9', { w: 2, h: 1 }],
      ['nlsignalaspect-0', { w: 2, h: 1 }],
    ]),
  );
  assert.equal(size(), '2x5 2x1 2x1');
  assert.equal(find(p, /own theme/), undefined);
  assert.equal(
    p
      .cells(2)
      .map((c) => c.sides.join(''))
      .join(),
    'W,E',
  );
  setSymbols(new Map());
  assert.equal(size(), '1x1 1x1 1x1');
});
test('tall symbols turn with their tracks', () => {
  const p = xml('<plan><swlist><sw id="a" type="accessory" accnr="40" x="5" y="5"/></swlist></plan>'),
    ends = () =>
      p
        .cells(0)
        .filter((c) => c.sides.length)
        .map((c) => `${c.x}:${c.y}${c.sides}`)
        .join(' ');
  const seen = [ends()];
  for (let n = 0; n < 4; n++) {
    assert.ok(rotate(p, [0], true));
    seen.push(ends());
  }
  assert.deepEqual(seen, ['5:5W 5:6W', '6:5N 5:5N', '8:6E 8:5E', '5:8S 6:8S', '5:5W 5:6W']);
});
test('every type turns four times and comes back', () => {
  for (const f of ['all-types.xml', 'all-elements.xml'].filter(has)) {
    const p = open(f),
      all = p.live().map((e) => e.i),
      look = (i) => JSON.stringify([p.box(i), p.ori(i)]);
    p.els.forEach((e) => {
      e.gone = true;
    });
    for (const i of all) {
      p.els[i].gone = false;
      const s = look(i),
        b = p.box(i);
      for (let n = 1; n <= 4; n++) {
        assert.ok(rotate(p, [i], true));
        const q = p.box(i);
        assert.deepEqual([q.w, q.h], n % 2 ? [b.h, b.w] : [b.w, b.h], p.id(i));
      }
      assert.equal(look(i), s, p.id(i));
      p.els[i].gone = true;
    }
  }
});
test('facing: one value for many elements, refused when there is no room', () => {
  const p = xml(
      '<plan><bklist><bk id="a" x="1" y="1"/><bk id="b" x="1" y="3"/></bklist><fblist><fb id="c" x="9" y="1"/><fb id="d" x="10" y="1"/></fblist></plan>',
    ),
    face = (els, v) => plannedChanges(p, els, { ori: { value: v } });
  assert.equal(p.apply(face([2, 3], 'north').changes), 2);
  assert.ok(face([0], 'north').errors.ori, 'runs into b');
  assert.ok(face([0, 1], 'south').errors.ori, 'run into each other');
  assert.deepEqual(face([0, 1], 'east').errors, {});
  assert.equal(face([2], 'north').changes.length, 0);
});
test('turned there and back leaves the file as it was', () => {
  const p = xml('<plan><tklist><tk id="t" x="3" y="3"/></tklist></plan>'),
    b = str(p);
  rotate(p, [0], true);
  assert.notEqual(str(p), b);
  rotate(p, [0], false);
  assert.equal(str(p), b);
  assert.ok(!p.dirty);
  p.undo();
  assert.equal(p.ori(0), 'south');
});
test('a route shown on the plan can leave it without being deleted', () => {
  const p = xml('<plan><stlist><st id="r" x="2" y="2" show="true" bka="a"/></stlist></plan>');
  assert.equal(p.els.length, 1);
  p.remove([0]);
  assert.equal(str(p), '<plan><stlist><st id="r" x="2" y="2" show="false" bka="a"/></stlist></plan>');
  p.undo();
  assert.ok(!p.dirty);
});

// ---------- building ----------
const tag = (p, t) => p.live().filter((e) => e.tag === t).length;
test('a new element is written on its own line and nothing else changes', () => {
  const p = open('example-station.xml'),
    before = p.text;
  place(p, [{ tag: 'tk', attrs: { type: 'curve', x: 40, y: 2, z: 0, ori: 'north' } }]);
  const out = str(p),
    line = out.split('\n').find((l) => l.includes('x="40"'));
  assert.match(line, /^    <tk id="tk\d+" type="curve" x="40" y="2" z="0" ori="north"\/>$/);
  assert.equal(out.replace('\n' + line, ''), before);
  const q = new Plan(p.serialize());
  assert.equal(q.els.length, p.els.length);
  p.undo();
  assert.equal(str(p), before);
  assert.ok(!p.dirty);
});
test('missing, empty and self-closing lists are filled in', () => {
  for (const s of [
    '<plan>\r\n  <tklist/>\r\n</plan>\r\n',
    '<plan>\n  <tklist>\n  </tklist>\n</plan>',
    '<plan></plan>',
    '<plan>\n  <bklist/>\n</plan>\n',
  ]) {
    const p = xml(s);
    place(p, [
      { tag: 'tk', attrs: { type: 'straight', x: 1, y: 1, z: 0 } },
      { tag: 'tk', attrs: { type: 'straight', x: 2, y: 1, z: 0 } },
      { tag: 'fb', attrs: { x: 3, y: 1, z: 0 } },
    ]);
    const out = str(p),
      q = xml(out);
    assert.equal(tag(q, 'tk'), 2, out);
    assert.equal(tag(q, 'fb'), 1, out);
    assert.equal(out.includes('\r\n'), s.includes('\r\n'));
    if (s.includes('\r\n')) assert.ok(!/[^\r]\n/.test(out));
    p.undo();
    assert.equal(str(p), s);
  }
});
test('removing takes the whole line, children included, and undo puts it back', () => {
  const s =
      '<plan>\n  <bklist>\n    <bk id="a" x="1" y="1">\n      <fbevent id="f1" action="in"/>\n    </bk>\n    <bk id="b" x="9" y="1"/>\n  </bklist>\n</plan>\n',
    p = xml(s);
  p.remove([0]);
  assert.equal(str(p), '<plan>\n  <bklist>\n    <bk id="b" x="9" y="1"/>\n  </bklist>\n</plan>\n');
  p.undo();
  assert.equal(str(p), s);
  p.remove([0, 1]);
  place(p, [{ tag: 'bk', attrs: { x: 1, y: 1, z: 0 } }]);
  assert.equal(tag(xml(str(p)), 'bk'), 1);
});
test('added then removed leaves the file as it was', () => {
  const p = open('example-station.xml'),
    b = p.text;
  place(p, [{ tag: 'fb', attrs: { x: 0, y: 9, z: 0 } }]);
  p.remove(p.lastAdded);
  assert.equal(str(p), b);
  assert.ok(!p.dirty);
});
test('routes that use something that does not exist are listed', () => {
  const plan = (routes) =>
    xml(
      `<plan><bklist><bk id="b1" x="1" y="1"/><bk id="b2" x="1" y="3" show="false"/></bklist><sblist><sb id="yard" x="1" y="5"/></sblist><swlist><sw id="w1" type="left" addr1="1" x="8" y="1"/></swlist><sglist><sg id="g1" x="9" y="1"/></sglist><colist><co id="o1" x="9" y="2"/></colist><stlist>${routes}</stlist></plan>`,
    );
  const st = (id, a, b, ...cmd) =>
      `<st id="${id}" bka="${a}" bkb="${b}">${cmd.map((c) => `<swcmd id="${c}" cmd="straight"/>`).join('')}</st>`,
    re = /does not exist/;
  assert.equal(
    find(plan(st('r1', 'b1', 'b2', 'w1', 'g1', 'o1') + st('r2', 'b1', 'yard') + st('r3', 'b1', '$far', '$w')), re),
    undefined,
    'hidden blocks, signals, outputs, other plans',
  );
  assert.deepEqual(brokenRoutes(plan(st('r1', 'b1', 'b9', 'w1', 'w9', 'w9'))), [{ id: 'r1', missing: ['b9', 'w9'] }]);
  assert.deepEqual(
    brokenRoutes(plan(st('r1', 'w1', 'b2', 'b1'))),
    [{ id: 'r1', missing: ['w1', 'b1'] }],
    'the wrong kind of element',
  );
  const p = plan(st('r1', 'b1', 'b2', 'w1') + st('r2', 'b2', 'b1')),
    before = str(p);
  p.remove([at(p, 'w1')]);
  assert.deepEqual(find(p, re).items, ['r1: w1']);
  assert.equal(find(p, re).title, '1 route uses something that does not exist');
  p.undo();
  assert.equal(find(p, re), undefined);
  assert.equal(str(p), before);
  const many = find(plan(Array.from({ length: 8 }, (_, n) => st(`r${n}`, 'b1', 'x')).join('')), re);
  assert.equal(many.items.length, 6);
  assert.equal(many.items[5], 'and 3 more');
  const shown = plan('<st id="r1" bka="b1" bkb="gone" show="true" x="12" y="1"/>');
  shown.apply([{ i: at(shown, 'r1'), attr: 'id', value: 'r2' }]);
  assert.deepEqual(brokenRoutes(shown), [{ id: 'r2', missing: ['gone'] }], 'a route on the plan, with its new ID');
  shown.remove([at(shown, 'r2')]);
  assert.equal(brokenRoutes(shown).length, 1, 'deleting a route only hides it, so it still counts');
});
test('a piece placed on track keeps its Route IDs', () => {
  const make = () =>
    xml(
      '<plan><tklist><tk id="a" type="straight" x="1" y="1" routeids="[b1-]-[b2+],north"/><tk id="b" type="straight" x="2" y="1" routeids="north,[b1-]-[b3+]"/><tk id="c" type="straight" x="3" y="1"/></tklist></plan>',
    );
  const put = (p, tag, attrs) => {
    place(p, [{ tag, attrs: { z: 0, y: 1, ...attrs } }]);
    return p.get(p.lastAdded[0], 'routeids');
  };
  assert.equal(put(make(), 'sw', { type: 'left', x: 1 }), '[b1-]-[b2+],north');
  assert.equal(put(make(), 'fb', { x: 1 }), '[b1-]-[b2+],north');
  assert.equal(
    put(make(), 'sw', { type: 'dcrossing', x: 1 }),
    '[b1-]-[b2+],north,[b1-]-[b3+]',
    'two tiles: joined, no repeats',
  );
  assert.equal(put(make(), 'sw', { type: 'left', x: 3 }), undefined, 'no empty attribute');
  assert.equal(put(make(), 'bk', { x: 1 }), undefined, 'a block has no Route IDs');
  const p = make(),
    before = str(p);
  put(p, 'sw', { type: 'left', x: 1 });
  assert.ok(str(p).includes('routeids="[b1-]-[b2+],north"'));
  p.undo();
  assert.equal(str(p), before);
});
test('placing on plain track replaces it and keeps its Block ID, anything else blocks', () => {
  const p = open('example-station.xml'),
    t = occupied(p, 0).get('10:3');
  p.apply([{ i: t, attr: 'blockid', value: 'fbEast1' }]);
  assert.equal(place(p, [{ tag: 'sw', attrs: { type: 'left', x: 10, y: 3, z: 0 } }]), 2);
  assert.ok(p.els[t].gone);
  assert.equal(p.get(p.lastAdded[0], 'blockid'), 'fbEast1');
  assert.equal(place(p, [{ tag: 'tk', attrs: { type: 'straight', x: 5, y: 3, z: 0 } }]), 0);
  assert.equal(place(p, [{ tag: 'bk', attrs: { x: -1, y: 9, z: 0 } }]), 0);
  p.undo();
  assert.ok(!p.els[t].gone);
});
test('moving and turning a group: four turns bring it back, blocked moves do nothing', () => {
  const p = open('example-station.xml'),
    all = p.live().map((e) => e.i),
    b = p.text,
    box = (i) => JSON.stringify(p.box(i)) + p.ori(i),
    start = all.map(box);
  const joins = () => {
      let n = 0;
      const m = cellMap(p),
        st = { W: [-1, 0, 'E'], E: [1, 0, 'W'], N: [0, -1, 'S'], S: [0, 1, 'N'] };
      for (const [k, c] of m) {
        const [z, x, y] = k.split(':').map(Number);
        for (const d of c.sides) if (m.get(`${z}:${x + st[d][0]}:${y + st[d][1]}`)?.sides.includes(st[d][2])) n++;
      }
      return n;
    },
    n = joins();
  for (let k = 0; k < 4; k++) {
    assert.ok(rotate(p, all, true));
    assert.equal(joins(), n, 'tracks still join after turn ' + (k + 1));
  }
  assert.deepEqual(all.map(box), start);
  assert.ok(rotate(p, all, false));
  assert.ok(rotate(p, all, true));
  assert.deepEqual(all.map(box), start);
  for (let k = 0; k < 6; k++) p.undo();
  assert.equal(str(p), b);
  const sw = at(p, 'sw1');
  assert.ok(!move(p, [sw], 1, 0));
  assert.ok(!move(p, [sw], 0, -9));
  assert.ok(move(p, [sw], 0, 5));
  assert.equal(p.get(sw, 'y'), '8');
});
test('mentions and renaming', () => {
  const s =
      '<plan><tklist><tk id="t" x="9" y="9" blockid="b1"/></tklist><bklist><bk id="b1" x="1" y="1"/><bk id="b2" x="1" y="3"/><bk id="3" x="1" y="5" len="3"/></bklist><stlist><st id="[b2+]-[b9-]" bka="b2" bkb="b9"/></stlist><lclist><lc id="x" addr="3" blockid="b2"/></lclist></plan>',
    p = xml(s);
  assert.equal(mentions(p, at(p, 'b1')), 0);
  assert.equal(mentions(p, at(p, 'b2')), 3);
  assert.equal(mentions(p, at(p, '3')), 0);
  p.apply(renameChanges(p, at(p, 'b1'), 'main'));
  assert.ok(str(p).includes('blockid="main"') && str(p).includes('<bk id="main"'));
  assert.ok(idProblem(p, at(p, 'main'), 'b2'));
  assert.ok(!idProblem(p, at(p, 'main'), 't'));
});
test('moves stop at column 0, row 0, hidden elements do not hold them back, and blockers are named', () => {
  const p = open('example-station.xml'),
    all = p.live().map((e) => e.i);
  assert.deepEqual(withinPlan(p, all, -9, -9), { dx: -1, dy: -1 });
  assert.ok(move(p, all, -1, -1));
  assert.deepEqual(withinPlan(p, all, -1, 3), { dx: 0, dy: 3 });
  assert.equal(landing(p, 'tk', { type: 'straight', x: -1, y: 0 }, new Map()).outside, true);
  const q = xml(
    '<plan><fblist><fb id="h" show="false"/><fb id="a" x="5" y="5"/><fb id="b" x="4" y="5"/></fblist></plan>',
  );
  assert.deepEqual(withinPlan(q, [0, 1], -3, 0), { dx: -3, dy: 0 });
  assert.ok(move(q, [0, 1], -3, 0));
  assert.equal(q.box(0).x, 0);
  assert.equal(q.box(1).x, 2);
  assert.deepEqual(obstacles(q, moved(q, [1], 2, 0)), { outside: false, blockers: [2] });
});
test('tile colours: three numbers, black means none, clearing and undo', () => {
  const p = open('example-station.xml'),
    b = p.text,
    els = [0, at(p, 'bkStationWest1')];
  p.apply(p.colourChanges(els, '#ff0080'));
  assert.equal(p.colour(0), '#ff0080');
  assert.ok(str(p).includes('bgred="255" bggreen="0" bgblue="128"'));
  assert.equal(p.apply(p.colourChanges([1], '')), 0);
  p.apply(p.colourChanges(els, ''));
  assert.equal(p.colour(0), '');
  p.undo();
  p.undo();
  assert.equal(str(p), b);
  p.apply(p.colourChanges([0], '#000000'));
  assert.equal(p.colour(0), '#010101');
  const t = occupied(p, 0).get('10:3');
  p.apply(p.colourChanges([t], '#ffe066'));
  place(p, [{ tag: 'sw', attrs: { type: 'left', x: 10, y: 3, z: 0 } }]);
  assert.equal(p.colour(p.lastAdded[0]), '#ffe066');
});
test('search: fields, exact addresses, order, every attribute', () => {
  const p = xml(
      '<plan><swlist><sw id="sw15" type="left" addr1="5" x="1" y="1"/><sw id="sw5" type="left" addr1="15" desc="Yard East" x="2" y="1"/><sw id="a" type="dcrossing" addr1="1" addr2="5" blockid="BK1" x="3" y="1"/></swlist><txlist><tx id="t" text="East" x="1" y="4"/></txlist></plan>',
    ),
    ids = (q, w) =>
      search(p, q, w)
        .map((f) => p.id(f.i))
        .join(' ');
  assert.equal(ids('sw5'), 'sw5');
  assert.equal(ids('SW'), 'sw15 sw5');
  assert.equal(ids('5'), 'sw15 sw5 a');
  assert.equal(ids('5', 'addr'), 'sw15 a');
  assert.equal(ids('0'), '');
  assert.equal(ids('bk1'), 'a');
  assert.equal(ids('east'), 'sw5 t');
  assert.equal(ids('east', 'id'), '');
  assert.equal(ids('dcross'), '');
  assert.deepEqual(search(p, 'dcross', 'all'), [{ i: 2, attr: 'type', value: 'dcrossing' }]);
  assert.equal(ids('  '), '');
  p.apply([{ i: 0, attr: 'desc', value: 'Tunnel' }]);
  assert.equal(ids('tunnel'), 'sw15');
  assert.equal(ids('tunnel', 'all'), 'sw15');
  p.transact({ remove: [0] });
  assert.equal(ids('tunnel'), '');
});
const palette = PALETTE.flatMap(([, items]) => items);
test('every piece in the palette can be placed, saved and opened again', () => {
  const p = xml('<plan></plan>');
  palette.forEach(([name, tag, attrs], n) =>
    assert.ok(place(p, [{ tag, attrs: { ...attrs, x: (n % 8) * 14, y: Math.floor(n / 8) * 10, z: 0 } }]), name),
  );
  const again = new Plan(p.serialize()),
    look = (q) =>
      q
        .live()
        .map(({ i }) => `${q.id(i)} ${JSON.stringify(q.shape(i))}`)
        .sort();
  assert.equal(again.live().length, palette.length);
  assert.deepEqual(look(again), look(p));
});
test('the palette has every kind of piece in the plan with all elements', { skip: !has('all-elements.xml') }, () => {
  const p = open('all-elements.xml'),
    key = (tag, get) => {
      const { custom, svg, known, ...s } = shape(tag, get);
      if (tag === 'tx') delete s.w;
      if (s.slips === 'default' || !s.slips) delete s.slips;
      return `${tag} ${JSON.stringify(s)} ${s.signal === 'main' ? get('aspects') === '2' : ''}`;
    };
  const offered = new Set(palette.map(([, tag, attrs]) => key(tag, (a) => attrs[a])));
  assert.deepEqual(
    p.els.filter((e) => !offered.has(key(e.tag, (a) => p.get(e.i, a)))).map((e) => p.id(e.i)),
    [],
  );
});
test('levels: a missing z is 0, and numbers may have gaps', () => {
  const p = xml(
    '<plan><zlevel title="A"/><zlevel title="B" z="3"/><tklist><tk id="t1" x="0" y="0"/><tk id="t2" x="0" y="0" z="5" show="false"/></tklist></plan>',
  );
  assert.deepEqual(levelList(p), [
    { z: 0, title: 'A', count: 1 },
    { z: 3, title: 'B', count: 0 },
    { z: 5, title: 'Level 5', count: 1 },
  ]);
  assert.deepEqual(levelList(xml('<plan></plan>')), [{ z: 0, title: 'Level 0', count: 0 }]);
});
test('levels: add, rename and delete change only their own entry, and undo restores the bytes', () => {
  for (const nl of ['\n', '\r\n']) {
    const src = [
        '<plan>',
        '  <zlevel title="A" active="true"/>',
        '  <zlevel title="B" z="1" tabidx="-1"></zlevel>',
        '  <tklist>',
        '    <tk id="t1" x="0" y="0" z="0"/>',
        '  </tklist>',
        '</plan>',
        '',
      ].join(nl),
      p = xml(src);
    assert.equal(addLevel(p, ' Yard & "shed" '), 2);
    assert.equal(
      str(p),
      src.replace('</zlevel>', `</zlevel>${nl}  <zlevel title="Yard &amp; &quot;shed&quot;" z="2"/>`),
    );
    assert.ok(p.dirty);
    p.undo();
    assert.ok(!p.dirty);
    assert.equal(str(p), src);
    renameLevel(p, 0, 'Main');
    assert.equal(str(p), src.replace('"A"', '"Main"'));
    p.undo();
    assert.equal(str(p), src);
    renameLevel(p, 0, 'A');
    assert.equal(p.past.length, 0);
    assert.equal(removeLevel(p, 0), false, 'not empty');
    assert.ok(removeLevel(p, 1));
    assert.equal(str(p), src.replace(`${nl}  <zlevel title="B" z="1" tabidx="-1"></zlevel>`, ''));
    p.undo();
    assert.equal(str(p), src);
    p.redo();
    assert.equal(levelList(p).length, 1);
    assert.equal(removeLevel(p, 0), false, 'the last one stays');
  }
});
test('levels: an element on a new level is saved with it, and the level is then not empty', () => {
  const p = xml('<plan></plan>'),
    z = addLevel(p, 'Upper');
  assert.equal(z, 1);
  place(p, [{ tag: 'tk', attrs: { type: 'straight', x: 2, y: 2, z } }]);
  assert.equal(removeLevel(p, z), false);
  const again = new Plan(p.serialize());
  assert.deepEqual(levelList(again), [
    { z: 0, title: 'Level 0', count: 0 },
    { z: 1, title: 'Upper', count: 1 },
  ]);
  assert.ok(removeLevel(again, 0));
  assert.deepEqual(levelList(new Plan(again.serialize())), [{ z: 1, title: 'Upper', count: 1 }]);
  // Delete all levels of the file and add one: nothing is left of the old ones.
  const q = xml('<plan>\n  <zlevel title="A"/>\n</plan>');
  addLevel(q, 'B');
  removeLevel(q, 0);
  assert.equal(str(q), '<plan>\n  <zlevel title="B" z="1"/>\n</plan>');
});
test('levels: names, and at most ten', () => {
  const p = xml('<plan><zlevel z="1"/><zlevel title="B" z="9"/></plan>');
  assert.equal(freeLevel(p), 0);
  assert.match(levelNameProblem(p, null, ' '), /needs a name/);
  assert.match(levelNameProblem(p, null, 'b'), /Another/);
  assert.equal(levelNameProblem(p, 9, 'B'), '');
  renameLevel(p, 1, 'One');
  assert.match(str(p), /<zlevel z="1" title="One"\/>/);
  for (let n = 0; n < 8; n++) assert.notEqual(addLevel(p, `N${n}`), undefined);
  assert.equal(addLevel(p, 'Too many'), undefined);
});
test('light up: direct Block IDs only, both ways, and nothing changes', () => {
  const p = xml(
    '<plan><bklist><bk id="b1" x="0" y="0"/><bk id="b2" x="0" y="1"/></bklist><fblist><fb id="f1" x="5" y="0" blockid="b1"/><fb id="f2" x="6" y="0" blockid="b1"/></fblist><tklist><tk id="t1" x="7" y="0" blockid="f1"/><tk id="t2" x="8" y="0" z="1" blockid="f1"/><tk id="t3" x="9" y="0"/><tk id="t4" x="10" y="0" blockid="gone"/></tklist></plan>',
  );
  const up = (...ids) => {
    const r = lightUp(
        p,
        ids.map((id) => at(p, id)),
      ),
      names = (l) =>
        l
          .map((i) => p.id(i))
          .sort()
          .join(' ');
    return [r.ids.join(' '), names(r.lit), names(r.owners)];
  };
  assert.deepEqual(up('b1'), ['b1', 'f1 f2', 'b1'], 'not the track of the sensor');
  assert.deepEqual(up('f1'), ['f1', 't1 t2', 'f1']);
  assert.deepEqual(up('b2'), ['b2', '', '']);
  assert.deepEqual(up('t1'), ['f1', 't1 t2', 'f1']);
  assert.deepEqual(up('f2'), ['b1', 'f1 f2', 'b1'], 'a sensor that nothing points to');
  assert.deepEqual(up('t3'), ['', '', '']);
  assert.deepEqual(up('t4'), ['gone', 't4', '']);
  const twin = xml(
      '<plan><bklist><bk id="a" x="0" y="0"/></bklist><fblist><fb id="a" x="5" y="0" show="false"/></fblist><tklist><tk id="t" x="6" y="0" blockid="a"/></tklist></plan>',
    ),
    r = lightUp(twin, [2]);
  assert.deepEqual([r.lit.length, r.owners.length], [1, 2], 'a block and a sensor with the same ID');
  assert.deepEqual(up('b1', 'f1'), ['b1 f1', 'f1 f2 t1 t2', 'b1 f1']);
  assert.equal(p.past.length, 0);
  assert.ok(!p.dirty);
});

// ---------- languages ----------
const LANG = Object.fromEntries(
  ['en', 'de'].map((l) => [
    l,
    JSON.parse(fs.readFileSync(path.join(import.meta.dirname, `../src/lang/${l}.json`), 'utf8')),
  ]),
);
test('languages: the same texts, forms and placeholders. A German text may be empty while it is not translated yet', () => {
  assert.deepEqual(Object.keys(LANG.de), Object.keys(LANG.en), 'same keys in the same order');
  const forms = (v) => (typeof v === 'string' ? { text: v } : v),
    slots = (s) => [...new Set(s.match(/\{\w+\}/g) || [])].sort().join(' '),
    bad = [];
  for (const [key, en] of Object.entries(LANG.en)) {
    const a = forms(en),
      b = forms(LANG.de[key]);
    assert.deepEqual(Object.keys(b), Object.keys(a), key);
    for (const f of Object.keys(a)) {
      if (!a[f].trim()) bad.push(`${key}: English is empty`);
      if (b[f] && slots(b[f]) !== slots(a[f]) && !(f === 'one' && slots(b[f]) === slots(a[f]).replace(/\{n\} ?/, '')))
        bad.push(`${key}: ${slots(a[f])} is not ${slots(b[f])}`);
    }
  }
  assert.deepEqual(bad, []);
});
test('languages: every text that the code asks for exists, and none is left over', () => {
  const read = (f) => fs.readFileSync(path.join(import.meta.dirname, '../src', f), 'utf8'),
    code = fs
      .readdirSync(path.join(import.meta.dirname, '../src'), { recursive: true })
      .filter((f) => f.endsWith('.js'))
      .map(read)
      .join('\n'),
    page = read('index.html');
  const fixed = new Set(
      [...code.matchAll(/'([a-zA-Z]+(?:\.[a-zA-Z0-9]+)*)'/g), ...page.matchAll(/data-t(?:-[a-z-]+)?="([^"]+)"/g)]
        .map((m) => m[1])
        .filter((k) => k in LANG.en),
    ),
    built = /^(kind|road|type|facing|group|piece|legend|colour|field|option)\./;
  assert.deepEqual(
    [...page.matchAll(/data-t(?:-[a-z-]+)?="([^"]+)"/g), ...code.matchAll(/\btr\(\s*'([^']+)'/g)]
      .map((m) => m[1])
      .filter((k) => !(k in LANG.en)),
    [],
  );
  assert.deepEqual(
    Object.keys(LANG.en).filter((k) => !fixed.has(k) && !built.test(k)),
    [],
  );
});
test('languages: one or many, values, and English where a translation is missing', () => {
  assert.equal(I18n.tr('find.count', { n: 3 }), '3 found');
  assert.equal(I18n.tr('delete.done', { n: 1 }), '1 element deleted');
  assert.equal(I18n.tr('delete.done', { n: 0 }), '0 elements deleted');
  I18n.lang = 'xx';
  assert.equal(I18n.tr('top.undo'), 'Undo');
  I18n.lang = 'en';
  assert.ok(I18n.complete('en'));
  assert.ok(!I18n.complete('xx'));
});
