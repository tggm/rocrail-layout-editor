// Plans to test, and short ways to open and read them. Not a test itself.
import fs from 'node:fs';
import path from 'node:path';
import { Plan } from '../../src/core/plan.js';
import { check } from '../../src/core/checks.js';

// Only the example is in the repository. Plans in docs/samples, next to the repository, are tested too when they are there.
const extra = path.join(import.meta.dirname, '../../../docs/samples'),
  plans = fs.existsSync(extra) ? fs.readdirSync(extra).filter((f) => f.endsWith('.xml')) : [];
export const files = ['example-station.xml', ...plans],
  file = (f) => (f === files[0] ? path.join(import.meta.dirname, '../../src', f) : path.join(extra, f));
export const has = (f) => files.includes(f);
export const open = (f) => new Plan(new Uint8Array(fs.readFileSync(file(f))), f);
export const xml = (s) => new Plan(new TextEncoder().encode(s));
export const str = (p) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(p.serialize());
export const at = (p, id) => p.els.findIndex((e, i) => p.id(i) === id);
export const find = (p, re) => check(p).find((c) => re.test(c.title));
export const tag = (p, t) => p.live().filter((e) => e.tag === t).length;
