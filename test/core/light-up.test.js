// Which elements light up for a Block ID.
import test from 'node:test';
import assert from 'node:assert';
import { lightUp } from '../../src/core/light-up.js';
import { xml, at } from './helpers.js';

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
