// Puts everything into one file: dist/layout-editor.html. Run with: node build.js
// For a trial with other texts: node build.js --lang FOLDER --out FILE. FOLDER has an en.json and a de.json.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import esbuild from 'esbuild';

const VERSION = '0.5.1';
// The bundler drops comments, and the page is given away without its source.
const CREDIT = `// RocTiles ${VERSION}, an unofficial layout editor for Rocrail plans. The source is at https://github.com/tggm/rocrail-layout-editor
// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The symbols are redrawn and changed, 2026, after those in Rocrail's release of December 2014:
// Copyright (C) 2002-2014 Rob Versluis, Rocrail.net, GPL-2.0-or-later`;

const { values: options } = parseArgs({ options: { lang: { type: 'string' }, out: { type: 'string' } } });
if (options.lang && !options.out) throw new Error('--lang needs --out: dist is only for the real texts.');
const root = import.meta.dirname,
  read = (f) => fs.readFileSync(path.join(root, f), 'utf8'),
  out = options.out ?? path.join(root, 'dist/layout-editor.html');

// Takes en.json and de.json from another folder.
const otherTexts = {
  name: 'other-texts',
  setup(build) {
    build.onLoad({ filter: /[\\/]src[\\/]lang[\\/]\w+\.json$/ }, (file) => ({
      contents: fs.readFileSync(path.join(options.lang, path.basename(file.path)), 'utf8'),
      loader: 'json',
    }));
  },
};
const bundle = async (file, more) => {
  const { outputFiles, warnings } = await esbuild.build({
    absWorkingDir: root,
    entryPoints: [file],
    bundle: true,
    write: false,
    target: 'esnext',
    charset: 'utf8',
    legalComments: 'none',
    logLevel: 'warning',
    ...more,
  });
  if (warnings.length) throw new Error('The bundler gave a warning.');
  return outputFiles[0].text;
};
const style = await bundle('src/styles/main.css');
if (/<\/style/i.test(style)) throw new Error('The styles contain </style.');
const script = await bundle('src/main.js', {
  format: 'iife',
  loader: { '.xml': 'text' },
  banner: { js: `${CREDIT}\n'use strict';` },
  plugins: options.lang ? [otherTexts] : [],
});
// Any of these can end the script too early, or hide its end.
const unsafe = script.match(/.{0,40}(?:<\/script|<script|<!--).{0,40}/i);
if (unsafe) throw new Error(`The script contains </script, <script or <!--: ${unsafe[0]}`);
// Writes the English texts into the page, so that it can be read without JavaScript. When it starts, the page puts in
// the texts of its language, see applyTexts() in src/components/language.js.
const english = JSON.parse(fs.readFileSync(path.join(options.lang ?? path.join(root, 'src/lang'), 'en.json'), 'utf8')),
  escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
  textOf = (key) => {
    if (typeof english[key] !== 'string') throw new Error(`index.html uses ${key}, which is not a text in en.json.`);
    return escape(english[key]);
  };
const withTexts = (page) =>
  page
    .replace(/ data-t-(title|aria-label|placeholder)="([^"]+)"/g, (all, name, key) => `${all} ${name}="${textOf(key)}"`)
    // Up to the end of the element. What is inside already keeps its place in the sentence: {gpl} for data-slot="gpl".
    .replace(/(<([\w]+)\b[^>]*? data-t="([^"]+)"[^>]*>)(.*?)(?=<\/\2>)/g, (all, start, tag, key, inside) => {
      const value = start.match(/ data-v="([^"]*)"/)?.[1] ?? '',
        parts = new Map([...inside.matchAll(/<a data-slot="(\w+)".*?<\/a>/g)].map((m) => [m[1], m[0]]));
      if (inside && !parts.size) throw new Error(`index.html has a text of its own next to ${key}.`);
      return (
        start + textOf(key).replace(/\{(\w+)\}/g, (slot, name) => (name === 'v' ? value : (parts.get(name) ?? slot)))
      );
    });
const html = withTexts(read('src/index.html'))
  .replace('/*STYLE*/', () => style)
  .replaceAll('/*VERSION*/', VERSION)
  .replace('/*SCRIPT*/', () => script);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`${options.out ?? 'dist/layout-editor.html'}, ${Math.round(html.length / 1024)} KB`);
