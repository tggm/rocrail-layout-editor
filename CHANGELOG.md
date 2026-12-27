# Change log

## 0.5.1

### Added

- **Routes**, a new table: every route with its two blocks, what it switches, whether Rocrail made it, and what is missing on the plan. Click a block or a turnout to see it there. You cannot change routes here.
- Paste cells from a spreadsheet into a table with **Ctrl + V**. If one value is wrong, nothing is pasted, and a message says which one. Copy the column names too, and each value finds its own row and column, in any order.
- Number addresses in the table of sensors: select several rows, click the address of the first one, type a number and choose **Number the rows**.
- **Save as CSV** writes the rows that are shown, with all columns, to a file for a spreadsheet.
- **Only differences** hides the columns that have the same value in every row.
- **A larger example plan:** a station, a main line, a goods yard, an engine depot, a small town and a hidden yard on a second level, with routes, signals and addresses.
- **Options**, a new tab for blocks: mainline, half automatic, BBT, free the previous block on enter, center train, BiDi locomotives and ghost trains.
- **All fields**, a new tab for blocks: everything else that your file has for them, with a search by field name. It is only for reading.

### Changed

- The bars, buttons and panels are smaller, so that more of the plan fits in the window.

### Fixed

- Changing a description with several lines in **Properties** keeps the line breaks. Before, they were lost.

## 0.5.0

### Added

- **Tables**, a button above the plan, shows all blocks and all sensors in two tables. **Plan** goes back to the drawing.
- Change a value directly in its cell. Block ID, signals, speeds and the other choices have lists to choose from.
- Change many blocks or sensors at once: select their rows with the boxes at the left, then change one of them. One **Undo** takes it all back.
- Sort a table by clicking the name of a column, and use **Filter** to see only the rows with a certain text.
- Set the train type, commuter trains, platform, waiting times, speeds and signals of a block. They are in the tabs of the table of blocks.
- See the sensors and the sensor events of every block, and click one to find it on the plan.
- Click an ID in a table to see that element on the plan.
- Values that differ from Rocrail's default are bold, values that do not count at the moment are grey, and two sensors with the same address are marked in red.

### Changed

- The editor has a name of its own: **RocTiles**. The address, the file and everything the browser remembers stay the same.
- **Changes** shows choices by name, as in Properties: **Main** instead of `main`, for the kind of a signal.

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
