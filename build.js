// Puts everything into one file: dist/layout-editor.html. Run with: node build.js
const fs = require('fs'),
  path = require('path'),
  read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const VERSION = '0.4.0';
const example = `const EXAMPLE = ${JSON.stringify(read('src/example-station.xml')).replace(/</g, '\\u003c')};`;
// JSON.parse checks the files, and < is written as \u003c so that no text can end the script.
const texts = `const TEXTS = ${JSON.stringify(Object.fromEntries(['en', 'de'].map((l) => [l, JSON.parse(read(`src/lang/${l}.json`))]))).replace(/</g, '\\u003c')};`;
const script = [texts, read('src/i18n.js'), read('src/core.js'), example, read('src/ui.js')].join('\n');
if (/<\/script/i.test(script)) throw new Error('A script contains </script>.');
const html = read('src/index.html')
  .replace('/*STYLE*/', () => read('src/style.css'))
  .replaceAll('/*VERSION*/', VERSION)
  .replace('/*SCRIPT*/', () => script);
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/layout-editor.html'), html);
console.log(`dist/layout-editor.html, ${Math.round(html.length / 1024)} KB`);
