// Puts everything into one file: dist/layout-editor.html. Run with: node build.js
// For a trial with other texts: node build.js --lang FOLDER --out FILE. FOLDER has an en.json and a de.json.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import esbuild from 'esbuild';

const VERSION = '0.4.0';
// The bundler drops comments, and the page is given away without its source.
const CREDIT = `// Layout editor ${VERSION}. The source is at https://github.com/tggm/rocrail-layout-editor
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
const html = read('src/index.html')
  .replace('/*STYLE*/', () => style)
  .replaceAll('/*VERSION*/', VERSION)
  .replace('/*SCRIPT*/', () => script);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`${options.out ?? 'dist/layout-editor.html'}, ${Math.round(html.length / 1024)} KB`);
