// The checks of a plan: overlaps, loose tracks, addresses and routes.
import test from 'node:test';
import assert from 'node:assert';
import { cellMap, brokenRoutes, check, routeList } from '../../src/core/checks.js';
import { place } from '../../src/core/placing.js';
import { files, has, open, xml, str, at, find } from './helpers.js';

for (const f of files) {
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
test('the demo plan is complete', () => {
  const p = open('demo-plan.xml'),
    ids = routeList(p).map((r) => r.id);
  assert.deepEqual(
    check(p).map((c) => c.title),
    [],
  );
  assert.equal(new Set(ids).size, ids.length, 'every route has its own ID');
  assert.ok(p.els.filter((e) => e.tag === 'sg').every((e) => Number(p.get(e.i, 'addr')) > 100));
  assert.ok(ids.length > 50);
  // Only the roads end without a neighbour, and the track at the turntable.
  const loose = [...cellMap(p)].filter(([k, c]) => {
    const [z, x, y] = k.split(':').map(Number);
    return (
      p.get(c.i, 'road') !== 'true' &&
      c.sides.some((d) => {
        const [dx, dy] = { W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] }[d];
        return !cellMap(p).has(`${z}:${x + dx}:${y + dy}`);
      })
    );
  });
  assert.deepEqual(
    loose.map(([k]) => k),
    ['0:7:16'],
  );
  // A tile between two tiles of the same block belongs to that block too, also a decoupler or a level crossing.
  // The sensor that names a section has no Block ID itself.
  const map = cellMap(p),
    block = (i) => (p.els[i].tag === 'bk' ? p.id(i) : p.get(i, 'blockid')),
    odd = [...map].filter(([k, c]) => {
      if (c.sides.length !== 2 || p.get(c.i, 'road') === 'true') return false;
      const [z, x, y] = k.split(':').map(Number),
        step = { W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] },
        [a, b] = c.sides.map((d) => map.get(`${z}:${x + step[d][0]}:${y + step[d][1]}`)).map((n) => n && block(n.i));
      return a && a === b && block(c.i) !== a && p.id(c.i) !== a;
    });
  assert.deepEqual(
    odd.map(([, c]) => p.id(c.i)),
    [],
  );
  // Names count from 1 for each kind, without gaps.
  for (const [t, name] of Object.entries({ bk: 'block', tk: 'track', fb: 'sensor', sw: 'switch', sg: 'signal' })) {
    const names = p.els.filter((e) => e.tag === t).map((e) => p.id(e.i));
    assert.deepEqual(
      names,
      names.map((_, i) => `${name}${i + 1}`),
    );
  }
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
