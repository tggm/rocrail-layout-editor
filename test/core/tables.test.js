// The tables of blocks and sensors: values, defaults, sorting, filtering and new values.
import test from 'node:test';
import assert from 'node:assert';
import { FIELDS, commonFields } from '../../src/core/fields.js';
import { repeatedAddresses } from '../../src/core/checks.js';
import {
  tableList,
  tableColumns,
  tableRows,
  tableChanges,
  sortRows,
  filterRows,
  blockSensors,
  signalChoices,
  shownValue,
  differsFromDefault,
} from '../../src/core/tables.js';
import { files, open, xml, str, at, find, tag } from './helpers.js';

const bk = (attrs, inside = '') => `<bk id="b1" x="1" y="1"${attrs}>${inside}</bk>`,
  plan = (blocks, sensors = '', signals = '') =>
    xml(`<plan><bklist>${blocks}</bklist><fblist>${sensors}</fblist><sglist>${signals}</sglist><swlist/></plan>`),
  fbs = (...attrs) => attrs.map((a, n) => `<fb x="${n}" y="5" ${a}/>`).join(''),
  column = (t, tab, name) => tableColumns(t, tab).find((c) => c.name === name),
  cell = (p, i, tab, name) => tableRows(p, p.els[i].tag, tab).find((r) => r.i === i).cells[name],
  change = (p, els, attr, value) => {
    const r = tableChanges(p, els, attr, value);
    assert.equal(r.error, '');
    return p.apply(r.changes);
  };

test('tables: the columns of every tab have a name, and none of the new ones is in Properties', () => {
  const p = plan(bk(''), fbs('id="f"'));
  assert.deepEqual(
    tableList(p).map((t) => [t.tag, t.count, t.tabs.map((x) => x.name)]),
    [
      ['bk', 1, ['main', 'sensors', 'wait', 'speed', 'signals', 'options', 'all']],
      ['fb', 1, ['main']],
      ['st', 0, ['main']],
    ],
  );
  for (const t of tableList(p))
    for (const { name: tab } of t.tabs)
      for (const c of tableColumns(t.tag, tab)) {
        assert.ok(c.label && !/^(field|tables)\./.test(c.label), `${c.name}: ${c.label}`);
        for (const [v, text] of Object.entries(c.options || {})) assert.ok(!text.startsWith('option.'), v);
      }
  assert.deepEqual(commonFields(p, [0]), [
    'desc',
    'len',
    'terminalstation',
    'allowchgdir',
    'electrified',
    'show',
    'ori',
    'bg',
  ]);
  assert.deepEqual(Object.keys(column('bk', 'main', 'type').options).slice(0, 3), ['none', 'local', 'ice']);
  assert.deepEqual(Object.keys(FIELDS.type.options), ['light', 'semaphore'], 'the type of a signal is another field');
  assert.equal(column('bk', 'speed', 'speedpercent').max, 100);
});

test('tables: a missing attribute shows its default, and an unknown default shows nothing', () => {
  const p = plan(bk('') + '<bk id="b2" x="1" y="3" wait="false" waittime="010" stopspeedpercent="80" speed="max"/>');
  const shown = (i, ...attrs) => attrs.map((a) => shownValue(p, i, a));
  assert.deepEqual(shown(0, 'len', 'terminalstation', 'allowchgdir', 'electrified'), ['0', 'false', 'true', 'false']);
  assert.deepEqual(shown(0, 'type', 'commuter', 'platform', 'signal'), ['none', 'yes', '', '']);
  assert.deepEqual(shown(0, 'wait', 'waitmode', 'waittime', 'minwaittime', 'maxwaittime', 'departdelay'), [
    'true',
    'none',
    '10',
    '1',
    '30',
    '0',
  ]);
  assert.deepEqual(shown(0, 'speed', 'exitspeed', 'stopspeed'), ['cruise', 'cruise', 'mid']);
  assert.deepEqual(shown(0, 'speedpercent', 'exitspeedpercent', 'stopspeedpercent', 'maxkmh'), ['80', '80', '', '0']);
  const differs = (i) =>
    ['wait', 'waittime', 'stopspeedpercent', 'speed', 'len'].filter((a) => differsFromDefault(p, i, a));
  assert.deepEqual(differs(0), []);
  assert.deepEqual(differs(1), ['wait', 'speed']);
  const c = cell(p, 0, 'wait', 'waittime');
  assert.deepEqual(c, { value: '10', text: '10', isSet: false, differs: false, unused: '', problem: '', mark: '' });
  assert.equal(cell(p, 1, 'speed', 'speed').text, 'Max.');
});

test('tables: only settings with a known default are marked when they differ', () => {
  const bold = tableList(plan(''))
    .flatMap((t) => t.tabs.flatMap(({ name }) => tableColumns(t.tag, name)))
    .filter((c) => c.bold)
    .map((c) => c.name);
  assert.deepEqual(bold, [
    ...['len', 'terminalstation', 'allowchgdir', 'electrified', 'type', 'commuter'],
    ...['wait', 'waitmode', 'waittime', 'minwaittime', 'maxwaittime', 'departdelay'],
    ...['speed', 'speedpercent', 'exitspeed', 'exitspeedpercent', 'stopspeed', 'maxkmh'],
    ...['mainline', 'gomanual', 'allowbbt', 'freeblockonenter', 'acceptident', 'acceptghost', 'activelow'],
  ]);
  const p = plan(bk(' desc="x" platform="1" signal="s" len="5"'), fbs('id="f" addr="3" bus="1" iid="i" blockid="b1"'));
  assert.deepEqual(
    ['desc', 'platform', 'len'].map((name) => cell(p, 0, 'main', name).differs),
    [false, false, true],
  );
  assert.ok(Object.values(tableRows(p, 'fb')[0].cells).every((c) => !c.differs));
});

test('tables: values that another setting turns off say why', () => {
  const unused = (attrs, tab) =>
    Object.entries(tableRows(plan(bk(attrs)), 'bk', tab)[0].cells)
      .filter(([, c]) => c.unused)
      .map(([name]) => name);
  assert.deepEqual(unused('', 'speed'), ['speedpercent', 'exitspeedpercent', 'stopspeedpercent']);
  assert.deepEqual(
    unused(' speed="percent" exitspeed="percent" stopspeed="percent" stopspeedpercent="5"', 'speed'),
    [],
  );
  assert.deepEqual(unused(' stopspeed="percent" stopspeedpercent="5"', 'speed'), ['speedpercent', 'exitspeedpercent']);
  assert.deepEqual(unused(' stopspeed="percent"', 'speed'), ['exitspeedpercent'], 'it uses that of the arrival speed');
  assert.deepEqual(unused(' speed="warp"', 'speed'), ['exitspeedpercent', 'stopspeedpercent'], 'unknown: do not say');
  const times = ['minwaittime', 'maxwaittime'];
  assert.deepEqual(unused('', 'wait'), times, 'without a mode, the fixed time counts');
  assert.deepEqual(unused(' waitmode="fixed"', 'wait'), times);
  assert.deepEqual(unused(' waitmode="random"', 'wait'), ['waittime']);
  assert.deepEqual(unused(' waitmode="loc"', 'wait'), ['waittime', ...times]);
  assert.deepEqual(unused(' waitmode="later"', 'wait'), []);
  assert.deepEqual(unused(' wait="false" waitmode="random"', 'wait'), ['waitmode', 'waittime', ...times]);
  assert.deepEqual(unused('', 'main'), []);
  const why = (attrs, tab, name) => cell(plan(bk(attrs)), 0, tab, name).unused;
  assert.match(why('', 'speed', 'exitspeedpercent'), /Departure speed is not Percent/);
  assert.match(why(' waitmode="loc"', 'wait', 'waittime'), /wait mode is Locomotive/);
  assert.match(why(' wait="false"', 'wait', 'waittime'), /Wait is off/);
});

test('tables: only a new value is written, and every other byte stays', () => {
  const p = plan(bk(' waittime="5"  len="007"', '<fbevent id="x" action="in" from="all"/>\n <!-- kept -->')),
    before = str(p);
  for (const [attr, v] of [
    ['wait', 'true'],
    ['waitmode', 'none'],
    ['speedpercent', '80'],
    ['len', '7'],
    ['len', ' 007 '],
    ['signal', ''],
    ['platform', ''],
    ['desc', ''],
  ])
    assert.equal(change(p, [0], attr, v), 0, attr);
  assert.equal(p.past.length, 0);
  assert.equal(str(p), before);
  change(p, [0], 'waittime', '6');
  assert.equal(str(p), before.replace('waittime="5"', 'waittime="6"'));
  p.undo();
  change(p, [0], 'waitmode', 'fixed');
  assert.equal(str(p), before.replace('len="007"', 'len="007" waitmode="fixed"'));
  // Back to the default by hand, not with Undo.
  change(p, [0], 'waitmode', 'none');
  assert.equal(str(p), before);
  assert.ok(!p.dirty);
  p.undo();
  assert.equal(p.get(0, 'waitmode'), 'fixed');
  p.redo();
  assert.equal(str(p), before);
});

test('tables: several rows are one undo step, and rows that have the value stay as they are', () => {
  const p = open('example-station.xml'),
    before = str(p),
    els = tableRows(p, 'bk').map((r) => r.i);
  assert.equal(change(p, els.slice(0, 1), 'commuter', 'no'), 1);
  assert.equal(change(p, els, 'commuter', 'no'), els.length - 1);
  assert.equal(p.past.length, 2);
  assert.ok(els.every((i) => p.get(i, 'commuter') === 'no'));
  p.undo();
  p.undo();
  assert.equal(str(p), before);
});

test('tables: a wrong value gives an error and no changes', () => {
  const p = plan(bk(' blockid="nope"'), fbs('id="f1" blockid="gone"', 'id="f2"'), '<sg id="s1" x="1" y="9"/>'),
    error = (i, attr, v) => {
      const r = tableChanges(p, [i], attr, v);
      assert.deepEqual(r.changes, []);
      return r.error;
    };
  for (const v of ['abc', '', '-1', '1.5', '1234567890']) assert.match(error(0, 'waittime', v), /0 or more/, v);
  for (const v of ['101', 'x', '-1']) assert.match(error(0, 'speedpercent', v), /from 0 to 100/, v);
  assert.equal(change(p, [0], 'speedpercent', '100'), 1);
  assert.match(error(0, 'speed', 'warp'), /from the list/);
  assert.match(error(0, 'speed', 'toString'), /from the list/);
  assert.match(error(0, 'wait', 'maybe'), /from the list/);
  assert.match(error(0, 'signal', 's2'), /No signal/);
  assert.match(error(2, 'blockid', 'nope'), /No block, sensor or output/);
  assert.equal(change(p, [0], 'signal', 's1'), 1);
  assert.equal(change(p, [2], 'blockid', 'b1'), 1);
  assert.equal(error(1, 'blockid', 'gone'), '', 'the unknown value that is already there');
});

test('tables: a sensor does not get its own ID as Block ID', () => {
  const p = plan(bk(''), fbs('id="f1"', 'id="f2"', 'id="f3" blockid="f3"'));
  assert.match(tableChanges(p, [1], 'blockid', 'f1').error, /own ID/);
  const r = tableChanges(p, [1, 2], 'blockid', 'f1');
  assert.equal(r.error, '');
  assert.deepEqual(r.skipped, [1]);
  assert.deepEqual(r.changes, [{ i: 2, attr: 'blockid', value: 'f1' }]);
  assert.equal(tableChanges(p, [3], 'blockid', 'f3').error, '', 'it was so in the file');
});

test('tables: unknown values are shown as they are and kept', () => {
  const p = plan(bk(' type="maglev" speed="warp" wait="perhaps" len="long" signal="gone"')),
    before = str(p);
  for (const [tab, name] of [
    ['main', 'type'],
    ['speed', 'speed'],
    ['wait', 'wait'],
    ['main', 'len'],
    ['signals', 'signal'],
  ]) {
    const c = cell(p, 0, tab, name);
    assert.equal(c.value, p.get(0, name));
    assert.equal(c.text, c.value);
    assert.ok(c.problem && c.mark, name);
    assert.equal(c.differs, name !== 'signal', name);
    assert.equal(change(p, [0], name, c.value), 0);
  }
  change(p, [0], 'commuter', 'only');
  assert.equal(str(p), before.replace('signal="gone"', 'signal="gone" commuter="only"'));
  change(p, [0], 'type', 'goods');
  assert.equal(p.get(0, 'type'), 'goods');
});

test('tables: sorting', () => {
  const p = plan(
      '',
      fbs(
        'id="fb10" addr="9" desc="b"',
        'id="fb2" addr="100"',
        'id="fb1" addr="20" desc="a"',
        'id="fb3" desc="B2"',
        'id="fb4" addr="9" desc="b10" activelow="true"',
        'addr="x"',
      ),
    ),
    rows = tableRows(p, 'fb'),
    order = (name, down) => sortRows(rows, column('fb', 'main', name), down).map((r) => r.i);
  assert.deepEqual(order('id'), [2, 1, 3, 4, 0, 5], 'natural order, no ID last');
  assert.deepEqual(order('id', true), [0, 4, 3, 1, 2, 5], 'no ID is last here too');
  assert.deepEqual(order('addr'), [3, 0, 4, 2, 1, 5], 'as numbers, and equal ones keep their order');
  assert.deepEqual(order('addr', true), [5, 1, 2, 0, 4, 3], 'equal ones keep their order here too');
  assert.deepEqual(order('desc'), [2, 0, 3, 4, 1, 5]);
  assert.deepEqual(order('activelow'), [0, 1, 2, 3, 5, 4]);
  assert.deepEqual(
    rows.map((r) => r.i),
    [0, 1, 2, 3, 4, 5],
    'the list itself does not change',
  );
});

test('tables: filtering looks in every column, as shown, and ignores case', () => {
  const p = plan(bk(' type="ice" desc="Größe"') + '<bk id="West2" x="1" y="3" len="120"/>'),
    rows = tableRows(p, 'bk'),
    found = (q) => filterRows(rows, tableColumns('bk'), q).map((r) => r.i);
  assert.deepEqual(found(''), [0, 1]);
  assert.deepEqual(found(' WEST '), [1]);
  assert.deepEqual(found('12'), [1]);
  assert.deepEqual(found('intercity'), [0]);
  assert.deepEqual(found('GRÖSSE'), []);
  assert.deepEqual(found('GRÖ'), [0]);
  assert.deepEqual(found('nothing'), []);
  assert.deepEqual(found('off'), [], 'On and Off are in too many rows');
});

test('tables: levels by name, and signals to choose from', () => {
  const p = xml(
    '<plan><zlevel title="Yard" z="1"/><fblist><fb id="a" x="1" y="1" z="1"/><fb id="b" x="1" y="1"/></fblist>' +
      '<sglist><sg id="s10" x="3" y="1"/><sg id="s2" x="4" y="1"/><sg id="s2" x="5" y="1"/><sg x="6" y="1"/></sglist></plan>',
  );
  assert.deepEqual(
    tableRows(p, 'fb').map((r) => [r.cells.level.value, r.cells.level.text]),
    [
      ['1', 'Yard'],
      ['0', 'Level 0'],
    ],
  );
  assert.deepEqual(signalChoices(p), ['s2', 's10']);
  p.remove([at(p, 's10')]);
  assert.deepEqual(signalChoices(p), ['s2']);
});

test('tables: the sensors and the sensor events of a block', () => {
  const p = plan(
    bk('', '<fbevent id="f1" action="enter" from="all"/><fbevent id="gone" action="in" from="b2" endpuls="false"/>') +
      '<bk id="b1" x="1" y="3"/><bk x="1" y="4"/>',
    fbs('id="f1" blockid="b1"', 'id="f2"', 'blockid="b1"', 'id="f4" blockid=""'),
  );
  assert.deepEqual(blockSensors(p, 0), {
    sensors: [
      { i: 3, id: 'f1' },
      { i: 5, id: '' },
    ],
    events: [
      { id: 'f1', action: 'enter', from: 'all', i: 3 },
      { id: 'gone', action: 'in', from: 'b2', i: undefined },
    ],
  });
  assert.equal(blockSensors(p, 1).sensors.length, 2, 'a block with the same ID');
  assert.deepEqual(blockSensors(p, 2), { sensors: [], events: [] }, 'a block without an ID');
  const [first, , last] = tableRows(p, 'bk', 'sensors');
  assert.equal(first.cells.sensors.text, 'f1, No ID');
  assert.equal(first.cells.events.text, 'f1: enter (all), gone: in (b2)');
  assert.equal(first.cells.events.items.length, 2);
  assert.equal(last.cells.id.text, '');
  p.apply([{ i: 3, attr: 'blockid', value: '' }]);
  p.remove([5]);
  assert.deepEqual(blockSensors(p, 0).sensors, []);
});

test('tables: elements with the same ID are changed one by one', () => {
  const p = plan(bk('') + '<bk id="b1" x="1" y="3"/><bk x="1" y="4"/>');
  assert.equal(change(p, [1], 'len', '50'), 1);
  assert.equal(change(p, [2], 'len', '60'), 1);
  assert.deepEqual(
    tableRows(p, 'bk').map((r) => r.cells.len.value),
    ['0', '50', '60'],
  );
});

test('tables: every plan opens, shows its values, and repeated addresses are those of Checks', () => {
  for (const f of files) {
    const p = open(f),
      before = str(p),
      list = tableList(p);
    for (const t of list) {
      assert.equal(t.count, t.tag === 'st' ? p.routes.length : tag(p, t.tag), f);
      for (const { name: tab } of t.tabs) {
        const rows = tableRows(p, t.tag, tab);
        assert.equal(rows.length, t.count, f);
        for (const c of tableColumns(t.tag, tab)) {
          assert.equal(sortRows(rows, c, true).length, t.count);
          if (c.readOnly) continue;
          for (const { i, cells } of rows) {
            const { value, isSet, problem } = cells[c.name],
              where = `${f} ${p.id(i)} ${c.name}=${value}`;
            if (isSet) assert.equal(value, p.get(i, c.name), where);
            if (['choice', 'bool'].includes(c.type)) assert.equal(problem, '', where);
            assert.deepEqual(tableChanges(p, [i], c.name, value), { changes: [], error: '', skipped: [] }, where);
          }
        }
      }
    }
    const marked = tableRows(p, 'fb')
      .filter((r) => /same address/.test(r.cells.addr.problem))
      .map((r) => r.i);
    assert.deepEqual(
      marked,
      [...repeatedAddresses(p)].sort((a, b) => a - b),
      f,
    );
    assert.deepEqual(repeatedAddresses(p), find(p, /sensors? shares? an address/)?.els || [], f);
    assert.equal(str(p), before, f);
  }
});

test('tables: repeated addresses follow the interface and the bus, and edits', () => {
  const p = plan(
      '',
      fbs('id="a" addr="5"', 'id="b" addr="5" bus="1"', 'id="c" addr="05" iid=""', 'id="d" addr="0"', 'id="e"'),
    ),
    marked = () =>
      tableRows(p, 'fb')
        .filter((r) => r.cells.addr.problem)
        .map((r) => p.id(r.i));
  assert.deepEqual(marked(), ['a', 'c']);
  change(p, [1], 'bus', '0');
  assert.deepEqual(marked(), ['a', 'b', 'c']);
  change(p, [0, 2], 'addr', '0');
  assert.deepEqual(marked(), []);
});

test('tables: the options of a block', () => {
  const p = plan(bk(' mainline="true" gomanual="true"')),
    i = p.els[0].i,
    shown = (name) => cell(p, i, 'options', name);
  assert.deepEqual([shown('mainline').value, shown('mainline').differs], ['true', true]);
  assert.deepEqual([shown('gomanual').value, shown('gomanual').differs], ['true', false]);
  assert.deepEqual([shown('allowbbt').value, shown('allowbbt').isSet], ['true', false], 'the default');
  assert.deepEqual([shown('centertrain').value, shown('centertrain').differs], ['', false], 'no known default');
  const before = str(p);
  change(p, [i], 'centertrain', 'true');
  assert.equal(p.get(i, 'centertrain'), 'true');
  p.undo();
  assert.equal(str(p), before);
});
