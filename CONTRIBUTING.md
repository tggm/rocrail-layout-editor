# Contributing

How the code is organised, and what to know before you change it. For the use of the editor, see the [README](README.md).

## What you need

- [Node](https://nodejs.org) 22.13 or later.
- Only for the browser test: Python 3.10 or later, `pip install playwright`, and Chrome.

## Install, build, test

Run these in the folder that has `build.js`.

| Command | What it does |
|---|---|
| `npm ci` | Gets the packages. Needed once, and again when `package-lock.json` changes |
| `node build.js` | Writes `dist/layout-editor.html`. `npm run build` does the same |
| `npm test` | Tests the plan logic, the texts and the palette |
| `node --test test/core/levels.test.js` | Runs one file of these tests |
| `npm run format` | Formats the JavaScript and CSS files with Prettier |
| `npm run check` | ESLint, the format, the build and `npm test` |
| `npm run test:browser` | Tests the built page in Chrome. It uses the clipboard. Build first |
| `python test/browser/run.py levels find` | Runs only these files of the browser test |

If your system has no command `python`, use `python3 test/browser/run.py`.

`dist` is in the repository. Build before you commit, and commit `dist` together with the code. After a push to `master`, GitHub builds again and fails when `dist` is different. It also runs ESLint, the format check and both tests. Pull requests do not start this, so run `npm run check` and the browser test yourself.

## Folders

| Path | What it has |
|---|---|
| `src/core` | Reads, checks and edits plans. It works without a page |
| `src/symbols` | Draws the elements |
| `src/components` | The parts of the page, such as the palette, the level tabs and the Checks list |
| `src/dialogs` | The windows, such as Properties and Changes |
| `src/views/plan` | The plan area: drawing, zoom, mouse, keyboard and placing |
| `src/views/tables` | The tables: what they show, their cells, editing, selecting rows and the keyboard |
| `src/views/view-switch.js` | The buttons Plan and Tables |
| `src/lang` | Every text, in `en.json` and `de.json`, and `i18n.js` to read them |
| `src/styles` | The CSS of each part. `main.css` lists the files in order |
| `src/index.html` | The page. `build.js` puts the styles, the code and the English texts into it |
| `src/main.js` | Starts the page and connects its parts |
| `src/state.js` | The open plan, the selection and the level that is shown |
| `src/files.js` | Opens, closes and downloads plans |
| `src/dom.js`, `src/names.js`, `src/settings.js` | Help to make page elements, the names of elements in texts, and what the browser remembers |
| `src/example-station.xml` | The example plan. `test/make-example.js` writes it |
| `website` | The pictures, the sitemap and the file that shows Google who owns the website. `python website/make-pictures.py` takes the pictures again |
| `test/core` | Tests of the code, without a browser |
| `test/browser` | Tests of the built page in Chrome |

A feature has the same name in each folder. For example, levels are in `core/levels.js`, `components/levels.js`, `styles/levels.css`, `test/core/levels.test.js` and `test/browser/levels.py`.

Files in `core` import only from `core` and `lang`. The other folders build on each other in this order: `symbols`, then `components` and `dialogs`, then `views`. A file does not import from a later folder. Only `main.js` imports `files.js`. ESLint checks these rules.

## Where to add something

### A text

1. Add the key to `src/lang/en.json` and to `src/lang/de.json`, at the same place in both. The tests compare the keys and their order.
2. Use it: `tr('key')` in the code, or `data-t="key"` in `index.html`. For the attributes `title`, `aria-label` and `placeholder`, write for example `data-t-title="key"`.

`{name}` in a text is filled in by `tr('key', { name })`. A text that depends on a number has two forms, `one` and `other`, and goes by the value `n`.

If you do not know German, leave the German text empty (`""`, or both forms empty) and say so in the pull request. While one is empty, the page is only in English and hides the **EN / DE** buttons.

`npm test` finds an unused key, and a missing one in `tr('key')` or `data-t`. It does not see a missing key in `tr(a ? 'key1' : 'key2')`, or in keys that the code puts together: `kind`, `road`, `type`, `facing`, `group`, `piece`, `legend`, `colour`, `field` and `option`. When one of these is missing, the page shows the key instead of a text. The browser test `languages` finds it if it is on a part of the page that the test opens.

### A piece

For a type that the editor already knows, steps 3 and 4 are enough.

1. The size and the track sides, in `src/core/shapes.js`: `TRACKS` for track, `SWITCHES` for turnouts and crossings, `numbered()` for symbols with a number, `OUTPUTS` for outputs. The sides are for a piece that faces west.
2. The drawing, also facing west, on tiles of 42 by 42. Track and turnouts are lines in `LEG` and `LEGS` in `src/symbols/track.js`. Numbered symbols and outputs are in `drawAccessory` and `drawOutput` in `src/symbols/numbered.js`. A new type of track or turnout also needs a text `type.NAME`, for the title of Properties.
3. The palette: a line in `PALETTE` in `src/components/palette-pieces.js`, with the key, the element and its attributes.
4. The name in the palette: a text `piece.KEY`, such as `piece.track.straight`.
5. A row in `test/make-all-types.js`. `node test/make-all-types.js FILE` writes a plan with every type, most of them in four directions, to look at in the editor.

`test/core/palette.test.js` places, saves and opens every piece in `PALETTE`. Sizes are tested in `test/core/shapes.test.js`.

### A property

1. In `src/core/fields.js`, add the attribute to `FIELDS` with its type: `text`, `int`, `bool`, `choice` with its `options`, or `ref` for a Block ID. If it is already there, go to step 2.
2. In the same file, add it to `BY_KIND` for each kind of element that has it. In the list `sw`, add it after `port1`, because `addr2` and `port2` go in after the first six.
3. Add the text `field.NAME`, and `field.NAME.help` if it needs a note. Each option of a `choice` needs `option.NAME.VALUE`.
4. Add a test to `test/core/fields.test.js`.

Properties, Changes and Find take the name from there. Properties shows a field only when all selected elements have it.

### A column of a table

1. Add the attribute to `FIELDS` in `src/core/fields.js`, with `min`, `max` and `default` where they apply. `default` is what Rocrail uses when the attribute is not in the file. Leave it out when it is not known. If the attribute is only for blocks, name it `bk.NAME`: this keeps it apart from an attribute with the same name on other elements.
2. Add the attribute to a tab in `TABLES` in `src/core/tables.js`, without `bk.`.
3. Add the texts `field.NAME` and `option.NAME.VALUE`, or `field.bk.NAME` and `option.bk.NAME.VALUE`.
4. Give it a width in `WIDTH` in `src/views/tables/head.js`, by its name or its type. A tab must fit in 1280 pixels in German. A long name can have a shorter one for the head of the table: `field.bk.NAME.head`.
5. Add a test to `test/core/tables.test.js`.

A value is bold when it differs from its `default`. This is for settings: numbers, yes/no and choices. A number that only says where something is connected, such as an address, has `place: true` in `FIELDS` and is never bold. When another setting can turn the value off, add the attribute to `UNUSED` in `src/core/tables.js`: the table then shows it in grey and says why.

The table of routes is only read, and its columns and cells are in `src/core/route-table.js`.

Pasting, numbering and CSV are in `src/core/table-tools.js`. They take any table.

A new tab is a new entry in `tabs` in `TABLES`, with a text for its name. The ID and the description are in every tab and stay in place when the table scrolls sideways.

What a cell looks like goes by the type of its column: `CONTENT` in `src/views/tables/cells.js`. A type that is not there is shown as text that cannot be changed.

### A check

1. In `check()` in `src/core/checks.js`, call `add(level, title, text, elements)`. The level is `error`, `warning` or `note`. The title is a function of the number of elements: `(n) => tr('check.NAME', { n })`. The text is `tr('check.NAME.text')`. The elements are their numbers in the plan. With none, the check does not show.
2. Add the texts `check.NAME`, with the forms `one` and `other`, and `check.NAME.text`.
3. Add a test to `test/core/checks.test.js`. `find(plan, /words/)` finds a check by its English title.

The Checks list shows it without other changes.

## Rules that must not break

- A plan that is saved without edits keeps every byte.
- Edits are patches of the text. The XML is never read into a tree and written out again. Only what the user changed is written.
- `core` never touches the page.
- A plan with an unknown element or type is not opened, and the editor lists all of them. A symbol number that the editor does not know is allowed, because users have their own symbols.
- Nothing is loaded from the internet or sent to it. The page stays one file.
- Texts that go into the plan file are never translated.

## Licence

The project is under GPL-3.0-or-later, and so is every contribution. Every JavaScript, CSS and HTML file in `src` has the copyright and `SPDX-License-Identifier` lines at the top. Copy them into a new file. The tests do not have them.

The drawings follow those of Rocrail's GPL release of December 2014. Keep that credit in the files of `src/symbols` that have it. Do not copy drawings from later versions of Rocrail: only names and sizes of symbols, and German terms, may come from them.
