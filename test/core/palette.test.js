// The pieces of the palette.
import test from 'node:test';
import assert from 'node:assert';
import { Plan } from '../../src/core/plan.js';
import { shape } from '../../src/core/shapes.js';
import { place } from '../../src/core/placing.js';
import { PALETTE } from '../../src/components/palette-pieces.js';
import { has, open, xml } from './helpers.js';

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
