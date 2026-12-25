// Searching a plan.
import test from 'node:test';
import assert from 'node:assert';
import { search } from '../../src/core/find.js';
import { xml } from './helpers.js';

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
