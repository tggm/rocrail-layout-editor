// The properties that elements share, and changing them together.
import test from 'node:test';
import assert from 'node:assert';
import { commonFields, plannedChanges } from '../../src/core/fields.js';
import { open, xml, at } from './helpers.js';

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
