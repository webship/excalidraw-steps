<p align="center"><img src="https://raw.githubusercontent.com/webship/excalidraw-steps/2.0.x/assets/logo.svg" alt="Excalidraw logo" width="96"></p>

# excalidraw-steps

[![Test](https://github.com/webship/excalidraw-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/excalidraw-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/excalidraw-steps) · [GitHub](https://github.com/webship/excalidraw-steps) · [Issues](https://github.com/webship/excalidraw-steps/issues) · [Releases](https://github.com/webship/excalidraw-steps/releases) · [Docs](https://webship.co/docs/webship-js/2.0.x/excalidraw-step-definitions) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for the open-source whiteboard [Excalidraw](https://github.com/excalidraw/excalidraw), with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js.

The whiteboard is one canvas: no form field, no link, nothing webship-js's own steps can read. This pack draws on it
with the pointer and the keys, as a person does, and reads back the drawing the app keeps in the browser:

- **the board**: open it, reload it, count the elements on the canvas (all of them, or of one kind), read its texts,
  the main menu ("the board menu") and its dialogs, reset the canvas;
- **drawing**: rectangles, diamonds, ellipses, arrows, lines and free-hand strokes, at the next free place or at given
  coordinates; a text; a label on a shape; an arrow that connects two shapes;
- **selecting**: a shape, a text, several, everything, nothing; delete (the key, or the side panel's action), duplicate,
  drag the selection, where an element is;
- **undo and redo**: the buttons or the keys, once or several times, and whether there is something to undo or redo;
- **the look**: the side panel's choices for the selection ("Stroke style", "Stroke width", "Sloppiness", "Edges"…),
  zoom in, out and back, the lock that keeps a tool on, the eraser;
- **files**: export a PNG or an SVG image as a download (with "Background", "Dark mode" or "Embed scene" on or off),
  what the image shows and whether it carries the drawing, save the drawing to a file and count what it holds, open a
  drawing file (on an empty board, over a drawing, and a file the app refuses).

No step phrase names the whiteboard or its maker, and none is shared with webship-js or any other published pack. A
scenario reads `When I draw a rectangle`, `And I label the rectangle "Start"`, `And I connect the rectangle to the
ellipse with an arrow`, `Then the canvas should hold 4 elements`.

CI proves the pack on two lanes, on every push and pull request: a DDEV project on the runner (Node.js 24), and the
official image on the runner with Docker alone (Node.js 26). Each lane runs the whole suite twice, then the assertions
that must fail. The site is the whiteboard's official build, with no collaboration server, made self-contained: see
[The test site](#the-test-site) and [`.github/workflows/test.yml`](.github/workflows/test.yml).

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, and Node.js 24 or later with npm. The whiteboard runs in
DDEV's web container.

**1. The site.** The pack's own build script (the one CI runs) takes the whiteboard's official build out of its image
(`excalidraw/excalidraw`, about 95 MB), makes it self-contained, and serves it from a generic DDEV project with no
database. It takes a few minutes, most of it the image download.

```bash
git clone https://github.com/webship/excalidraw-steps.git
SITE_DIR="$PWD/excalidraw-site" excalidraw-steps/.github/scripts/build-ddev-site.sh
```

The whiteboard answers at `https://excalidrawsteps.ddev.site`.

Without DDEV, `excalidraw-steps/.github/scripts/start-standalone.sh` runs the official image itself with the same build
on `http://127.0.0.1:18095` (`start-standalone.sh stop` stops it).

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its whiteboard
plugin builds the same site instead, in a sites folder of the workspace: `dev/` here, the one `--with-needs` adds to a
new workspace; `test/`, `sandboxes/` and `demos/` work the same.

```bash
bash core/scripts/plugins.sh --require excalidraw --with-needs
bash core/scripts/plugins.sh --activate excalidraw --with-needs
bash core/scripts/plugins.sh --install excalidraw
bash dev/cmd-excalidraw-project.sh excalidrawsite --install
```

That site answers at `https://excalidrawsite.ddev.site`.

**2. A test project.**

```bash
mkdir whiteboard-tests && cd whiteboard-tests
npm init -y
npm install --save-dev webship-js @webship-js/excalidraw-steps
npx init-webship-js
```

`npx init-webship-js` writes `cucumber.js`, `playwright.config.ts`, the `tests/` folders with a first feature and the
`npm test` scripts, and installs Chromium. npm may run it already when it installs webship-js; a second run changes
nothing.

**3. `cucumber.js`.** Replace the file with the wiring of the pack:

- the step files of webship-js and of the pack;
- the tags that keep the assertions that must fail out of a normal run;
- the address of the site and the `whiteboard` settings;
- the app's dialogs for webship-js's modal steps, and a line Chromium logs that is not the app's fault.

The first lines are the starter's own: a feature named on the command line runs alone.

```javascript
const OPTIONS_WITH_A_VALUE = new Set([
  '-c', '--config', '-f', '--format', '--format-options', '--i18n-keywords',
  '-i', '--import', '-l', '--loader', '--language', '--name', '--order',
  '-p', '--profile', '--parallel', '--plugin', '--plugin-options',
  '-r', '--require', '--require-module', '--retry', '--retry-tag-filter',
  '--shard', '-t', '--tags', '--world-parameters',
]);

function commandLinePaths() {
  if (!/cucumber(-js|\.js)?$/.test(String(process.argv[1] || ''))) return [];
  const args = process.argv.slice(2);
  const paths = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i].startsWith('-')) {
      if (OPTIONS_WITH_A_VALUE.has(args[i])) i += 1;
    } else {
      paths.push(args[i]);
    }
  }
  return paths;
}

const launchUrl = (process.env.LAUNCH_URL || 'https://excalidrawsteps.ddev.site').replace(/\/+$/, '');

module.exports = {
  default: {
    requireModule: ['tsx/cjs'],
    require: [
      'node_modules/webship-js/tests/step-definitions/**/*.js',
      'node_modules/@webship-js/excalidraw-steps/tests/step-definitions/**/*.js',
      'tests/step-definitions/**/*.js',
    ],
    paths: commandLinePaths().length ? [] : ['tests/features/**/*.feature'],
    // Work in progress and the assertions that must fail stay out of a normal run.
    tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
    format: ['@cucumber/pretty-formatter', 'json:tests/reports/cucumber_report.json'],
    worldParameters: {
      launchUrl,
      // The whiteboard: its path on the site, how long a step waits for the app (seconds), and how files come and
      // go in Chromium ("download": as downloads and through the file chooser).
      whiteboard: { path: '/', wait: 20, fileAccess: 'download' },
      // The waits webship-js adds around each page, scenario and step (milliseconds).
      minWaitTime: { page: 3000, before_scenario: 0, after_scenario: 0, before_step: 0, after_step: 0 },
      // A line Chromium logs for the app's own unload listener, not the app's fault.
      javascript: { mode: 'warn', levels: ['error'], ignore: 'Permissions policy violation: unload is not allowed' },
      // The app's dialogs, for webship-js's modal steps (the side panel holds other role="dialog" nodes).
      selectors: { css: { modal: '[role="dialog"].Modal' } },
      // The whiteboard has no accounts: nobody signs in.
    },
  },
};
```

On a whiteboard of your own (a site that embeds it at `/board`, for example), set `whiteboard.path` to where it is.

**4. A first feature**, `tests/features/first-run.feature`:

```gherkin
Feature: First run
  Scenario: Draw, label and connect two shapes
    Given I am on the whiteboard
    When I draw a rectangle
    And I label the rectangle "Idea"
    And I draw an ellipse
    And I connect the rectangle to the ellipse with an arrow
    Then the canvas should hold 4 elements
    And an arrow should connect the rectangle to the ellipse

  Scenario: Undo a delete, then export an image
    Given I am on the whiteboard
    When I draw a diamond
    And I select the diamond
    And I delete the selection
    Then the canvas should be empty
    When I undo
    Then the canvas should hold 1 diamond
    When I export the drawing as SVG
    Then the saved file should be an SVG image
```

**5. Run it.** Set `LAUNCH_URL` to the address of the site: `https://excalidrawsteps.ddev.site` for the build script's
site, `https://excalidrawsite.ddev.site` for the Workspace's, `http://127.0.0.1:18095` for the standalone one.

```bash
LAUNCH_URL=https://excalidrawsteps.ddev.site npm test
```

A green first run prints every step, then the summary (the starter feature of `npx init-webship-js` and the two
scenarios above, passed) and the HTML report it wrote:

```
3 scenarios (3 passed)
18 steps (18 passed)
```

From there, copy the features of [`tests/features/`](tests/features/). They also ship in the package, under
`node_modules/@webship-js/excalidraw-steps/tests/features/`, with the two files they open (`tests/assets/`, found there
when the project has none of its own), and together they use every step of the pack. They run on the build script's
site, the standalone one and the Workspace's as they are.

### What the suite tests

The features of this repository run every step of the pack against the whiteboard, twice in a row in CI on every
change, then the assertions that must fail:

- **`board.feature`**: the board opens empty with the Selection tool on; the menu's file and canvas items; resetting the
  canvas asks first, Cancel keeps the drawing and Confirm clears it; the drawing comes back after a reload.
- **`drawing.feature`**: a rectangle, an ellipse and an arrow; a diamond, a line and a free-hand stroke; a shape at
  given coordinates; a tool picked from the toolbar; a text; labelled shapes connected with an arrow.
- **`selecting.feature`**: select and delete with the key; the side panel's "Delete"; several, everything and nothing
  selected; duplicate and drag; delete everything.
- **`history.feature`**: undo and redo with the buttons; undo a delete with the keys; several undos, then redos.
- **`style.feature`**: a dashed stroke and sharp edges; zoom in, out and back; the lock that keeps a tool on, and the
  eraser.
- **`files.feature`**: PNG and SVG exports (their kind, their name, their texts); a PNG that carries the drawing; a
  saved drawing file and what it holds; a drawing file opened on an empty board and over a drawing; a file the app
  refuses.

Not tested:

- live collaboration (the image runs with no collaboration server) and shareable links (they upload the drawing);
- the library, images, frames, the laser pointer, the command palette, the search, the AI features;
- the colour pickers, fonts and the copy to the clipboard;
- other browsers than Chromium (the file steps are written for Chromium; see [Settings](#settings)).

## Requirements

- Node.js 24 or later
- A webship-js 2.0 test project (webship-js 2.0.21 or later)
- A site that serves the whiteboard (proven on the official image of May 2026, the release after 0.18.1), and Chromium

## Install

```bash
npm install --save-dev webship-js @webship-js/excalidraw-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, and the `whiteboard` setting, as in
[From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-excalidraw`](https://webship.co/docs/webship-workspace/1.0.x/plugins/excalidraw) plugin builds
the site and wires this pack into its tests: see [its Install section](https://github.com/webship/workspace-excalidraw#install).

## What is included

| File | Covers |
| --- | --- |
| `excalidraw-board.steps.js` | The board: opened, reloaded, ready; the elements on the canvas, by kind, its texts, empty; the board menu, its items; the dialogs, what they say, their buttons, closing them; resetting the canvas. |
| `excalidraw-draw.steps.js` | Tools: picked, active. Drawing each shape at the next free place or at coordinates, a free-hand stroke, a text, a label, an arrow that connects two shapes. |
| `excalidraw-select.steps.js` | Selecting a shape, a text, several, everything, nothing; what is selected; delete; the side panel's actions; dragging the selection; where an element is; undo and redo. |
| `excalidraw-style.steps.js` | The side panel's choices for the selection; zoom; the lock of the toolbar; the eraser. |
| `excalidraw-files.steps.js` | Export as PNG or SVG and the dialog's switches; the saved file's kind, texts and embedded drawing; save the drawing to a file and count what it holds; open a drawing file. |
| `excalidraw-defaults.js` | Leaves the browser's file pickers out of the pages the suite opens (the `fileAccess` setting) and starts each scenario's free places afresh. It registers no step. |
| `excalidraw-helpers.js` | Shared plumbing: the drawing the app keeps, where an element is on the screen, the next free place, the toolbar, the menu and the dialogs, downloads. It registers no step. |

The downloaded file is webship-js's too: `the downloaded file name should contain ".png"` and the other download steps of
webship-js read the file the last export or save made.

## How the steps find things and wait

- **The drawing the app keeps.** The app keeps the drawing in the browser's local storage a moment after each change.
  A step waits until that drawing says what it must (an element more, a text, a selection, a change undone), so no step
  sleeps; the checks read it too, and fail with what the canvas holds.
- **The pointer and the keys, as a person.** A shape is drawn by a drag with its tool; a text by a click and typing;
  a label by a double click on the shape; an arrow that connects two shapes from the edge of one to the edge of the
  other (the app binds it to both). A step picks an element where a person would: the edge of a shape, the middle of
  a line, the middle of a text.
- **Free places.** A shape drawn without coordinates goes to the next free place of a grid right of the side panel, so
  the shapes of a scenario never overlap. Coordinates are the drawing's own (the top left corner of the canvas is 0, 0
  at 100 %).
- **Kinds by their names.** rectangle, diamond, ellipse, arrow, line, text (or "text element"), drawing (a free-hand
  stroke), image, frame. "The rectangle" is the last one drawn; a text is named by what it reads.
- **Files.** Exports and saves are downloads (webship-js keeps the last one); a drawing file goes in through the file
  chooser. A relative path is read from the project's `tests/assets/`, then from the project, then from this pack.
- **Failures say what was found, with a hint.** `The canvas should hold 2 elements, but it holds 1. Found: rectangle.
  Hint: deleted elements do not count…`; `The side panel has no "Lock" action. Found: "Duplicate", "Delete", …`.

## Settings

`worldParameters.whiteboard` in `cucumber.js`:

| Key | Default | What it does |
| --- | --- | --- |
| `path` | `WHITEBOARD_PATH`, else `/` | Where the site serves the whiteboard. |
| `wait` | `WHITEBOARD_WAIT` (the pack's `cucumber.js` sets 20) | How long a step waits for the app (seconds). Keep it below webship-js's 45 s step timeout. Left unset, a step waits webship-js's own `worldParameters.timeouts` (`step`, and `page` for the board to load; `WEBSHIP_WAIT_STEP`, `WEBSHIP_WAIT_PAGE`). |
| `fileAccess` | `WHITEBOARD_FILE_ACCESS`, else `download` | In Chromium the app saves and opens files through the browser's file pickers, which a test cannot answer. `download` leaves those pickers out of the pages the suite opens, so the app falls back to downloads and the file chooser, as it does in Firefox. `native` keeps them (the file steps then cannot run). |

## Accounts

None. The whiteboard has no accounts and nobody signs in; `worldParameters.users` is not used. Each scenario starts in
a new browser, so its canvas starts empty.

## The test site

The site is the whiteboard's official build, taken out of its official image (`excalidraw/excalidraw:latest`, nginx,
the build in `/usr/share/nginx/html`) by `site/fetch-build.sh <folder>`. The image runs with no collaboration server:
the board works on its own, live collaboration and shareable links do not.

The official build reaches out of the machine: its fonts come from a public CDN and it loads a web analytics script.
`site/localize-build.js <folder>` makes it self-contained: the font addresses point at the build's own copies, the
analytics script is removed, and the four weights of one font the build does not ship are copied from its regular
weight. The browser then asks nothing of any other host (CI checks the served page). Both scripts ship in the package.

The build script (`.github/scripts/build-ddev-site.sh`) puts the build in `SITE_DIR/public` and serves it from a
generic DDEV project with no database (`excalidrawsteps`, nginx), with the web container capped at 512 MB
(`MEMORY_LIMIT`). `COUNTS_ONLY=1` prints the number of files of the site, the checksums of its page and manifest and
the front page's status (CI compares them before and after the runs: the suite changes nothing on the server).
`start-standalone.sh` runs the official image on `127.0.0.1:18095` with the build mounted read-only, capped at 256 MB;
`WHITEBOARD_IMAGE` and `APP_PORT` change the image and the port.

## Steps

### `excalidraw-board.steps.js` (14)

- `I am on the whiteboard`, `I go to the whiteboard`: opens the whiteboard (worldParameters.whiteboard.path on the launch URL, "/" by default) and waits until its toolbar and canvas are there. Each scenario starts in a new browser, so the canvas starts empty.  
- `I reload the whiteboard`, `we reload the whiteboard`: loads the whiteboard again, as a person does with the reload button: the drawing comes back from what the app keeps in the browser.  
- `the whiteboard should be ready`: checks that the whiteboard is shown: its toolbar and its canvas.  
- `the canvas should hold 3 elements`, `the canvas should hold 1 element`: checks how many elements the canvas holds (every kind together; the deleted ones do not count). It waits until the scene the app keeps says so, and fails with what the canvas holds.  
- `the canvas should hold 1 rectangle`, `the canvas should hold 2 ellipses`: checks how many elements of one kind the canvas holds: rectangles, diamonds, ellipses, arrows, lines, texts (or "text elements"), drawings (free-hand), images, frames.  
- `the canvas should be empty`: checks that the canvas holds nothing (or nothing any more: deleted elements do not count).  
- `the canvas should show the text "Plan for the week"`, `the canvas should not show the text "Draft"`: checks that a text element (or the label of a shape) on the canvas reads a text, letter case and white space aside; or that none does.  
- `I open the board menu`, `we open the board menu`: opens the main menu (the button at the top left) and waits for its items.  
- `I choose "Export image..." in the board menu`, `I choose "Reset the canvas" in the board menu`: chooses an item of the main menu by the text a person reads, opening the menu first ("Open", "Save to...", "Export image...", "Reset the canvas", "Help", "Find on canvas"…). A trailing "..." may be left out.  
- `the board menu should offer "Export image..."`, `the board menu should offer "Reset the canvas"`: checks that the main menu offers an item (or does not), opening the menu first.  
- `I reset the canvas`, `we reset the canvas`: clears the canvas through the main menu ("Reset the canvas", then "Confirm" in the "Clear canvas" dialog) and waits until the canvas is empty.  
- `the "Clear canvas" board dialog should be open`, `the "Export image" board dialog should be open`: checks that a dialog of the app is open, by its title ("Clear canvas", "Export image", "Save to...", "Load from file", "Error"…), or that none with that title is.  
- `the board dialog should say "This will clear the whole canvas"`, `the board dialog should say "invalid file"`: checks that the open dialog of the app says a text (a part of what it reads).  
- `I press "Cancel" in the board dialog`, `I press "Confirm" in the board dialog`: presses a button of the open dialog of the app, by its name ("Confirm", "Cancel", "Load from file"…), or closes the dialog: with its close button where it has one, else with a click outside it, as a person does.  

### `excalidraw-draw.steps.js` (10)

- `I pick the "Rectangle" tool`, `I pick the "Arrow" tool`: picks a tool of the toolbar by the name it shows ("Selection", "Hand", "Rectangle", "Diamond", "Ellipse", "Arrow", "Line", "Draw", "Text", "Insert image", "Eraser") and waits until it is on.  
- `the "Selection" tool should be active`, `the "Rectangle" tool should be active`: checks which tool of the toolbar is on.  
- `I draw a rectangle`, `I draw an ellipse`: draws a shape, an arrow or a line with its tool at the next free place of the canvas, and waits until the canvas holds it. After drawing, the toolbar goes back to the Selection tool, as the app does.  
- `I draw a rectangle from 400, 200 to 560, 300`, `I draw an arrow from 400, 400 to 700, 400`: draws a shape, an arrow or a line between two points of the canvas (pixels from its top left corner), and waits until the canvas holds it.  
- `I draw a free-hand stroke`, `we draw a free-hand stroke`: draws a free-hand stroke with the Draw tool at the next free place of the canvas.  
- `I connect the rectangle to the ellipse with an arrow`, `I connect the ellipse to the diamond with an arrow`: draws an arrow from one shape to another (the last of each kind on the canvas, or a shape with a text label: "the rectangle "Start""), from edge to edge, so the app binds the arrow to both; waits until the arrow is bound.  
- `an arrow should connect the rectangle to the ellipse`, `an arrow should connect the ellipse to the diamond`: checks that an arrow on the canvas starts at one shape and ends at another (it is bound to both).  
- `I add the text "Plan for the week"`, `I add the text "Start" at 400, 250`: adds a text with the Text tool at the next free place of the canvas (or at a point of it: pixels from its top left corner), and waits until the canvas shows it.  
- `I label the rectangle "Start"`, `I label the ellipse "Finish"`: gives a shape a text label (a double click in the shape opens its text box), and waits until the canvas shows it. The shape is the last of its kind on the canvas.  
- `the rectangle should be labelled "Start"`, `the ellipse should be labelled "Finish"`: checks that a shape on the canvas carries a text label.  

### `excalidraw-select.steps.js` (13)

- `I select the rectangle`, `I select the arrow`: selects an element by clicking it with the Selection tool: the last of its kind on the canvas. "Also" adds it to the selection (Shift and click).  
- `I select the text "Plan for the week"`, `I also select the text "Start"`: selects a text element (or a shape's label) by the text it reads. "Also" adds it to the selection.  
- `I select everything`, `we select everything`: selects every element of the canvas with the keyboard (Control+A, or Meta+A on a Mac), and waits until they are all selected.  
- `I select nothing`, `we select nothing`: clears the selection with Escape, as a person does, and waits until nothing is selected.  
- `2 elements should be selected`, `1 element should be selected`: checks how many elements are selected (a label counts with its shape: it is not counted on its own), or that nothing is.  
- `the rectangle should be selected`, `the arrow should be selected`: checks that an element of a kind (or a text) is among the selected ones.  
- `I delete the selection`, `we delete the selection`: deletes what is selected with the Delete key, and waits until it is gone from the canvas.  
- `I use the "Duplicate" action`, `I use the "Delete" action`: uses an action of the side panel on the selection, by the name it shows ("Delete", "Duplicate", "Group selection", "Ungroup selection"…). Delete and Duplicate wait until the canvas holds fewer or more elements.  
- `I drag the selection 50 pixels right`, `I drag the selection 40 pixels down`: moves the selection by dragging it with the pointer, as a person does: from where its first element is picked, a number of pixels on the screen left, right, up or down; waits until it has moved.  
- `the rectangle should be at 300, 200`, `the ellipse should be at 520, 160`: checks where the last element of a kind is on the canvas: the position of its top left corner in the drawing's own pixels (what the app shows as X and Y), rounded.  
- `I undo`, `I undo 2 times`: undoes the last change with the "Undo" button (or with the keyboard: Control+Z), once or a number of times, and waits until the canvas has changed back.  
- `I redo`, `I redo 2 times`: redoes what was undone with the "Redo" button (or with the keyboard: Control+Shift+Z), once or a number of times, and waits until the canvas has changed again.  
- `I should be able to undo`, `I should not be able to redo`: checks whether there is something to undo or to redo: the "Undo" or "Redo" button is enabled or disabled.  

### `excalidraw-style.steps.js` (6)

- `I set the "Stroke style" of the selection to "Dashed"`, `I set the "Stroke width" of the selection to "Extra bold"`: chooses an option of a group of the side panel for the selection ("Dashed" for "Stroke style", "Bold" for "Stroke width", "Architect" for "Sloppiness", "Sharp" for "Edges"…), by the name its tooltip shows, and waits until it is chosen.  
- `the "Stroke style" of the selection should be "Dashed"`, `the "Stroke width" of the selection should be "Bold"`: checks which option of a group of the side panel is chosen for the selection.  
- `I zoom in`, `I zoom out`: zooms the board in or out, or back to 100%, with the zoom buttons at the bottom left, and waits until the zoom shown has changed.  
- `the zoom should be 100%`, `the zoom should be 110%`: checks the zoom the board shows (on its "Reset zoom" button).  
- `I keep the tool after drawing`, `I stop keeping the tool after drawing`: turns the lock of the toolbar on or off: with it on, the tool picked stays on after drawing, so several shapes are drawn one after the other.  
- `I erase the rectangle`, `I erase the arrow`: erases an element with the Eraser tool: the last of its kind on the canvas, or a text by what it reads; waits until it is gone.  

### `excalidraw-files.steps.js` (7)

- `I export the drawing as PNG`, `I export the drawing as SVG`: exports the drawing as a PNG or an SVG image through "Export image..." in the board menu, and waits for the file. The whole drawing is exported ("Only selected" is turned off when something is selected), with the dialog's other switches as they are, or with one of "Background", "Dark mode", "Embed scene" or "Only selected" turned on or off first. The dialog stays open, as in the app; close it with "I close the board dialog".  
- `the saved file should be a PNG image`, `the saved file should be an SVG image`: checks the kind of the last file the drawing was exported or saved to: "PNG", "SVG" or "drawing" (a drawing file the app opens again), read from its content.  
- `the exported image should show the text "Plan for the week"`, `the exported image should not show the text "Draft"`: checks that the last exported SVG image shows a text of the drawing (or does not): the text is in the image as text, which a person can search and a screen reader can read.  
- `the exported image should carry the drawing`, `the exported image should not carry the drawing`: checks that the last exported image carries the drawing itself ("Embed scene" on), so the app can open the image again as a drawing; or that it does not.  
- `I save the drawing to a file`, `we save the drawing to a file`: saves the drawing to a drawing file ("Save to..." in the board menu, then "Save to file"), and waits for the file.  
- `the saved drawing should hold 3 elements`, `the saved drawing should hold 1 rectangle`: checks how many elements the last saved drawing file holds (deleted ones left out), every kind together or of one kind.  
- `I open the drawing file "weekly-plan.json"`, `I open the drawing file "tests/assets/flow.json"`: opens a drawing file through "Open" in the board menu and the browser's file chooser. The file is found in the project's tests/assets/ folder, the project root or this pack (webship-js's asset lookup). When the canvas holds a drawing, the app first asks in its "Load from file" dialog; this step answers "Load from file", as a person who opens a file means to. A file that is a drawing replaces the canvas; for one that is not, the app shows its "Error" dialog (check it with the dialog steps).  

## Phrases shared with other packs

None. Every example and feature step of this pack was checked against the step definitions of webship-js 2.0.21 and of
the 109 other step packs on npm (December 2026), both ways: no phrase of one matches a definition of the other. The
menu and dialog steps say "the board menu" and "the board dialog", and the side panel's steps "of the selection", so they
never meet the menu, dialog and option steps of the CMS packs.

## The app's own tests and this pack

The whiteboard has no browser suite of its own: it tests itself with Vitest and a simulated DOM
(`packages/excalidraw/tests`, MIT, read at its commit of 2026-12-18, nothing copied). Those tests drive the same
flows through the same marks, which the steps rely on:

| The app's own tests | In this pack |
| --- | --- |
| `dragCreate.test.tsx`: a tool, a drag on the interactive canvas | drawing each shape |
| `tool.test.tsx`, `[data-testid="toolbar-<tool>"]` | picking a tool, the active tool |
| `selection.test.tsx`, `history.test.tsx`: `button-undo`, `button-redo` | selecting, undo and redo |
| `export.test.tsx`: the embedded drawing in a PNG or an SVG | `the exported image should carry the drawing` |
| `[data-testid="main-menu-trigger"]`, `load-button`, `json-export-button`, `image-export-button`, `clear-canvas-button` | the board menu |

## Testing this package

```bash
npm ci
npm run test:examples    # every step's JSDoc examples match it and nothing else; every feature step resolves; no platform name
npm run test:paths       # a feature named on the command line runs alone
npx cucumber-js --dry-run
SITE_DIR="$PWD/../excalidraw-site" .github/scripts/build-ddev-site.sh
npx cucumber-js          # the whole suite
npm run test:must-fail   # the assertions that must fail, each with its message and a hint
.github/scripts/start-standalone.sh
LAUNCH_URL=http://127.0.0.1:18095 npx cucumber-js
.github/scripts/start-standalone.sh stop
```

## How the steps were written

Every step was written from a round of manual testing in the browser first: each tool, texts and labels, arrows bound
to shapes, the side panel, the menu and each dialog, the exports and the saved file, opening good and bad files, undo
and redo, a reload. That round found what the steps must know:

- the toolbar's tool buttons are covered by their icons: a person clicks the icon, so the steps click the tool's label;
- the app goes back to the Selection tool after each shape, unless the lock is on;
- the history keeps changes of the selection too: an undo may only change what is selected;
- a second click on a selected text opens its text box;
- in Chromium, saving and opening go through the browser's file pickers; without them, the app downloads and uses the
  file chooser;
- the "Export image" dialog has no close button (a click outside closes it), and "Only selected" is on when something is
  selected;
- the app keeps deleted elements in its drawing and in saved files, marked deleted;
- the official image loads its fonts from a CDN and a web analytics script (see [The test site](#the-test-site)).

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## License

MIT, see [LICENSE](LICENSE).

## Logo

The logo in this README is the Excalidraw mark from [Simple Icons](https://simpleicons.org) 16.37.0 (CC0-1.0), filled
with the brand colour the set lists (`#6965DB`). The Excalidraw name and logo belong to their owner; this pack is not
affiliated with or endorsed by them.
