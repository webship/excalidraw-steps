'use strict';

// Shared helpers of the whiteboard steps. Not a step file: it registers no step definitions and no hooks.
//
// The whiteboard draws on a canvas, so a person reads it from what the app shows around the canvas and from the
// scene the app keeps. The marks the steps rely on:
//
//   - the tools are radio inputs `[data-testid="toolbar-<tool>"]` named by their aria-label ("Rectangle", "Ellipse",
//     "Arrow", "Text"…), each inside the label a person clicks;
//   - the scene: the app writes the elements of the drawing and its own state (the selection, the scroll, the zoom)
//     to the browser's local storage ("excalidraw" and "excalidraw-state") a moment after each change, and reads
//     them back on load. A deleted element stays there with `isDeleted: true`, as in a saved file. The steps count
//     and find elements there, waiting until the scene says what the step expects;
//   - the side panel of the selection (`.App-menu__left`), its Actions ("Duplicate", "Delete"…);
//   - the undo and redo buttons (`[data-testid="button-undo"]`, `[data-testid="button-redo"]`), disabled when there
//     is nothing to undo or redo;
//   - the main menu (`[data-testid="main-menu-trigger"]`) and its items, and the app's dialogs
//     (`[role="dialog"].Modal`, titled by its heading). The side panel holds other `role="dialog"` nodes (the
//     colour and font pickers), so a dialog of the app is always the `.Modal` one.
//
// Every wait is the step's own budget, h.waitFor(world): worldParameters.whiteboard.wait seconds.

const fs = require('fs');
const path = require('path');
const os = require('os');
const wjs = require('webship-js/tests/step-definitions/webship');

const { friendly, isTimeout, pollPage, gotoUrl, waitBudget, clickLocator } = wjs;

/**
 * webship-js's resolveAssetFile (the project's tests/assets/, then the project, then webship-js), then this pack's own
 * tests/assets/, so the features the pack ships run in a project that has not copied their files. Waiting for the
 * webship-js helper to take a pack's folder.
 */
function resolveAssetFile(world, name) {
  const fs = require('fs');
  const path = require('path');
  const file = String(name === undefined || name === null ? '' : name).trim();
  const own = path.resolve(__dirname, '..', 'assets', file);
  try {
    return wjs.resolveAssetFile(world, file);
  } catch (err) {
    if (!path.isAbsolute(file) && fs.existsSync(own) && fs.statSync(own).isFile()) return own;
    throw err;
  }
}

/**
 * webship-js's failure (what was looked for, what was found, the page, a hint), with a hint every time: the one
 * the step gives, or a pointer to what the step read.
 */
function failure(page, message, details) {
  const d = Object.assign({}, details || {});
  if (!d.hint) d.hint = 'the failure screenshot shows the board as the step read it; the steps read the drawing the app keeps in the browser.';
  return wjs.failure(page, message, d);
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

/** White space collapsed, trimmed. */
function clean(text) {
  return String(text === null || text === undefined ? '' : text).replace(/\s+/g, ' ').trim();
}

/** The same text for a person: letter case and white space aside. */
function same(a, b) {
  return clean(a).toLowerCase() === clean(b).toLowerCase();
}

/** A list for a failure message: "a", "b" and "c", or (none). */
function listed(list) {
  const all = (list || []).map((i) => `"${clean(i)}"`);
  if (!all.length) return '(none)';
  return all.length > 15 ? `${all.slice(0, 15).join(', ')} and ${all.length - 15} more` : all.join(', ');
}

/** "1 element", "2 elements". */
function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/**
 * Runs an action on the page that is not a click (setting a switch or a radio with setChecked) and turns a
 * Playwright error into a plain failure: what could not be done, why, and a hint. The shape of webship-js's
 * actOrExplain. A click goes through `press` (webship-js's clickLocator) instead. Kept until webship-js has a
 * friendly helper for actions other than a click: https://github.com/webship/webship-js/issues/790
 */
async function act(world, label, fn, hint) {
  try {
    return await fn();
  } catch (err) {
    throw friendly({
      message: `Could not ${label}.`,
      cause: err,
      hint: hint || (isTimeout(err) ? 'a dialog, a menu or the side panel may cover it; close it first.' : undefined),
    });
  }
}

/**
 * Clicks a located element the way a person does, with webship-js's clickLocator: the one visible match, through
 * Playwright's actionability, within the step's wait; a failure says why (nothing matches, hidden, disabled, or
 * what is on top of it).
 */
async function press(world, loc, name, hint) {
  await clickLocator(world.page, loc, name, { world, timeout: waitFor(world), hint });
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

/** The pack's settings: worldParameters.whiteboard. */
function settings(world) {
  return (world.parameters && world.parameters.whiteboard) || {};
}

/**
 * How long a step waits (milliseconds): worldParameters.whiteboard.wait seconds when it is set (WHITEBOARD_WAIT in
 * the pack's cucumber.js), else webship-js's waitBudget of the kind (`step` for what a step waits to see, `page`
 * for the whiteboard to load; worldParameters.timeouts, WEBSHIP_WAIT_STEP / _PAGE).
 */
function waitFor(world, kind = 'step') {
  const seconds = Number(settings(world).wait);
  return seconds > 0 ? seconds * 1000 : waitBudget(world, kind);
}

/** The address of the whiteboard: worldParameters.whiteboard.path (default "/") on the launch URL. */
function boardUrl(world) {
  const base = String((world.parameters && world.parameters.launchUrl) || process.env.LAUNCH_URL || '').replace(/\/+$/, '');
  const p = settings(world).path || '/';
  if (/^https?:\/\//i.test(p)) return p;
  return `${base}${p.startsWith('/') ? '' : '/'}${p}`;
}

// ---------------------------------------------------------------------------
// Element kinds
// ---------------------------------------------------------------------------

/** The kinds of element a step names, as the scene names them. */
const KINDS = {
  rectangle: 'rectangle',
  diamond: 'diamond',
  ellipse: 'ellipse',
  arrow: 'arrow',
  line: 'line',
  text: 'text',
  drawing: 'freedraw',
  image: 'image',
  frame: 'frame',
};

/** The scene's type of a kind a step names ("rectangles" or "text element" too); null if none. */
function kindType(word) {
  const w = clean(word).toLowerCase().replace(/ elements?$/, '').replace(/s$/, '');
  return KINDS[w] || null;
}

/** The tools a step can pick, by the name the toolbar gives them (aria-label) and their test id. */
const TOOLS = {
  selection: 'selection',
  hand: 'hand',
  rectangle: 'rectangle',
  diamond: 'diamond',
  ellipse: 'ellipse',
  arrow: 'arrow',
  line: 'line',
  draw: 'freedraw',
  text: 'text',
  'insert image': 'image',
  eraser: 'eraser',
};

// ---------------------------------------------------------------------------
// The board
// ---------------------------------------------------------------------------

/** The canvas a person draws on (the top one, which takes the pointer). */
function canvas(page) {
  return page.locator('canvas.interactive');
}

/** Opens the whiteboard and waits until its toolbar and canvas are there. */
async function openBoard(world) {
  await gotoUrl(world.page, boardUrl(world));
  await waitForBoard(world);
}

/** Waits until the toolbar and the canvas of the whiteboard are there. */
async function waitForBoard(world) {
  const page = world.page;
  const ready = await pollPage(page, () => Boolean(
    document.querySelector('[data-testid="toolbar-selection"]') && document.querySelector('canvas.interactive')
  ), null, waitFor(world, 'page'));
  if (!ready) {
    throw failure(page, 'The whiteboard did not show its toolbar and canvas.', {
      found: `the page "${await page.title().catch(() => '')}"`,
      hint: 'check the address (LAUNCH_URL, worldParameters.whiteboard.path) and that the app is served there.',
    });
  }
  world.whiteboardSlot = world.whiteboardSlot || 0;
}

/** The scene the app keeps: { elements, state }. Elements include the deleted ones (isDeleted). */
async function readScene(page) {
  return page.evaluate(() => {
    const parse = (key, fallback) => {
      try { return JSON.parse(window.localStorage.getItem(key)) || fallback; } catch { return fallback; }
    };
    return { elements: parse('excalidraw', []), state: parse('excalidraw-state', {}) };
  });
}

/** The elements of the drawing (not deleted). */
function live(scene) {
  return (scene.elements || []).filter((e) => !e.isDeleted);
}

/** The text of a text element (or of a label bound to a shape). */
function textOf(element) {
  return clean(element.originalText !== undefined ? element.originalText : element.text);
}

/** A short account of the drawing for a failure message: "rectangle, ellipse, text "Plan"". */
function describe(elements) {
  if (!elements.length) return 'an empty canvas';
  return elements.map((e) => (e.type === 'text' ? `text "${textOf(e)}"` : e.type)).join(', ');
}

/**
 * What the scene must hold, checked in the page: `check` is one of
 *   { count: n, type? }           n elements on the canvas (of that type),
 *   { has: type, text? }          an element of that type (with that text) on the canvas,
 *   { hasNot: type, text? }       no such element,
 *   { selected: n }               n elements selected,
 *   { selectedType: type }        an element of that type among the selected ones.
 */
function sceneHolds(check) {
  const parse = (key, fallback) => {
    try { return JSON.parse(window.localStorage.getItem(key)) || fallback; } catch { return fallback; }
  };
  const elements = parse('excalidraw', []).filter((e) => !e.isDeleted);
  const state = parse('excalidraw-state', {});
  const text = (e) => String(e.originalText !== undefined ? e.originalText : e.text || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const matches = (e, type, t) => e.type === type && (t === undefined || t === null || text(e) === String(t).toLowerCase());
  const selected = elements.filter((e) => state.selectedElementIds && state.selectedElementIds[e.id]);
  if (check.count !== undefined) {
    return (check.type ? elements.filter((e) => e.type === check.type) : elements).length === check.count;
  }
  if (check.has) return elements.some((e) => matches(e, check.has, check.text));
  if (check.hasNot) return !elements.some((e) => matches(e, check.hasNot, check.text));
  if (check.selected !== undefined) return selected.length === check.selected;
  if (check.selectedType) return selected.some((e) => e.type === check.selectedType);
  return false;
}

/**
 * Waits until the scene the app keeps holds what `check` asks for (see sceneHolds), within the step's budget.
 * Returns whether it held, and the last scene read.
 */
async function waitForScene(world, check) {
  const held = await pollPage(world.page, sceneHolds, check, waitFor(world));
  return { held, scene: await readScene(world.page) };
}

/** The element a step names: the last one of its kind still on the canvas, or the text element with that text. */
function findElement(scene, type, text) {
  const all = live(scene).filter((e) => e.type === type && (text === undefined || same(textOf(e), text)));
  return all.length ? all[all.length - 1] : null;
}

/**
 * Waits until the scene holds an element of a kind (and text), and returns it with the scene. Fails with what the
 * canvas holds when none comes.
 */
async function waitForElement(world, type, text, what) {
  const { held, scene } = await waitForScene(world, { has: type, text: text === undefined ? undefined : clean(text) });
  const element = held ? findElement(scene, type, text) : null;
  if (!element) {
    throw failure(world.page, `The canvas holds no ${what}.`, {
      found: describe(live(scene)),
      hint: 'draw it first, or check the name of the kind (rectangle, diamond, ellipse, arrow, line, text, drawing, image).',
    });
  }
  return { element, scene };
}

/** A point of the scene (x, y) on the page: the canvas's place, the scroll and the zoom of the app. */
async function toPage(page, scene, x, y) {
  const box = await canvas(page).boundingBox();
  const s = scene.state || {};
  const zoom = (s.zoom && s.zoom.value) || 1;
  return {
    x: box.x + (x + (s.scrollX || 0)) * zoom,
    y: box.y + (y + (s.scrollY || 0)) * zoom,
  };
}

/**
 * Where a person clicks to pick an element: a shape is picked on its outline (its left side, half way down), a
 * line or an arrow half way along it, a text in its middle.
 */
async function pickPoint(page, scene, e) {
  if ((e.type === 'arrow' || e.type === 'line' || e.type === 'freedraw') && Array.isArray(e.points) && e.points.length > 1) {
    const [a, b] = [e.points[0], e.points[1]];
    return toPage(page, scene, e.x + (a[0] + b[0]) / 2, e.y + (a[1] + b[1]) / 2);
  }
  if (e.type === 'text' || e.type === 'image' || e.type === 'frame') {
    return toPage(page, scene, e.x + e.width / 2, e.y + e.height / 2);
  }
  return toPage(page, scene, e.x, e.y + e.height / 2);
}

// ---------------------------------------------------------------------------
// Drawing places
// ---------------------------------------------------------------------------

/**
 * The next free place to draw on, so that the shapes of a scenario never overlap: a grid of places on the visible
 * canvas, right of the side panel and below the toolbar. Returns the page coordinates of its corners.
 */
async function nextPlace(world) {
  const page = world.page;
  const box = await canvas(page).boundingBox();
  const left = box.x + 260;
  const top = box.y + 130;
  const w = 150;
  const h = 90;
  const gap = 50;
  const cols = Math.max(1, Math.floor((box.width - 260 - 80) / (w + gap)));
  const rows = Math.max(1, Math.floor((box.height - 130 - 100) / (h + gap)));
  const i = (world.whiteboardSlot || 0) % (cols * rows);
  world.whiteboardSlot = (world.whiteboardSlot || 0) + 1;
  const x = left + (i % cols) * (w + gap);
  const y = top + Math.floor(i / cols) * (h + gap);
  return { x1: x, y1: y, x2: x + w, y2: y + h };
}

/** Drags on the canvas from one page point to another, the way a person draws. */
async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2);
  await page.mouse.move(to.x, to.y);
  await page.mouse.up();
}

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

/** The test id of a tool a step names ("Rectangle", "Draw", "Insert image"…); fails with the tools there are. */
function toolId(page, name) {
  const id = TOOLS[clean(name).toLowerCase()];
  if (!id) {
    throw failure(page, `The toolbar has no tool "${name}".`, {
      found: listed(Object.keys(TOOLS).map((t) => t[0].toUpperCase() + t.slice(1))),
      hint: 'use the name the toolbar shows when the pointer rests on a tool.',
    });
  }
  return id;
}

/** Picks a tool of the toolbar (by clicking its button, the label of the radio input) and waits until it is on. */
async function pickTool(world, name) {
  const page = world.page;
  const id = toolId(page, name);
  const input = page.getByTestId(`toolbar-${id}`);
  await input.waitFor({ state: 'attached', timeout: waitFor(world) });
  await press(world, page.locator('label', { has: input }), `the "${name}" tool`);
  const on = await pollPage(page, (sel) => Boolean(document.querySelector(sel) && document.querySelector(sel).checked),
    `[data-testid="toolbar-${id}"]`, waitFor(world));
  if (!on) {
    throw failure(page, `The "${name}" tool did not turn on.`, {
      found: `the active tool "${await activeTool(page)}"`,
      hint: 'a dialog or a menu may cover the toolbar.',
    });
  }
}

/** The name of the tool that is on (the aria-label of the checked radio input). */
async function activeTool(page) {
  return page.evaluate(() => {
    const on = Array.from(document.querySelectorAll('[data-testid^="toolbar-"]')).find((i) => i.type === 'radio' && i.checked);
    return on ? on.getAttribute('aria-label') : '(none)';
  });
}

// ---------------------------------------------------------------------------
// Menus and dialogs
// ---------------------------------------------------------------------------

/** The title of a dialog of the app: its heading (an h2 or h3; some carry the id "dialog-title"). */
const DIALOG_TITLE = ':is(#dialog-title, h2, h3)';

/** The dialog of the app that is open (not the pickers of the side panel). */
function dialog(page) {
  return page.locator('[role="dialog"].Modal');
}

/** Opens the main menu (if it is not open) and waits for its items. */
async function openMainMenu(world) {
  const page = world.page;
  const trigger = page.getByTestId('main-menu-trigger');
  await trigger.waitFor({ state: 'visible', timeout: waitFor(world) });
  if ((await trigger.getAttribute('aria-expanded')) !== 'true') {
    await press(world, trigger, 'the board menu');
  }
  await page.locator('.main-menu .dropdown-menu-container, [role="menu"]').first()
    .waitFor({ state: 'visible', timeout: waitFor(world) });
}

/** The items of the open main menu, as a person reads them. */
async function mainMenuItems(page) {
  return page.locator('.main-menu [role="menuitem"], .main-menu .dropdown-menu-item').evaluateAll((items) => items
    .map((i) => (i.querySelector('.dropdown-menu-item__text') || i).textContent.replace(/\s+/g, ' ').trim())
    .filter(Boolean));
}

/** Chooses an item of the main menu by the text a person reads ("Export image...", "Reset the canvas"). */
async function chooseInMainMenu(world, item) {
  const page = world.page;
  await openMainMenu(world);
  const items = await mainMenuItems(page);
  const wanted = clean(item).replace(/(\.\.\.|…)$/, '').toLowerCase();
  const index = items.findIndex((t) => t.replace(/(\.\.\.|…)$/, '').toLowerCase() === wanted);
  if (index < 0) {
    throw failure(page, `The board menu has no item "${item}".`, { found: listed(items) });
  }
  await press(world, page.locator('.main-menu [role="menuitem"], .main-menu .dropdown-menu-item').nth(index), item);
}

/** Waits for the dialog of the app titled `title`; fails with the dialog that is open, if any. */
async function waitForDialog(world, title) {
  const page = world.page;
  const box = dialog(page).filter({ has: page.locator(DIALOG_TITLE, { hasText: title }) });
  try {
    await box.first().waitFor({ state: 'visible', timeout: waitFor(world) });
  } catch (err) {
    if (!isTimeout(err)) throw err;
    const open = await dialog(page).locator(DIALOG_TITLE).allInnerTexts();
    throw failure(page, `The "${title}" dialog did not open.`, {
      found: open.length ? `the dialog ${listed(open)}` : 'no dialog',
    });
  }
  return box.first();
}

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

/**
 * Runs an action that saves a file and keeps the download where the webship-js file steps read it
 * (`this._lastDownload`: path, filename, content). Fails when no file comes.
 */
async function captureDownload(world, action, what) {
  const page = world.page;
  let download;
  try {
    [download] = await Promise.all([page.waitForEvent('download', { timeout: waitFor(world) }), action()]);
  } catch (err) {
    if (!isTimeout(err)) throw err;
    throw failure(page, `No file was saved for ${what}.`, {
      hint: 'in Chromium the app saves through the browser\'s file picker unless worldParameters.whiteboard.fileAccess is "download" (the default).',
    });
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-'));
  const file = path.join(dir, download.suggestedFilename());
  await download.saveAs(file);
  world._lastDownload = { path: file, filename: download.suggestedFilename(), content: fs.readFileSync(file) };
  return world._lastDownload;
}

/** The kind of a file's content: "PNG", "SVG", "drawing" (a scene file) or "unknown". */
function fileKind(content) {
  const buf = Buffer.isBuffer(content) ? content : Buffer.from(String(content || ''));
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'PNG';
  const head = buf.slice(0, 400).toString('utf8');
  if (/<svg[\s>]/.test(head)) return 'SVG';
  try {
    if (JSON.parse(buf.toString('utf8')).type === 'excalidraw') return 'drawing';
  } catch { /* not a scene file */ }
  return 'unknown';
}

/** The elements of a saved drawing (a scene file's content), not deleted. */
function savedElements(world) {
  const last = world._lastDownload;
  if (!last) throw failure(world.page, 'No file has been saved in this scenario.', { hint: 'save the drawing to a file first.' });
  try {
    return (JSON.parse(last.content.toString('utf8')).elements || []).filter((e) => !e.isDeleted);
  } catch {
    throw failure(world.page, `The saved file "${last.filename}" is not a drawing.`, { found: `a ${fileKind(last.content)} file` });
  }
}

module.exports = {
  act,
  press,
  clean,
  same,
  listed,
  plural,
  settings,
  waitFor,
  boardUrl,
  KINDS,
  kindType,
  TOOLS,
  canvas,
  openBoard,
  waitForBoard,
  readScene,
  live,
  textOf,
  describe,
  sceneHolds,
  waitForScene,
  findElement,
  waitForElement,
  toPage,
  pickPoint,
  nextPlace,
  drag,
  toolId,
  pickTool,
  activeTool,
  DIALOG_TITLE,
  dialog,
  openMainMenu,
  mainMenuItems,
  chooseInMainMenu,
  waitForDialog,
  captureDownload,
  fileKind,
  savedElements,
  resolveAssetFile,
  failure,
  friendly,
  isTimeout,
  pollPage,
};
