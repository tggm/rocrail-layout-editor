# 🚂 RocTiles

**Unofficial layout editor for Rocrail plans**

RocTiles is a free, unofficial editor for Rocrail track plans. It opens your `plan.xml` or `layout.xml` in the browser, so you can draw track and change the properties of many elements at once. Routes, block events, locomotives and trains are kept, but cannot be edited here. Your plan never leaves your computer.

![A track plan with two stations, open in RocTiles](website/editor.png)

Open your plan file, make your changes, download the new file and put it in place of the old one in Rocrail. Anything you do not change stays exactly as it was.

The editor is a single HTML file that runs in your browser. There is nothing to install.

This is an unofficial project. It is not made or endorsed by Rocrail.

> ⚠️ **This is an early version.** Always keep a copy of your plan.

**👉 Open the editor: [tggm.github.io/rocrail-layout-editor](https://tggm.github.io/rocrail-layout-editor/)**

See what changed in each version in the [change log](CHANGELOG.md).

## 🚀 Use it

1. Open [the editor](https://tggm.github.io/rocrail-layout-editor/) in your browser. To use it without the internet, download `dist/layout-editor.html` and open that file instead.
2. Open your plan file, start a new plan, or try the example.
3. To build, pick a piece on the left and click the plan. To edit, select elements and open **Properties**.
4. Press **Download**.
5. Stop the Rocrail server, keep a copy of the old file, put the new one in its place and start the server again.

| Action | Mouse or key |
|---|---|
| Place a piece | Pick it, then click. Drag to lay a line of straight track |
| Rotate | `R`, or Shift + `R` the other way. Also **Rotate** after selecting, or **Facing** in Properties |
| Stop placing | Right click, or Esc |
| Select | Drag, or click |
| Move | Drag the selection, or use the arrow keys |
| Colour tiles | Select them and press **Colour** |
| Delete | Del |
| Add or remove | Shift + click |
| Move the view | Middle button, or Space + drag |
| Zoom | Wheel, `+`, `-`, `F` to fit |
| Menu | Right click |
| Properties | Enter, or double click |
| Show the ID of every element | `I`, or **Show IDs** below the plan. Clear **Track too** to leave out the track |
| Find an element | Ctrl + F. Type an ID, Block ID, address or text. Enter goes to the first one |
| Work in tables | **Tables** above the plan. Click a cell to change it. Click an ID to see it on the plan |
| Undo, redo | Ctrl + Z, Ctrl + Y |

## ✨ Supported features

- 🛤️ **Draw the plan:** track, turnouts, crossings, signals, sensors, blocks, roads, level crossings, buildings, outputs and yards.
- ✏️ **Edit many elements at once:** change the properties they share, or number their addresses in order. For example, set the Block ID of a whole section of track, so that it lights up red when that block or sensor is occupied.
- 📋 **Tables of blocks and sensors:** see all of them in one place, sort and filter them, and change values directly in the cells, in one row or many at once. Paste cells from a spreadsheet, number addresses, and save a table as CSV. For blocks this includes waiting times, speeds, signals and options such as mainline.
- 🔀 **Table of routes:** see which blocks each route joins, what it switches, and what is missing on the plan. It is only for reading.
- 🎨 **Colours:** set the tile colour of one or many elements.
- 🗂️ **Levels:** choose the level to see and edit with the tabs above the plan. Add a level, rename it, or delete it when it is empty. You cannot move elements to another level.
- 🟡 **Light up Block ID:** select a block or sensor to see every element that has it as Block ID, or a piece of track to see the rest of its section.
- 🌍 **English and German:** the editor follows the language of your browser, and **EN / DE** at the top changes it. Is a German word wrong? Please open an issue.
- 🔍 **Find:** search by ID, Block ID, address or text, and show the IDs on the plan.
- ✅ **Checks:** find repeated IDs, sensors that share an address, missing addresses, overlaps, routes that use something that does not exist, and more.
- 🖼️ **Your own symbols:** choose the folder with your SVG files to see them on the plan.

### Not supported

- **Routes and block events:** they are kept, but you cannot edit them here. The table of blocks shows the events, and the table of routes shows the routes. After you change the track, check your routes in Rocview. The Router can make them again, or set the Route IDs by hand with **Edit selection**.
- **Locomotives, trains and actions:** they are kept, but not shown.
- **Renaming an ID in use:** an ID that routes or blocks use cannot be changed here.
- **Unknown elements:** a plan with an element that the editor does not know is not opened. The editor lists what it found.

### Good to know

- A new piece can take the place of plain track, and keeps its Block ID and Route IDs. It never replaces anything else.
- To build further left or up than the first column or row, right click an empty spot and add space.
- A plan has only the number of your own symbols, not the drawings. They show as a dashed tile until you choose your folder under **Your symbols**. The browser remembers them.

## 🔧 Build and run

You need [Node](https://nodejs.org) 22.13 or later. Run these in the folder that has `build.js`. The first one is needed only once.

```
npm ci
node build.js
```

`npm ci` gets the packages for building and testing. The page itself needs none of them and has none of them in it.

`node build.js` writes `dist/layout-editor.html`. Open that file in a browser: there is no server to start.

| System | Open the page |
|---|---|
| Windows | `start dist\layout-editor.html` |
| macOS | `open dist/layout-editor.html` |
| Linux | `xdg-open dist/layout-editor.html` |

After a change in `src`, build again and reload the page. To build on every save, leave this running:

```
node --watch-path=src build.js
```

## 🧪 Test

```
npm test
```

These tests check the plan logic, the texts and the palette. A second test drives the built page in Chrome, so build first. It needs Chrome, Python 3.10 or later, and `pip install playwright` once. It uses the clipboard.

```
python test/browser/run.py
```

Add `--screenshots FOLDER` to keep pictures of the steps.

To test with plans of your own, put them in a folder `docs/samples` next to the folder of this repository. The tests work without them.

To change the code, read [CONTRIBUTING.md](CONTRIBUTING.md). It has the other commands, where to add something, and the rules.

## 📁 Files

| Path | What it has |
|---|---|
| `src` | The code, the styles, the texts and the example plan. See [the table of its folders](CONTRIBUTING.md#folders) |
| `dist` | The built page |
| `test` | The tests, and the scripts that write the example and a plan with every type |
| `website` | What the website has besides the editor, and the picture above |
| `build.js` | Joins everything in `src` into the page. It has the version number |

## 📄 Licence

GPL-3.0-or-later. See `LICENSE`. If you share a changed version, you must share its source under the same licence.

### Credits

The symbols are redrawn after the ones in Rocrail's open source release of December 2014, and much of what this editor knows about the file format comes from its source code. Rocrail is Copyright (C) 2002-2014 Rob Versluis, Rocrail.net, and that release is under the GNU GPL, version 2 or later. The drawings were changed for this editor in 2026. No files from Rocrail are included, and nothing was taken from later versions except names and sizes of symbols, and German terms.

## ☕ Support

<a href="https://buymeacoffee.com/tggm"><img src="https://www.buymeacoffee.com/assets/img/custom_images/orange_img.png" alt="Buy me a coffee" width="174" height="41"></a>

ETH / ERC20: 0x0165C7afd359B85a6F7f1D22d6EC7FB183f3b446
