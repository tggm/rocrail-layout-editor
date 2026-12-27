// Tables and spreadsheets: pasting, numbering, CSV, and which columns differ.
import test from 'node:test';
import assert from 'node:assert';
import { csvText, numberChanges, parseCells, pasteByName, pasteChanges } from '../../src/core/table-tools.js';
import { differentColumns, tableColumns, tableRows } from '../../src/core/tables.js';
import { files, open, str, xml } from './helpers.js';

const BLOCKS =
    '<plan><bklist><bk id="b1" x="1" y="1" len="5" locid="v200"/><bk id="b2" x="1" y="3" len="5" odd="a&#10;b"/></bklist>' +
    '<fblist><fb id="f1" x="1" y="5" addr="3"/><fb id="f2" x="2" y="5"/><fb id="f3" x="3" y="5"/></fblist></plan>',
  of = (p, tag) => p.els.filter((e) => e.tag === tag).map((e) => e.i),
  from = (tag, name, tab) => {
    const all = tableColumns(tag, tab);
    return all.slice(all.findIndex((c) => c.name === name));
  };

test('paste: the cells of a spreadsheet', () => {
  assert.deepEqual(parseCells('a\tb\r\nc\td\r\n'), [
    ['a', 'b'],
    ['c', 'd'],
  ]);
  assert.deepEqual(parseCells('5'), [['5']]);
  assert.deepEqual(parseCells('"two\nlines"\t"say ""hi"""\n\t'), [
    ['two\nlines', 'say "hi"'],
    ['', ''],
  ]);
  assert.deepEqual(parseCells('"a" b\t5"'), [['"a" b', '5"']], 'a quote that does not enclose the cell');
  assert.deepEqual(parseCells('a\n\nb'), [['a'], [''], ['b']]);
});

test('paste: values as shown or as in the file, in one undo step', () => {
  const p = xml(BLOCKS),
    before = str(p),
    r = pasteChanges(p, of(p, 'bk'), from('bk', 'len'), parseCells('7\tOn\tfalse\n\ttrue\tOff\n9'));
  assert.equal(r.error, '');
  assert.equal(r.left, 1);
  assert.equal(p.apply(r.changes), 2);
  const [a, b] = of(p, 'bk'),
    get = (i, name) => p.get(i, name);
  assert.deepEqual([get(a, 'len'), get(a, 'terminalstation'), get(a, 'allowchgdir')], ['7', 'true', 'false']);
  assert.deepEqual(
    [get(b, 'len'), get(b, 'terminalstation'), get(b, 'allowchgdir')],
    ['5', 'true', 'false'],
    'empty: no change',
  );
  p.undo();
  assert.equal(str(p), before);
});

test('paste: one wrong value and nothing is pasted', () => {
  const p = xml(BLOCKS);
  for (const [name, text] of [
    ['len', '7\nx'],
    ['type', 'goods\nrocket'],
    ['id', 'b2\tname'],
  ]) {
    const r = pasteChanges(p, of(p, 'bk'), from('bk', name), parseCells(text));
    assert.ok(r.error.includes(name === 'id' ? 'b1' : 'b2'), r.error);
    assert.deepEqual(r.changes, []);
  }
  const sensors = pasteChanges(p, of(p, 'fb'), from('fb', 'blockid'), parseCells('b1\nf2'));
  assert.ok(sensors.error.includes('f2'), 'its own ID as Block ID');
  const same = pasteChanges(p, of(p, 'bk'), from('bk', 'id'), parseCells('b1\twest\nb2\teast'));
  assert.deepEqual(
    same.changes.map((c) => c.value),
    ['west', 'east'],
    'the IDs are those of the rows',
  );
});

test('paste with the names of the columns: each value finds its row and column', () => {
  const p = xml(BLOCKS),
    [b1, b2] = of(p, 'bk'),
    paste = (text) => pasteByName(p, 'bk', [b1, b2], b2, parseCells(text));
  assert.equal(paste('b1\t5'), null, 'no names');
  const r = paste('Mainline\tid\tLength\nOn\tb2\t5\n\tb1\t9');
  assert.deepEqual(
    r.changes.map((c) => [c.i, c.attr, c.value]),
    [
      [b2, 'mainline', 'true'],
      [b1, 'len', '9'],
    ],
  );
  for (const wrong of ['ID\tLength\nb7\t1', 'ID\tLength\nb1\t1\nb1\t2', 'ID\tLength\nb1\t1\nb2\tx']) {
    assert.ok(paste(wrong).error);
    assert.deepEqual(paste(wrong).changes, []);
  }
  assert.deepEqual(
    paste('Description\tLength\nnew\t7').changes.map((c) => c.i),
    [b2, b2],
    'without IDs from the clicked row on',
  );
});

test('a CSV file that is pasted back changes nothing, and no two columns have the same name', () => {
  const odd = BLOCKS.replace('len="5" locid', `desc="- siding" len=" 05" mainline="1" locid`)
    .replace('id="b2"', 'id="-b2" desc="&apos;=x&#13;&#10;+5 V"')
    .replace('id="f2"', 'id=" f2 "');
  for (const p of [xml(odd), ...files.map(open)])
    for (const tag of ['bk', 'fb']) {
      const els = of(p, tag),
        cells = parseCells(csvText(p, tag, els, '\t'));
      assert.equal(new Set(cells[0]).size, cells[0].length, 'names');
      if (!els.length || new Set(els.map((i) => p.id(i))).size < els.length) continue;
      const r = pasteByName(p, tag, els, els[0], cells);
      assert.deepEqual([r.error, r.changes], ['', []], tag);
    }
  const p = xml(BLOCKS),
    r = pasteChanges(p, of(p, 'bk'), from('bk', 'desc'), parseCells("'=1+1\n'plain"));
  assert.deepEqual(
    r.changes.map((c) => c.value),
    ['=1+1', "'plain"],
  );
});

test('numbering counts up in the order of the rows', () => {
  const p = xml(BLOCKS),
    [a, b, c] = of(p, 'fb'),
    r = numberChanges(p, [c, a, b], 'addr', ' 9 ');
  p.apply(r.changes);
  assert.deepEqual(
    [a, b, c].map((i) => p.get(i, 'addr')),
    ['10', '11', '9'],
  );
  assert.ok(numberChanges(p, [a, b], 'addr', 'x').error);
  assert.ok(numberChanges(p, [a, b], 'addr', '999999999').error, 'the second one is too large');
});

test('all fields: what no other tab has, only to read', () => {
  const p = xml(BLOCKS),
    columns = tableColumns('bk', 'all', p);
  assert.deepEqual(
    columns.map((c) => c.name),
    ['id', 'desc', 'locid', 'odd', 'x', 'y'],
  );
  assert.ok(columns.slice(2).every((c) => c.readOnly && c.label === c.name));
  assert.equal(tableRows(p, 'bk', 'all')[0].cells.locid.text, 'v200');
});

test('only differences', () => {
  const p = xml(BLOCKS),
    rows = tableRows(p, 'bk', 'all'),
    columns = tableColumns('bk', 'all', p);
  assert.deepEqual(differentColumns(rows, columns), ['id', 'locid', 'odd', 'y']);
  assert.equal(differentColumns(rows.slice(1), columns).length, columns.length, 'a single row shows everything');
});

test('CSV: every column of every tab, and no formulas', () => {
  const p = xml(BLOCKS.replace('len="5" locid', 'desc="=1+1; &quot;a&quot;" len="5" locid')),
    lines = csvText(p, 'bk', of(p, 'bk'), ';').split('\r\n');
  assert.ok(lines[0].startsWith('ID;Description;Length;'));
  assert.ok(lines[1].startsWith(`b1;"'=1+1; ""a""";5;Off;On;`), lines[1]);
  assert.equal(lines.length, 4);
  assert.ok(!lines[0].includes('locid'));
  for (const f of files) {
    const plan = open(f);
    for (const tag of ['bk', 'fb', 'st']) {
      const rows = tableRows(plan, tag).map((r) => r.i),
        cells = parseCells(csvText(plan, tag, rows, '\t'));
      assert.equal(cells.length, rows.length + 1, f);
      assert.ok(
        cells.every((r) => r.length === cells[0].length),
        f,
      );
    }
  }
});
