// Placing, moving and turning elements.
import test from 'node:test';
import assert from 'node:assert';
import { cellMap } from '../../src/core/checks.js';
import { occupied, landing, place, obstacles, moved, withinPlan, move, rotate } from '../../src/core/placing.js';
import { has, open, xml, str, at } from './helpers.js';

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
