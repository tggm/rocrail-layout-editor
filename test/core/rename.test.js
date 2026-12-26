// Renaming an element, and where its ID is used.
import test from 'node:test';
import assert from 'node:assert';
import { mentions, renameChanges, idProblem } from '../../src/core/rename.js';
import { xml, str, at } from './helpers.js';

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

test('mentions: the signals of blocks count as they are now, not as they were in the file', () => {
  const p = xml(
      '<plan><bklist><bk id="b1" x="1" y="1"/><bk id="b2" x="1" y="3" signal="s2"/></bklist>' +
        '<sglist><sg id="s1" x="5" y="1"/><sg id="s2" x="5" y="3"/><sg id="3" x="5" y="5"/></sglist></plan>',
    ),
    b1 = at(p, 'b1'),
    b2 = at(p, 'b2'),
    used = (id) => mentions(p, at(p, id));
  assert.deepEqual(['s1', 's2'].map(used), [0, 1]);
  for (const attr of ['signal', 'wsignal', 'signalR', 'wsignalR']) {
    p.apply([{ i: b1, attr, value: 's1' }]);
    assert.equal(used('s1'), 1, attr);
    p.undo();
    assert.equal(used('s1'), 0, `${attr}, undo`);
    p.redo();
    assert.equal(used('s1'), 1, `${attr}, redo`);
    p.apply([{ i: b1, attr, value: '3' }]);
    assert.deepEqual(['s1', '3'].map(used), [0, 1], `${attr}, an ID that is a number`);
    p.apply([{ i: b1, attr, value: '' }]);
    assert.equal(used('3'), 0, attr);
  }
  // one that is not used any more can be renamed
  p.apply([{ i: b2, attr: 'signal', value: 's1' }]);
  assert.deepEqual(['s1', 's2'].map(used), [1, 0]);
  p.undo();
  assert.deepEqual(['s1', 's2'].map(used), [0, 1]);
  // a block that is deleted, and a new one
  p.remove([b2]);
  assert.equal(used('s2'), 0);
  p.undo();
  assert.equal(used('s2'), 1);
  p.transact({ add: [{ tag: 'bk', attrs: { x: 1, y: 9 } }] });
  p.apply([{ i: p.lastAdded?.[0] ?? p.els.length - 1, attr: 'signal', value: 's1' }]);
  assert.equal(used('s1'), 1, 'a new block');
  p.remove([p.els.length - 1]);
  assert.equal(used('s1'), 0);
});

test('mentions: a platform with the name of a signal does not lock it after it was changed', () => {
  const p = xml(
    '<plan><bklist><bk id="b1" x="1" y="1" platform="A"/></bklist><sglist><sg id="A" x="5" y="1"/></sglist></plan>',
  );
  assert.equal(mentions(p, at(p, 'A')), 1);
  p.apply([{ i: 0, attr: 'platform', value: 'B' }]);
  assert.equal(mentions(p, at(p, 'A')), 0);
});
