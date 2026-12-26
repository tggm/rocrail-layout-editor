// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Starts the interface and connects its parts.
import { state, dropDeleted, onChange, onLanguage } from './state.js';
import { ownSymbols } from './symbols/own.js';
import { applyTexts, startLanguage } from './components/language.js';
import { startTooltips } from './components/tooltips.js';
import { hideToast } from './components/toast.js';
import { renderUndo, startUndo } from './components/undo.js';
import { hideColours, renderColours, startColours } from './components/colours.js';
import { closeMenu, startMenu } from './components/menu.js';
import { renderChecks, startChecks } from './components/checks.js';
import { renderFind, startFind } from './components/find.js';
import { keepLevel, startLevels } from './components/levels.js';
import { drawPalette, startPalette } from './components/palette.js';
import { useSymbols, startOwnSymbols } from './components/own-symbols.js';
import { startSelectionBar } from './components/selection-bar.js';
import { startViewBar, restoreView } from './components/view-bar.js';
import { startAbout } from './dialogs/about.js';
import { startClosing } from './dialogs/closing.js';
import { startLevelName } from './dialogs/level-name.js';
import { openProperties, startProperties } from './dialogs/properties.js';
import { draw, select, showLit, toggleLit } from './views/plan/canvas.js';
import { fit, zoomBy } from './views/plan/zoom.js';
import { setTool, pickPiece, dropPiece, turn } from './views/plan/placing.js';
import { setLevel, showElements, goTo } from './views/plan/show.js';
import { startMouse } from './views/plan/mouse.js';
import { startKeyboard } from './views/plan/keyboard.js';
import { redrawTables, startTables, updateTables } from './views/tables/table.js';
import { startTableKeyboard } from './views/tables/keyboard.js';
import { planChanged, showView, startViewSwitch } from './views/view-switch.js';
import { renderFile, startFiles } from './files.js';

// The order matters: a later part can need an earlier one, and listeners are called in the order they were added.
startLanguage();
startMouse();
startMenu();
startKeyboard();
startPalette({ pickPiece });
startOwnSymbols({ dropPiece });
startProperties();
startTooltips();
startAbout();
startClosing();
startChecks({ showElements });
startFind({ goTo });
startLevels({ setLevel });
startLevelName({ setLevel });
startColours();
startFiles();
startUndo();
startSelectionBar({ openProperties, turn, select });
startViewBar({ zoomBy, fit, showLit, toggleLit });
startTables({
  showOnPlan: (i) => {
    showView('plan');
    if (state.view === 'plan') showElements([i]);
  },
});
startTableKeyboard();
startViewSwitch({ renderPlan });

// ---------- what follows a change ----------
// The parts of the plan view. While the tables are shown they wait until the plan is shown again
function renderPlan() {
  // Before drawing, because it can show another level
  keepLevel();
  // Before drawing, which also shows how many elements are selected
  dropDeleted();
  renderColours();
  draw();
  renderChecks();
  renderFind();
}
// The order matters: the functions are called from top to bottom.
// After every change to the plan
// A message about the change itself comes after this
onChange(hideToast);
onChange(closeMenu);
onChange(planChanged);
onChange(updateTables);
onChange(renderUndo);
onChange(renderFile);
// After the language has changed
onLanguage(hideToast);
onLanguage(hideColours);
onLanguage(closeMenu);
onLanguage(applyTexts);
onLanguage(() => setTool(null));
onLanguage(drawPalette);
onLanguage(redrawTables);
// With an open plan, this also draws everything that depends on the plan again
onLanguage(() => useSymbols(ownSymbols()));
// Without a plan, only the file name and the title are left
onLanguage(() => {
  if (!state.plan) renderFile();
});

// ---------- start ----------
setTool(null);
renderFile();
restoreView();
