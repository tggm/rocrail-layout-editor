// The levels of a plan: list, add, rename and delete.
import test from 'node:test';
import assert from 'node:assert';
import { Plan } from '../../src/core/plan.js';
import { levelList, freeLevel, levelNameProblem, addLevel, renameLevel, removeLevel } from '../../src/core/levels.js';
import { place } from '../../src/core/placing.js';
import { xml, str } from './helpers.js';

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
