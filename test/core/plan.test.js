// Reading, saving, editing and undo of a plan, odd XML, unknown elements, adding and removing.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import { Plan, UnknownElements } from '../../src/core/plan.js';
import { addLevel, renameLevel } from '../../src/core/levels.js';
import { occupied, place } from '../../src/core/placing.js';
import { files, file, open, xml, str, at, tag } from './helpers.js';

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
}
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
test('a route shown on the plan can leave it without being deleted', () => {
  const p = xml('<plan><stlist><st id="r" x="2" y="2" show="true" bka="a"/></stlist></plan>');
  assert.equal(p.els.length, 1);
  p.remove([0]);
  assert.equal(str(p), '<plan><stlist><st id="r" x="2" y="2" show="false" bka="a"/></stlist></plan>');
  p.undo();
  assert.ok(!p.dirty);
});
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
test('undoing what was downloaded counts as unsaved, until redo', () => {
  const p = open('example-station.xml');
  p.apply([{ i: 0, attr: 'blockid', value: 'fbEast1' }]);
  const downloaded = str(p);
  p.markSaved();
  p.undo();
  assert.notEqual(str(p), downloaded);
  assert.ok(p.dirty);
  p.redo();
  assert.equal(str(p), downloaded);
  assert.ok(!p.dirty);
  // the same content, but not by redo
  p.undo();
  p.apply([{ i: 0, attr: 'blockid', value: 'fbEast1' }]);
  assert.equal(str(p), downloaded);
  assert.ok(!p.dirty);
});
test('changes to a new element or level after a download count as unsaved', () => {
  const p = xml('<plan><zlevel title="A"/></plan>'),
    [i] = (p.transact({ add: [{ tag: 'fb', attrs: { x: 1, y: 1 } }] }), p.lastAdded);
  addLevel(p, 'B');
  p.markSaved();
  assert.ok(!p.dirty);
  p.apply([{ i, attr: 'addr', value: '7' }]);
  assert.ok(p.dirty);
  p.undo();
  assert.ok(!p.dirty);
  renameLevel(p, 1, 'C');
  assert.ok(p.dirty);
  p.markSaved();
  p.undo();
  p.undo();
  p.undo();
  assert.ok(p.dirty);
});
