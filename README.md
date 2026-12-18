# Layout editor

Build a Rocrail track plan and edit many elements at once. It reads and writes the plan file (`plan.xml` or `layout.xml`). It is one HTML file that runs in the browser. Nothing is installed and nothing is uploaded.

This is an unofficial project. It is not made or endorsed by Rocrail.

**This is an early version.** Plans saved by the editor have not been tried in Rocrail itself yet. Always keep a copy of your plan.

## Use it

1. Open `dist/layout-editor.html` in a browser.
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
| Undo, redo | Ctrl + Z, Ctrl + Y |

## What it promises

- Only the values you change are written. Everything else keeps its exact bytes, including attributes this editor does not know.
- New elements get only an ID, a position and what decides their shape, such as the type. Rocrail fills in its own defaults.
- A new piece can replace plain track and keeps its Block ID. It never replaces anything else.
- A plan starts at column 0, row 0. To build further left or up, right click an empty spot and add space.
- A plan with an element this editor does not know is not opened. It lists what it found and changes nothing.
- A plan does not hold the drawings of your own symbols, only their number. They show as a dashed tile until you choose your SVG folder under **Your symbols**. The browser remembers them, and nothing is uploaded.
- An ID that routes or blocks already use cannot be renamed here.
- Routes are not created or updated. After you change the track, run Rocview's analyser or edit the routes there.

## Build and run

You need [Node](https://nodejs.org) 20 or later. There are no packages to install. Run these in the folder that has `build.js`.

```
node build.js
```

This writes `dist/layout-editor.html`. Open that file in a browser: there is no server to start.

| System | Open the page |
|---|---|
| Windows | `start dist\layout-editor.html` |
| macOS | `open dist/layout-editor.html` |
| Linux | `xdg-open dist/layout-editor.html` |

After a change in `src`, build again and reload the page. To build on every save, leave this running:

```
node --watch-path=src build.js
```

## Test

```
node --test test/core.test.js
```

This tests the plan logic. A second test drives the built page in Chrome. It needs Python, and `pip install playwright` once.

```
python test/browser_test.py
```

Add a folder name, such as `screenshots`, to keep pictures of each step. This test uses the clipboard.

To test with plans of your own, put them in a folder `docs/samples` next to the folder of this repository. The tests work without them. `node test/make-all-types.js FILE` writes a plan with every element type.

## Files

| Path | What it has |
|---|---|
| `src` | `core.js` reads, checks and edits plans. `ui.js` is the interface. `example-station.xml` is the example plan |
| `dist` | The built page |
| `test` | Tests, and the scripts that write the example and a plan with every type |

## Licence

GPL-3.0-or-later. See `LICENSE`. If you share a changed version, you must share its source under the same licence.

### Credits

The symbols are redrawn after the ones in Rocrail's open source release of December 2014, and much of what this editor knows about the file format comes from its source code. Rocrail is Copyright (C) 2002-2014 Rob Versluis, Rocrail.net, and that release is under the GNU GPL, version 2 or later. The drawings were changed for this editor in 2026. No files from Rocrail are included, and nothing was taken from later versions except names and sizes of symbols.

## Support

<a href="https://buymeacoffee.com/tggm"><img src="https://www.buymeacoffee.com/assets/img/custom_images/orange_img.png" alt="Buy me a coffee" width="174" height="41"></a>

ETH / ERC20: 0x0165C7afd359B85a6F7f1D22d6EC7FB183f3b446
