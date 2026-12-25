// Sizes, tracks and motors of the elements, also with symbols of the user.
import test from 'node:test';
import assert from 'node:assert';
import { commonFields } from '../../src/core/fields.js';
import { setSymbols } from '../../src/core/shapes.js';
import { rotate } from '../../src/core/placing.js';
import { has, open, xml, at, find } from './helpers.js';

test('crossings and slips: motors, properties and checks', () => {
  const sw = (id, x, more) => `<sw id="${id}" x="${x}" y="1" ${more}/>`,
    p = xml(
      `<plan><swlist>${[sw('plain', 1, 'type="crossing"'), sw('one', 4, 'type="crossing" addr1="7" subtype="subleft"'), sw('port', 7, 'type="crossing" port1="3"'), sw('rect', 10, 'type="crossing" rectcrossing="true" addr1="7"'), sw('centre', 12, 'type="ccrossing" addr1="7"'), sw('two', 15, 'type="dcrossing" addr1="8" addr2="9"'), sw('half', 18, 'type="dcrossing" subtype="subleft" addr1="10"'), sw('turnout', 21, 'type="left" addr1="7"')].join('')}</swlist></plan>`,
    );
  const i = (id) => at(p, id),
    fields = (...ids) => commonFields(p, ids.map(i)),
    ids = (c) => (c ? c.els.map((n) => p.id(n)) : []);
  assert.deepEqual(
    ['plain', 'one', 'port', 'rect', 'centre'].map((id) => !!p.shape(i(id)).motor),
    [false, true, true, false, false],
  );
  assert.ok(!p.shape(i('one')).slips, 'subtype is only for a dcrossing');
  for (const id of ['plain', 'one', 'port']) {
    assert.ok(fields(id).includes('addr1') && fields(id).includes('port1') && !fields(id).includes('addr2'), id);
    assert.equal(`${p.box(i(id)).w}x${p.box(i(id)).h}`, '2x1');
  }
  for (const id of ['rect', 'centre']) assert.ok(!fields(id).includes('addr1') && !fields(id).includes('port1'), id);
  for (const id of ['two', 'half'])
    assert.ok(
      ['addr1', 'port1', 'addr2', 'port2'].every((f) => fields(id).includes(f)),
      id,
    );
  assert.ok(!fields('turnout', 'plain').includes('addr1'), 'numbering turnouts leaves a plain crossing alone');
  assert.ok(fields('turnout', 'one').includes('addr1'));
  assert.deepEqual(ids(find(p, /turnouts? without an address/)), []);
  assert.deepEqual(ids(find(p, /turnouts share an address/)), ['one', 'turnout']);
  assert.deepEqual(ids(find(p, /without a second address/)), ['half']);
  p.apply([
    { i: i('half'), attr: 'port2', value: '1' },
    { i: i('one'), attr: 'addr1', value: '0' },
  ]);
  assert.equal(find(p, /second address/), undefined);
  assert.equal(find(p, /share an address/), undefined);
  assert.ok(!p.shape(i('one')).motor);
});
test('the plan with all elements: sizes and symbols', { skip: !has('all-elements.xml') }, () => {
  const p = open('all-elements.xml'),
    size = (id) => {
      const b = p.box(at(p, id));
      return `${b.w}x${b.h}`;
    };
  assert.deepEqual(
    ['sw29', 'sw32', 'sw33', 'sw34', 'sw35', 'sw36', 'sw37', 'tt1', 'tt2', 'dec1', 'seltab1', 'bk11'].map(size),
    ['1x1', '4x2', '4x1', '2x2', '3x2', '1x1', '4x2', '5x5', '4x8', '1x1', '12x1', '2x1'],
  );
  assert.equal(find(p, /own theme/), undefined);
  const i = at(p, 'sw36');
  p.apply([{ i, attr: 'accnr', value: '777' }]);
  assert.deepEqual(find(p, /own theme/).els, [i]);
});
test('sizes of the numbered symbols', () => {
  const p = xml(
    `<plan><swlist>${[1, 10, 41, 51, 53, 54, 55, 105].map((n) => `<sw id="${n}" type="accessory" accnr="${n}" x="1" y="1"/>`).join('')}</swlist></plan>`,
  );
  assert.equal(p.els.map(({ i }) => `${p.box(i).w}x${p.box(i).h}`).join(' '), '1x2 1x1 4x1 4x2 2x2 3x2 1x1 6x2');
});
test('a sensor with symbol 1 is a plain sensor, unless the user has that symbol', () => {
  const p = xml(
      '<plan><fblist><fb id="a" accnr="1" x="1" y="1"/><fb id="b" accnr="0" x="1" y="2"/><fb id="c" accnr="4" x="3" y="1"/></fblist></plan>',
    ),
    look = () => [0, 1, 2].map((i) => `${p.shape(i).type} ${p.box(i).w}x${p.box(i).h}`).join(', ');
  assert.equal(look(), 'straight 1x1, straight 1x1, accessory 1x1');
  setSymbols(new Map([['accessory-1', { w: 2, h: 1 }]]));
  try {
    assert.equal(look(), 'accessory 2x1, straight 1x1, accessory 1x1');
  } finally {
    setSymbols(new Map());
  }
});
test('symbols from files give their size, also when rotated', () => {
  const p = xml(
      '<plan><swlist><sw id="a" type="accessory" accnr="60" x="5" y="5" ori="north"/></swlist><colist><co id="b" svgtype="9" x="9" y="9"/></colist><sglist><sg id="s" usesymbolprefix="true" symbolprefix="nl" x="1" y="1"/></sglist></plan>',
    ),
    size = () => [0, 1, 2].map((i) => `${p.box(i).w}x${p.box(i).h}`).join(' ');
  assert.equal(size(), '1x1 1x1 1x1');
  assert.equal(find(p, /own theme/).els.length, 3);
  setSymbols(
    new Map([
      ['accessory-60', { w: 5, h: 2 }],
      ['button-9', { w: 2, h: 1 }],
      ['nlsignalaspect-0', { w: 2, h: 1 }],
    ]),
  );
  assert.equal(size(), '2x5 2x1 2x1');
  assert.equal(find(p, /own theme/), undefined);
  assert.equal(
    p
      .cells(2)
      .map((c) => c.sides.join(''))
      .join(),
    'W,E',
  );
  setSymbols(new Map());
  assert.equal(size(), '1x1 1x1 1x1');
});
test('tall symbols turn with their tracks', () => {
  const p = xml('<plan><swlist><sw id="a" type="accessory" accnr="40" x="5" y="5"/></swlist></plan>'),
    ends = () =>
      p
        .cells(0)
        .filter((c) => c.sides.length)
        .map((c) => `${c.x}:${c.y}${c.sides}`)
        .join(' ');
  const seen = [ends()];
  for (let n = 0; n < 4; n++) {
    assert.ok(rotate(p, [0], true));
    seen.push(ends());
  }
  assert.deepEqual(seen, ['5:5W 5:6W', '6:5N 5:5N', '8:6E 8:5E', '5:8S 6:8S', '5:5W 5:6W']);
});
