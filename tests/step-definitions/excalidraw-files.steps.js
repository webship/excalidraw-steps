'use strict';

// Files: exporting the drawing as a PNG or an SVG image, saving it to a drawing file, and opening a drawing file.
// The app hands its files to the browser as downloads and takes them from the browser's file chooser (see
// excalidraw-defaults.js: in Chromium the file pickers of the File System Access API are set aside, as Firefox and
// WebKit have none). A saved or exported file is kept where the webship-js file steps read it, so "the downloaded
// file name should contain …" works after these steps too.

const fs = require('fs');
const { When, Then } = require('@cucumber/cucumber');
const { setChecked } = require('webship-js/tests/step-definitions/webship');
const h = require('./excalidraw-helpers');

/** The switches of the "Export image" dialog a step can set, by the name they show. */
const EXPORT_SWITCHES = ['Only selected', 'Background', 'Dark mode', 'Embed scene'];

/** Opens the "Export image" dialog through the main menu and returns it. */
async function openExport(world) {
  await h.chooseInMainMenu(world, 'Export image...');
  return h.waitForDialog(world, 'Export image');
}

/** Turns a switch of the "Export image" dialog on or off, as a person clicks it. */
async function setSwitch(world, box, name, on) {
  const sw = box.getByLabel(name, { exact: true });
  try {
    await sw.first().waitFor({ state: 'attached', timeout: h.waitFor(world) });
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    throw h.failure(world.page, `The "Export image" dialog has no "${name}" switch.`, {
      found: h.listed(EXPORT_SWITCHES),
      hint: '"Only selected" shows only when something is selected.',
    });
  }
  await h.act(world, `turn "${name}" ${on ? 'on' : 'off'}`, () => setChecked(sw.first(), on, { timeout: h.waitFor(world) }));
}

/**
 * Exports the drawing as a PNG or an SVG image through "Export image..." in the board menu, and waits for the file.
 * The whole drawing is exported ("Only selected" is turned off when something is selected), with the dialog's other
 * switches as they are, or with one of "Background", "Dark mode", "Embed scene" or "Only selected" turned on or off
 * first. The dialog stays open, as in the app; close it with "I close the board dialog".
 *
 * Example #1: When I export the drawing as PNG
 * Example #2: When I export the drawing as SVG
 * Example #3: And I export the drawing as PNG with "Embed scene" on
 * Example #4: When I export the drawing as SVG with "Background" off
 * Example #5: When we export the drawing as PNG with "Dark mode" on
 */
When(/^(?:I |we )*export the drawing as (PNG|SVG)(?: with "([^"]*)" (on|off))?$/, async function (format, name, state) {
  const box = await openExport(this);
  // "Only selected" shows when something is selected, and is on: the step exports the drawing, so it is turned off
  // (unless the step names it).
  if (!(name && /^only selected$/i.test(name)) && await box.getByLabel('Only selected', { exact: true }).count()) {
    await setSwitch(this, box, 'Only selected', false);
  }
  if (name) await setSwitch(this, box, name, state === 'on');
  const button = box.getByRole('button', { name: `Export to ${format}`, exact: true });
  const file = await h.captureDownload(this, () => h.act(this, `press "Export to ${format}"`,
    () => button.click({ timeout: h.waitFor(this) })), `the ${format} export`);
  const kind = h.fileKind(file.content);
  if (kind !== format) {
    throw h.failure(this.page, `The ${format} export saved a ${kind} file "${file.filename}".`);
  }
});

/**
 * Checks the kind of the last file the drawing was exported or saved to: "PNG", "SVG" or "drawing" (a drawing file
 * the app opens again), read from its content.
 *
 * Example #1: Then the saved file should be a PNG image
 * Example #2: Then the saved file should be an SVG image
 * Example #3: And the saved file should be a drawing file
 * Example #4: Then the saved file should be a PNG image
 * Example #5: And the saved file should be an SVG image
 */
Then(/^the saved file should be (?:a|an) (PNG image|SVG image|drawing file)$/, async function (what) {
  const last = this._lastDownload;
  if (!last) throw h.failure(this.page, 'No file has been saved in this scenario.', { hint: 'export or save the drawing first: When I export the drawing as PNG' });
  const want = { 'PNG image': 'PNG', 'SVG image': 'SVG', 'drawing file': 'drawing' }[what];
  const kind = h.fileKind(last.content);
  if (kind !== want) {
    throw h.failure(this.page, `The saved file "${last.filename}" should be ${what === 'SVG image' ? 'an' : 'a'} ${what}.`, { found: `a ${kind} file`, hint: 'export an image with "When I export the drawing as SVG", save a drawing file with "When I save the drawing to a file".' });
  }
});

/**
 * Checks that the last exported SVG image shows a text of the drawing (or does not): the text is in the image as
 * text, which a person can search and a screen reader can read.
 *
 * Example #1: Then the exported image should show the text "Plan for the week"
 * Example #2: And the exported image should not show the text "Draft"
 * Example #3: Then the exported image should show the text "Start"
 * Example #4: Then the exported image should not show the text "Removed"
 * Example #5: And the exported image should show the text "Ship it"
 */
Then(/^the exported image should( not)? show the text "([^"]*)"$/, async function (not, text) {
  const last = this._lastDownload;
  if (!last || h.fileKind(last.content) !== 'SVG') {
    throw h.failure(this.page, 'No SVG image has been exported in this scenario.', { hint: 'export one first: When I export the drawing as SVG' });
  }
  const svg = last.content.toString('utf8');
  const texts = Array.from(svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)).map((m) => m[1]
    .replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
  const has = texts.some((t) => h.clean(t).toLowerCase().includes(h.clean(text).toLowerCase()));
  if (has === Boolean(not)) {
    throw h.failure(this.page, `The exported image should ${not ? 'not ' : ''}show the text "${text}".`, { found: `the texts ${h.listed(texts)}`, hint: 'the texts of the drawing are in the image as they were when it was exported.' });
  }
});

/**
 * Checks that the last exported image carries the drawing itself ("Embed scene" on), so the app can open the
 * image again as a drawing; or that it does not.
 *
 * Example #1: Then the exported image should carry the drawing
 * Example #2: And the exported image should not carry the drawing
 * Example #3: Then the exported image should carry the drawing
 * Example #4: Then the exported image should not carry the drawing
 * Example #5: And the exported image should carry the drawing
 */
Then(/^the exported image should( not)? carry the drawing$/, async function (not) {
  const last = this._lastDownload;
  const kind = last ? h.fileKind(last.content) : 'none';
  if (kind !== 'PNG' && kind !== 'SVG') {
    throw h.failure(this.page, 'No image has been exported in this scenario.', { hint: 'export one first: When I export the drawing as PNG with "Embed scene" on' });
  }
  // A PNG carries it in a text chunk, an SVG in a comment-marked payload: both name the drawing's mime type.
  const raw = last.content.toString('latin1');
  const has = /application\/vnd\.excalidraw\+json|svg-source:excalidraw|payload-type:application\/vnd\.excalidraw\+json/.test(raw);
  if (has === Boolean(not)) {
    throw h.failure(this.page, `The exported image "${last.filename}" should ${not ? 'not ' : ''}carry the drawing.`, {
      hint: not ? 'turn "Embed scene" off in the export.' : 'turn "Embed scene" on: When I export the drawing as PNG with "Embed scene" on',
    });
  }
});

/**
 * Saves the drawing to a drawing file ("Save to..." in the board menu, then "Save to file"), and waits for the file.
 *
 * Example #1: When I save the drawing to a file
 * Example #2: And I save the drawing to a file
 * Example #3: When we save the drawing to a file
 * Example #4: Given I save the drawing to a file
 * Example #5: Then I save the drawing to a file
 */
When(/^(?:I |we )*save the drawing to a file$/, async function () {
  await h.chooseInMainMenu(this, 'Save to...');
  const box = await h.waitForDialog(this, 'Save to');
  const button = box.getByRole('button', { name: 'Save to file', exact: true });
  const file = await h.captureDownload(this, () => h.act(this, 'press "Save to file"',
    () => button.click({ timeout: h.waitFor(this) })), 'the drawing');
  if (h.fileKind(file.content) !== 'drawing') {
    throw h.failure(this.page, `"Save to file" saved a ${h.fileKind(file.content)} file "${file.filename}", not a drawing.`);
  }
});

/**
 * Checks how many elements the last saved drawing file holds (deleted ones left out), every kind together or of
 * one kind.
 *
 * Example #1: Then the saved drawing should hold 3 elements
 * Example #2: And the saved drawing should hold 1 rectangle
 * Example #3: Then the saved drawing should hold 2 arrows
 * Example #4: Then the saved drawing should hold 0 elements
 * Example #5: And the saved drawing should hold 1 text element
 */
Then(/^the saved drawing should hold (\d+) (elements?|rectangles?|diamonds?|ellipses?|arrows?|lines?|texts?|text elements?|drawings?|images?|frames?)$/, async function (n, kind) {
  const all = h.savedElements(this);
  const type = /^elements?$/.test(kind) ? null : h.kindType(kind);
  const count = type ? all.filter((e) => e.type === type).length : all.length;
  if (count !== Number(n)) {
    throw h.failure(this.page, `The saved drawing "${this._lastDownload.filename}" should hold ${n} ${kind}, but it holds ${count}.`, {
      found: h.describe(all),
      hint: 'deleted elements are left out of the count; save again after a change: When I save the drawing to a file',
    });
  }
});

/**
 * Opens a drawing file through "Open" in the board menu and the browser's file chooser. The file is found in the
 * project's tests/assets/ folder, the project root or this pack (webship-js's asset lookup). When the canvas holds
 * a drawing, the app first asks in its "Load from file" dialog; this step answers "Load from file", as a person who
 * opens a file means to. A file that is a drawing replaces the canvas; for one that is not, the app shows its
 * "Error" dialog (check it with the dialog steps).
 *
 * Example #1: When I open the drawing file "weekly-plan.json"
 * Example #2: When I open the drawing file "tests/assets/flow.json"
 * Example #3: And I open the drawing file "not-a-drawing.json"
 * Example #4: When we open the drawing file "weekly-plan.json"
 * Example #5: And I open the drawing file "drawings/team-board.json"
 */
When(/^(?:I |we )*open the drawing file "([^"]*)"$/, async function (name) {
  const page = this.page;
  const file = h.resolveAssetFile(this, name);
  const hadContent = h.live(await h.readScene(page)).length > 0;
  const chooser = page.waitForEvent('filechooser', { timeout: h.waitFor(this) });
  const open = async () => {
    await h.chooseInMainMenu(this, 'Open');
    if (hadContent) {
      const box = await h.waitForDialog(this, 'Load from file');
      await h.act(this, 'press "Load from file"', () => box.getByRole('button', { name: 'Load from file', exact: true }).click({ timeout: h.waitFor(this) }));
    }
  };
  let picked;
  try {
    [picked] = await Promise.all([chooser, open()]);
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    throw h.failure(page, `The browser's file chooser did not open for "${name}".`, {
      hint: 'in Chromium the app opens files through the browser\'s file picker unless worldParameters.whiteboard.fileAccess is "download" (the default).',
    });
  }
  await picked.setFiles(file);
  // The app reads the file, then shows its drawing or its "Error" dialog.
  const done = await h.pollPage(page, (want) => {
    const error = Array.from(document.querySelectorAll('[role="dialog"].Modal :is(#dialog-title, h2, h3)')).some((t) => /error/i.test(t.textContent));
    let els = [];
    try { els = JSON.parse(window.localStorage.getItem('excalidraw')) || []; } catch { /* not written yet */ }
    const ids = els.filter((e) => !e.isDeleted).map((e) => e.id).sort().join(',');
    return error || ids === want;
  }, fileIds(file), h.waitFor(this));
  if (!done) {
    throw h.failure(page, `The drawing of "${name}" did not come onto the canvas.`, { found: h.describe(h.live(await h.readScene(page))) });
  }
  this.whiteboardSlot = 0;
});

/** The ids of the elements a drawing file holds (deleted ones left out), sorted and joined; "" for another file. */
function fileIds(file) {
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return (data.elements || []).filter((e) => !e.isDeleted).map((e) => e.id).sort().join(',');
  } catch {
    return '\u0000not a drawing';
  }
}
