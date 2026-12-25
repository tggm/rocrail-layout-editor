const js = require('@eslint/js'),
  globals = require('globals');

const readonly = (...names) => Object.fromEntries(names.map((name) => [name, 'readonly']));

module.exports = [
  { ignores: ['dist/', 'node_modules/', 'screenshots/'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  // catch (_) says that the error is not needed. { a, ...rest } is how a property is left out.
  { rules: { 'no-unused-vars': ['error', { caughtErrorsIgnorePattern: '^_$', ignoreRestSiblings: true }] } },
  // Tools and tests run in Node.
  { files: ['*.js', 'test/*.js'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  // The tests compare text of a plan file, where the spaces are easier to read as they are in the file.
  { files: ['test/core.test.js'], rules: { 'no-regex-spaces': 'off' } },
  // The code of the page: classic scripts, which build.js joins into one. Each file gets the names it takes from the others.
  { files: ['src/*.js'], languageOptions: { sourceType: 'script', globals: globals.browser } },
  // These two also run in Node, for the tests.
  { files: ['src/i18n.js'], languageOptions: { globals: readonly('TEXTS', 'require', 'module') } },
  { files: ['src/core.js'], languageOptions: { globals: readonly('I18n', 'require', 'module') } },
  // ui.js names Core and EXAMPLE itself, in a global comment.
  { files: ['src/ui.js'], languageOptions: { globals: readonly('I18n') } },
];
