# Change log

## 0.4.1

### Fixed

- Undo after a download counts as a change again. Before, the editor could close the plan without asking, although it was no longer the same as your file.
- **Fit** keeps the whole plan clear of the buttons below it and of the panel of the selection.
- The arrow keys move the selection again after you click a button, such as **Undo** or **EN / DE**.
- The right-click menu closes when you press another key, such as Delete. Before, it stayed open for elements that were gone.
- Messages no longer cover the buttons below the plan, and they go away at the next change or when you open another file.
- The colour panel shows the right colour after **Undo** and **Redo**.
- **Ctrl + A**, or selecting from **Checks**, puts away the piece you were placing.

## 0.4.0

### Added

- The editor is also in **German**. It follows the language of your browser. The **EN / DE** buttons at the top change it at any time, and your choice is remembered.

### Fixed

- The plan no longer jumps down at the first change in a window about 1280 pixels wide. The note "not downloaded yet" is now below the file name.

## 0.3.1

### Added

- **Light up Block ID**, a button below the plan. Select a block or sensor, and it lights up in yellow together with every element that has it as Block ID. The number of elements is shown, also those on other levels.
- Select a piece of track or a turnout instead to light up the block or sensor its Block ID names, and the rest of that section.

### Changed

- **Show IDs**, **Track too** and **Light up Block ID** explain what they do when you point at them.
- The background has five colours to choose from. The box for any other colour is gone.

## 0.3.0

### Added

- **Levels** have tabs above the plan. Click a tab to see and edit that level.
- **New level** adds a level, up to ten in a plan.
- **Rename** changes the name of the level you are on.
- **Delete** removes the level you are on. It must be empty, and a plan always keeps at least one level.
- You can undo all of these, and they are listed in **Changes**.

### Changed

- The tabs replace the Level list below the plan.

### Fixed

- A level without a number in the file is now read as level 0, as in Rocview.

## 0.2.0

### Added

- Checks lists the routes that use something that does not exist, such as a turnout you deleted. Correct them in Rocview.
- A **Change log** button next to **About**, with the changes in each version.

### Fixed

- A piece placed on track now keeps its Route IDs. Before, they were lost.

### Changed

- The help text of Block ID says what it does: the element lights up red when that block or sensor is occupied.
- The README explains Block ID and routes better.

## 0.1.0

- First public version.
