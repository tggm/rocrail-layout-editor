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
