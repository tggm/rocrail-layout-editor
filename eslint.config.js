import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'node_modules/', 'screenshots/'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' }, languageOptions: { sourceType: 'module' } },
  js.configs.recommended,
  // catch (_) says that the error is not needed. { a, ...rest } is how a property is left out.
  { rules: { 'no-unused-vars': ['error', { caughtErrorsIgnorePattern: '^_$', ignoreRestSiblings: true }] } },
  // Tools and tests run in Node.
  { files: ['*.js', 'test/*.js'], languageOptions: { globals: globals.node } },
  // The tests compare text of a plan file, where the spaces are easier to read as they are in the file.
  { files: ['test/core.test.js'], rules: { 'no-regex-spaces': 'off' } },
  // The code of the page also runs in Node, for the tests: only names that both have.
  { files: ['src/**/*.js'], languageOptions: { globals: globals['shared-node-browser'] } },
  // The interface needs a browser.
  { files: ['src/ui.js'], languageOptions: { globals: globals.browser } },
];
