import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'node_modules/', 'screenshots/'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' }, languageOptions: { sourceType: 'module' } },
  js.configs.recommended,
  // catch (_) says that the error is not needed. { a, ...rest } is how a property is left out.
  { rules: { 'no-unused-vars': ['error', { caughtErrorsIgnorePattern: '^_$', ignoreRestSiblings: true }] } },
  // Tools and tests run in Node.
  { files: ['*.js', 'test/**/*.js'], languageOptions: { globals: globals.node } },
  // The tests compare text of a plan file, where the spaces are easier to read as they are in the file.
  { files: ['test/core/*.test.js'], rules: { 'no-regex-spaces': 'off' } },
  // The code of the page also runs in Node, for the tests: only names that both have.
  { files: ['src/**/*.js'], languageOptions: { globals: globals['shared-node-browser'] } },
  // The core knows nothing of the interface, so it also works without one.
  {
    files: ['src/core/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\./[\\w-]+\\.js$|\\.\\./lang/[\\w.-]+$)',
              message: 'Files in core may import only from core and lang.',
            },
          ],
        },
      ],
    },
  },
  // The parts of the interface build on each other in one direction: symbols, then components and dialogs, then views.
  {
    files: ['src/symbols/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '/(components|dialogs|views)/|/(main|files)\\.js$',
              message: 'Files in symbols may not import from components, dialogs or views, nor main.js or files.js.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/components/**/*.js', 'src/dialogs/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '/views/|/(main|files)\\.js$',
              message: 'Files in components and dialogs may not import from views, nor main.js or files.js.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/views/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '/(main|files)\\.js$', message: 'Files in views may not import main.js or files.js.' }] },
      ],
    },
  },
  // The interface needs a browser.
  {
    files: ['src/{main,files,dom,settings}.js', 'src/{symbols,components,dialogs,views}/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
];
