// The texts of the interface in all languages.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { I18n } from '../../src/lang/i18n.js';

const LANG = Object.fromEntries(
  ['en', 'de'].map((l) => [
    l,
    JSON.parse(fs.readFileSync(path.join(import.meta.dirname, `../../src/lang/${l}.json`), 'utf8')),
  ]),
);
test('languages: the same texts, forms and placeholders. A German text may be empty while it is not translated yet', () => {
  assert.deepEqual(Object.keys(LANG.de), Object.keys(LANG.en), 'same keys in the same order');
  const forms = (v) => (typeof v === 'string' ? { text: v } : v),
    slots = (s) => [...new Set(s.match(/\{\w+\}/g) || [])].sort().join(' '),
    bad = [];
  for (const [key, en] of Object.entries(LANG.en)) {
    const a = forms(en),
      b = forms(LANG.de[key]);
    assert.deepEqual(Object.keys(b), Object.keys(a), key);
    for (const f of Object.keys(a)) {
      if (!a[f].trim()) bad.push(`${key}: English is empty`);
      if (b[f] && slots(b[f]) !== slots(a[f]) && !(f === 'one' && slots(b[f]) === slots(a[f]).replace(/\{n\} ?/, '')))
        bad.push(`${key}: ${slots(a[f])} is not ${slots(b[f])}`);
    }
  }
  assert.deepEqual(bad, []);
});
test('languages: every text that the code asks for exists, and none is left over', () => {
  const read = (f) => fs.readFileSync(path.join(import.meta.dirname, '../../src', f), 'utf8'),
    code = fs
      .readdirSync(path.join(import.meta.dirname, '../../src'), { recursive: true })
      .filter((f) => f.endsWith('.js'))
      .map(read)
      .join('\n'),
    page = read('index.html');
  const fixed = new Set(
      [...code.matchAll(/'([a-zA-Z]+(?:\.[a-zA-Z0-9]+)*)'/g), ...page.matchAll(/data-t(?:-[a-z-]+)?="([^"]+)"/g)]
        .map((m) => m[1])
        .filter((k) => k in LANG.en),
    ),
    built = /^(kind|road|type|facing|group|piece|legend|colour|field|option)\./;
  assert.deepEqual(
    [...page.matchAll(/data-t(?:-[a-z-]+)?="([^"]+)"/g), ...code.matchAll(/\btr\(\s*'([^']+)'/g)]
      .map((m) => m[1])
      .filter((k) => !(k in LANG.en)),
    [],
  );
  assert.deepEqual(
    Object.keys(LANG.en).filter((k) => !fixed.has(k) && !built.test(k)),
    [],
  );
});
test('languages: one or many, values, and English where a translation is missing', () => {
  assert.equal(I18n.tr('find.count', { n: 3 }), '3 found');
  assert.equal(I18n.tr('delete.done', { n: 1 }), '1 element deleted');
  assert.equal(I18n.tr('delete.done', { n: 0 }), '0 elements deleted');
  I18n.lang = 'xx';
  assert.equal(I18n.tr('top.undo'), 'Undo');
  I18n.lang = 'en';
  assert.ok(I18n.complete('en'));
  assert.ok(!I18n.complete('xx'));
});
