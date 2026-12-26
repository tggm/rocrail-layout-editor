// The table of routes: what it shows, and that it agrees with Checks.
import test from 'node:test';
import assert from 'node:assert';
import { brokenRoutes } from '../../src/core/checks.js';
import { filterRows, sortRows, tableColumns, tableList, tableRows } from '../../src/core/tables.js';
import { files, open, xml } from './helpers.js';

const PLAN =
    '<plan><bklist><bk id="b1" x="1" y="1"/><bk id="b2" x="9" y="1"/></bklist><swlist><sw id="w1" x="6" y="1"/></swlist><stlist>' +
    '<st id="[b1+]-[b2-]" autogen="true" bka="b1" bkaside="true" bkb="b2" bkbside="false">' +
    '<swcmd id="w1" cmd="turnout"/><swcmd id="gone" cmd="straight"/><swcmd id="t1" cmd="track" track="3"/></st>' +
    '<st id="own" desc="to the yard" bka="b2" bkb="$other" show="true" x="3" y="3"/><st id="r3"/></stlist></plan>',
  text = (row, name) => row.cells[name].text;

test('routes: blocks, commands, who made them and what is missing', () => {
  const p = xml(PLAN),
    [a, b, c] = tableRows(p, 'st');
  assert.equal(tableList(p).find((t) => t.tag === 'st').count, 3, 'also those that are not on the plan');
  assert.deepEqual(
    [a, b, c].map((r) => ['id', 'desc', 'from', 'to', 'commands', 'made', 'missing'].map((name) => text(r, name))),
    [
      ['[b1+]-[b2-]', '', 'b1 +', 'b2 −', 'w1 turnout, gone straight, t1 track 3', 'Rocrail', 'gone, t1'],
      ['own', 'to the yard', 'b2', '$other', '', 'By hand', ''],
      ['r3', '', '', '', '', 'By hand', ''],
    ],
  );
  const place = (id) => p.els.find((e) => p.id(e.i) === id).i;
  assert.deepEqual(
    a.cells.commands.items.map((s) => [s.i, s.missing]),
    [
      [place('w1'), false],
      [undefined, true],
      [undefined, true],
    ],
  );
  assert.equal(b.cells.to.items[0].missing, false, 'it belongs to another plan');
  assert.equal(b.cells.id.items[0].i, place('own'), 'this one is on the plan');
  assert.equal(a.cells.id.items[0].i, undefined);
  assert.ok(a.cells.missing.problem && !b.cells.missing.problem);
});

test('routes: they follow what is deleted and undone', () => {
  const p = xml(PLAN),
    w1 = p.els.find((e) => p.id(e.i) === 'w1').i,
    missing = () => text(tableRows(p, 'st')[0], 'missing');
  p.remove([w1]);
  assert.equal(missing(), 'w1, gone, t1');
  p.undo();
  assert.equal(missing(), 'gone, t1');
  assert.equal(Buffer.from(p.serialize()).toString(), PLAN);
});

test('routes: sorting and filtering', () => {
  const rows = tableRows(xml(PLAN), 'st'),
    columns = tableColumns('st'),
    ids = (list) => list.map((r) => text(r, 'id'));
  assert.deepEqual(ids(filterRows(rows, columns, 'W1 turn')), ['[b1+]-[b2-]']);
  assert.deepEqual(
    ids(
      sortRows(
        rows,
        columns.find((c) => c.name === 'missing'),
      ),
    ),
    ['[b1+]-[b2-]', 'own', 'r3'],
  );
  assert.ok(columns.every((c) => c.readOnly && !c.bold && !c.label.startsWith('tables.')));
});

test('routes: in every plan, the table marks the routes of Checks', () => {
  for (const f of files) {
    const p = open(f),
      rows = tableRows(p, 'st');
    assert.equal(rows.length, p.routes.length, f);
    assert.deepEqual(
      rows.filter((r) => r.cells.missing.problem).map((r) => text(r, 'id')),
      brokenRoutes(p).map((r) => r.id),
      f,
    );
  }
});
