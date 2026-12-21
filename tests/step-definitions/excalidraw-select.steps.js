'use strict';

// Selecting, deleting, duplicating and moving: a person picks an element by clicking it (a shape on its outline, a
// line or an arrow along it, a text in it), picks everything with the keyboard, and uses the Actions of the side
// panel or the Delete key. Undo and redo use the buttons at the bottom of the board, or the keyboard.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./excalidraw-helpers');

/**
 * Clicks an element where a person picks it, with the Selection tool. An element that is already selected (alone,
 * or, when adding to the selection, among others) is not clicked again: a second click on a selected text or shape
 * opens its text box, as a double click does.
 */
async function clickElement(world, element, scene, modifiers) {
  const ids = Object.keys((scene.state && scene.state.selectedElementIds) || {});
  const target = element.containerId || element.id;
  if (ids.includes(target) && (modifiers || ids.length === 1)) return;
  if (await h.activeTool(world.page) !== 'Selection') await h.pickTool(world, 'Selection');
  const at = await h.pickPoint(world.page, scene, element);
  if (modifiers) await world.page.keyboard.down('Shift');
  await world.page.mouse.click(at.x, at.y);
  if (modifiers) await world.page.keyboard.up('Shift');
}

/** Waits until the element is among the selected ones; fails with what is selected. */
async function waitSelected(world, element, what) {
  const held = await h.pollPage(world.page, (id) => {
    let s = {};
    try { s = JSON.parse(window.localStorage.getItem('excalidraw-state')) || {}; } catch { /* not written yet */ }
    return Boolean(s.selectedElementIds && s.selectedElementIds[id]);
  }, element.id, h.waitFor(world));
  if (!held) {
    const scene = await h.readScene(world.page);
    const sel = h.live(scene).filter((e) => (scene.state.selectedElementIds || {})[e.id]);
    throw h.failure(world.page, `Clicking ${what} did not select it.`, {
      found: sel.length ? `selected: ${h.describe(sel)}` : 'nothing selected',
      hint: 'another element may lie on top of it, or a dialog may cover the canvas.',
    });
  }
}

/**
 * Selects an element by clicking it with the Selection tool: the last of its kind on the canvas. "Also" adds it to
 * the selection (Shift and click).
 *
 * Example #1: When I select the rectangle
 * Example #2: When I select the arrow
 * Example #3: And I also select the ellipse
 * Example #4: When we select the diamond
 * Example #5: And I also select the line
 */
When(/^(?:I |we )*(also )?select the (rectangle|diamond|ellipse|arrow|line|drawing|image)$/, async function (also, word) {
  const type = h.kindType(word);
  const { element, scene } = await h.waitForElement(this, type, undefined, word);
  await clickElement(this, element, scene, Boolean(also));
  await waitSelected(this, element, `the ${word}`);
});

/**
 * Selects a text element (or a shape's label) by the text it reads. "Also" adds it to the selection.
 *
 * Example #1: When I select the text "Plan for the week"
 * Example #2: And I also select the text "Start"
 * Example #3: When we select the text "Notes"
 * Example #4: When I select the text "Ship it"
 * Example #5: And I also select the text "Done"
 */
When(/^(?:I |we )*(also )?select the text "([^"]*)"$/, async function (also, text) {
  const { element, scene } = await h.waitForElement(this, 'text', text, `text "${text}"`);
  await clickElement(this, element, scene, Boolean(also));
  // A label is picked with its shape: the shape is then the selected one.
  const target = element.containerId ? h.live(scene).find((e) => e.id === element.containerId) || element : element;
  await waitSelected(this, target, `the text "${text}"`);
});

/**
 * Selects every element of the canvas with the keyboard (Control+A, or Meta+A on a Mac), and waits until they are
 * all selected.
 *
 * Example #1: When I select everything
 * Example #2: And I select everything
 * Example #3: When we select everything
 * Example #4: Given I select everything
 * Example #5: Then I select everything
 */
When(/^(?:I |we )*select everything$/, async function () {
  const count = h.live(await h.readScene(this.page)).filter((e) => !e.containerId).length;
  await this.page.keyboard.press('ControlOrMeta+a');
  const held = await h.pollPage(this.page, (n) => {
    let els = [];
    let s = {};
    try { els = JSON.parse(window.localStorage.getItem('excalidraw')) || []; s = JSON.parse(window.localStorage.getItem('excalidraw-state')) || {}; } catch { /* not written yet */ }
    return els.filter((e) => !e.isDeleted && !e.containerId && s.selectedElementIds && s.selectedElementIds[e.id]).length === n;
  }, count, h.waitFor(this));
  if (!held) throw h.failure(this.page, `Not every element was selected (${count} on the canvas).`);
});

/**
 * Clears the selection with Escape, as a person does, and waits until nothing is selected.
 *
 * Example #1: When I select nothing
 * Example #2: And I select nothing
 * Example #3: When we select nothing
 * Example #4: Given I select nothing
 * Example #5: Then I select nothing
 */
When(/^(?:I |we )*select nothing$/, async function () {
  await this.page.keyboard.press('Escape');
  const { held } = await h.waitForScene(this, { selected: 0 });
  if (!held) throw h.failure(this.page, 'Escape did not clear the selection.', { hint: 'a text box being edited takes the first Escape.' });
});

/**
 * Checks how many elements are selected (a label counts with its shape: it is not counted on its own), or that
 * nothing is.
 *
 * Example #1: Then 2 elements should be selected
 * Example #2: Then 1 element should be selected
 * Example #3: And nothing should be selected
 * Example #4: Then 4 elements should be selected
 * Example #5: Then nothing should be selected
 */
Then(/^(?:(\d+) elements? should be|nothing should be) selected$/, async function (n) {
  const count = n ? Number(n) : 0;
  const held = await h.pollPage(this.page, (want) => {
    let els = [];
    let s = {};
    try { els = JSON.parse(window.localStorage.getItem('excalidraw')) || []; s = JSON.parse(window.localStorage.getItem('excalidraw-state')) || {}; } catch { /* not written yet */ }
    return els.filter((e) => !e.isDeleted && !e.containerId && s.selectedElementIds && s.selectedElementIds[e.id]).length === want;
  }, count, h.waitFor(this));
  if (!held) {
    const scene = await h.readScene(this.page);
    const sel = h.live(scene).filter((e) => !e.containerId && (scene.state.selectedElementIds || {})[e.id]);
    throw h.failure(this.page, count ? `${h.plural(count, 'element')} should be selected, not ${sel.length}.` : 'Nothing should be selected.', {
      found: sel.length ? `selected: ${h.describe(sel)}` : 'nothing selected',
      hint: 'a label is picked with its shape and is not counted on its own; select with: When I select the rectangle',
    });
  }
});

/**
 * Checks that an element of a kind (or a text) is among the selected ones.
 *
 * Example #1: Then the rectangle should be selected
 * Example #2: And the arrow should be selected
 * Example #3: Then the ellipse should be selected
 * Example #4: Then the diamond should be selected
 * Example #5: And the line should be selected
 */
Then(/^the (rectangle|diamond|ellipse|arrow|line|drawing|image) should be selected$/, async function (word) {
  const type = h.kindType(word);
  const { held, scene } = await h.waitForScene(this, { selectedType: type });
  if (!held) {
    const sel = h.live(scene).filter((e) => (scene.state.selectedElementIds || {})[e.id]);
    throw h.failure(this.page, `The ${word} should be selected.`, { found: sel.length ? `selected: ${h.describe(sel)}` : 'nothing selected', hint: `select it first: When I select the ${word}` });
  }
});

/** Waits until the canvas holds `count` elements after an action on the selection; fails with what it holds. */
async function waitCount(world, count, what) {
  const { held, scene } = await h.waitForScene(world, { count });
  if (!held) {
    throw h.failure(world.page, `${what}: the canvas should hold ${h.plural(count, 'element')}, but it holds ${h.live(scene).length}.`, {
      found: h.describe(h.live(scene)),
    });
  }
}

/** The elements that are selected, with the labels of selected shapes. */
function selectedWithLabels(scene) {
  const ids = scene.state.selectedElementIds || {};
  return h.live(scene).filter((e) => ids[e.id] || (e.containerId && ids[e.containerId]));
}

/**
 * Deletes what is selected with the Delete key, and waits until it is gone from the canvas.
 *
 * Example #1: When I delete the selection
 * Example #2: And I delete the selection
 * Example #3: When we delete the selection
 * Example #4: Given I delete the selection
 * Example #5: Then I delete the selection
 */
When(/^(?:I |we )*delete the selection$/, async function () {
  const scene = await h.readScene(this.page);
  const going = selectedWithLabels(scene).length;
  if (!going) throw h.failure(this.page, 'Nothing is selected to delete.', { hint: 'select an element first.' });
  await this.page.keyboard.press('Delete');
  await waitCount(this, h.live(scene).length - going, 'After Delete');
});

/**
 * Uses an action of the side panel on the selection, by the name it shows ("Delete", "Duplicate", "Group
 * selection", "Ungroup selection"…). Delete and Duplicate wait until the canvas holds fewer or more elements.
 *
 * Example #1: When I use the "Duplicate" action
 * Example #2: When I use the "Delete" action
 * Example #3: And I use the "Group selection" action
 * Example #4: When we use the "Duplicate" action
 * Example #5: And I use the "Ungroup selection" action
 */
When(/^(?:I |we )*use the "([^"]*)" action$/, async function (name) {
  const page = this.page;
  const scene = await h.readScene(page);
  const selected = selectedWithLabels(scene).length;
  const panel = page.locator('.App-menu__left');
  try {
    await panel.waitFor({ state: 'visible', timeout: h.waitFor(this) });
  } catch {
    throw h.failure(page, `The side panel is not shown, so there is no "${name}" action.`, { hint: 'select an element first.' });
  }
  const button = panel.getByRole('button', { name, exact: true });
  try {
    await button.first().waitFor({ state: 'visible', timeout: h.waitFor(this) });
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    const names = await panel.getByRole('button').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label') || x.title).filter(Boolean));
    throw h.failure(page, `The side panel has no "${name}" action.`, {
      found: h.listed(names.filter((n) => !/^#|^transparent$/.test(n))),
      hint: 'the Actions of the side panel are "Duplicate", "Delete", "Group selection", "Ungroup selection" and "Add link".',
    });
  }
  const ids = h.live(scene).map((e) => e.id);
  await h.act(this, `use the "${name}" action`, () => button.first().click({ timeout: h.waitFor(this) }));
  if (/^delete$/i.test(name)) await waitCount(this, h.live(scene).length - selected, 'After "Delete"');
  if (/^duplicate$/i.test(name)) {
    await waitCount(this, h.live(scene).length + selected, 'After "Duplicate"');
    // The copies are the selection now: wait until the app has written that.
    const moved = await h.pollPage(page, (old) => {
      let s = {};
      try { s = JSON.parse(window.localStorage.getItem('excalidraw-state')) || {}; } catch { /* not written yet */ }
      const sel = Object.keys(s.selectedElementIds || {});
      return sel.length > 0 && sel.every((id) => !old.includes(id));
    }, ids, h.waitFor(this));
    if (!moved) throw h.failure(page, 'After "Duplicate" the copies were not selected.', { hint: 'select them: When I select the rectangle' });
  }
});

/**
 * Moves the selection by dragging it with the pointer, as a person does: from where its first element is picked,
 * a number of pixels on the screen left, right, up or down; waits until it has moved.
 *
 * Example #1: When I drag the selection 50 pixels right
 * Example #2: When I drag the selection 40 pixels down
 * Example #3: And I drag the selection 30 pixels left
 * Example #4: When we drag the selection 20 pixels up
 * Example #5: And I drag the selection 100 pixels right
 */
When(/^(?:I |we )*drag the selection (\d+) pixels? (left|right|up|down)$/, async function (n, way) {
  const page = this.page;
  const before = await h.readScene(page);
  const sel = h.live(before).filter((e) => !e.containerId && (before.state.selectedElementIds || {})[e.id]);
  if (!sel.length) throw h.failure(page, 'Nothing is selected to drag.', { hint: 'select an element first: When I select the rectangle' });
  const first = sel[0];
  const zoom = (before.state.zoom && before.state.zoom.value) || 1;
  const d = Number(n);
  const dx = { left: -d, right: d, up: 0, down: 0 }[way];
  const dy = { left: 0, right: 0, up: -d, down: d }[way];
  const from = await h.pickPoint(page, before, first);
  await h.drag(page, from, { x: from.x + dx, y: from.y + dy });
  const moved = await h.pollPage(page, (a) => {
    let els = [];
    try { els = JSON.parse(window.localStorage.getItem('excalidraw')) || []; } catch { /* not written yet */ }
    const e = els.find((x) => x.id === a.id);
    return Boolean(e) && Math.abs(e.x - a.x) <= 1 && Math.abs(e.y - a.y) <= 1;
  }, { id: first.id, x: first.x + dx / zoom, y: first.y + dy / zoom }, h.waitFor(this));
  if (!moved) {
    const now = h.live(await h.readScene(page)).find((e) => e.id === first.id);
    throw h.failure(page, `The selection did not move ${n} pixels ${way}.`, {
      found: now ? `its ${first.type} at ${Math.round(now.x)}, ${Math.round(now.y)} (it was at ${Math.round(first.x)}, ${Math.round(first.y)})` : `its ${first.type} is gone`,
      hint: 'another element may lie where the selection is picked; drag it alone.',
    });
  }
});

/**
 * Checks where the last element of a kind is on the canvas: the position of its top left corner in the drawing's
 * own pixels (what the app shows as X and Y), rounded.
 *
 * Example #1: Then the rectangle should be at 300, 200
 * Example #2: And the ellipse should be at 520, 160
 * Example #3: Then the diamond should be at 0, 0
 * Example #4: Then the arrow should be at 260, 260
 * Example #5: And the line should be at 100, 400
 */
Then(/^the (rectangle|diamond|ellipse|arrow|line|drawing|image) should be at (-?\d+), ?(-?\d+)$/, async function (word, x, y) {
  const type = h.kindType(word);
  const held = await h.pollPage(this.page, (a) => {
    let els = [];
    try { els = JSON.parse(window.localStorage.getItem('excalidraw')) || []; } catch { /* not written yet */ }
    const all = els.filter((e) => !e.isDeleted && e.type === a.type);
    const e = all[all.length - 1];
    return Boolean(e) && Math.round(e.x) === a.x && Math.round(e.y) === a.y;
  }, { type, x: Number(x), y: Number(y) }, h.waitFor(this));
  if (!held) {
    const e = h.findElement(await h.readScene(this.page), type);
    throw h.failure(this.page, `The ${word} should be at ${x}, ${y}.`, { found: e ? `at ${Math.round(e.x)}, ${Math.round(e.y)}` : `no ${word} on the canvas`, hint: 'the position is the top left corner in the drawing\'s own pixels; move it with: When I move the selection 10 pixels right' });
  }
});

/**
 * Presses the undo or redo button, or its keys, and waits until the drawing or the selection has changed (the app's
 * history keeps changes of the selection too).
 */
async function history(world, what, keys, times) {
  const page = world.page;
  for (let i = 0; i < times; i += 1) {
    const scene = await h.readScene(page);
    const before = JSON.stringify([h.live(scene).map((e) => [e.id, e.version]), Object.keys(scene.state.selectedElementIds || {}).sort()]);
    if (keys) {
      await page.keyboard.press(what === 'undo' ? 'ControlOrMeta+z' : 'ControlOrMeta+Shift+z');
    } else {
      const button = page.getByTestId(`button-${what}`);
      await button.waitFor({ state: 'visible', timeout: h.waitFor(world) });
      if (await button.isDisabled()) {
        throw h.failure(page, `There is nothing to ${what}${times > 1 ? ` (after ${i} of ${times})` : ''}: the "${what === 'undo' ? 'Undo' : 'Redo'}" button is disabled.`);
      }
      await h.act(world, `press the "${what === 'undo' ? 'Undo' : 'Redo'}" button`, () => button.click({ timeout: h.waitFor(world) }));
    }
    const changed = await h.pollPage(page, (b) => {
      let els = [];
      let st = {};
      try {
        els = JSON.parse(window.localStorage.getItem('excalidraw')) || [];
        st = JSON.parse(window.localStorage.getItem('excalidraw-state')) || {};
      } catch { /* not written yet */ }
      return JSON.stringify([els.filter((e) => !e.isDeleted).map((e) => [e.id, e.version]), Object.keys(st.selectedElementIds || {}).sort()]) !== b;
    }, before, h.waitFor(world));
    if (!changed) throw h.failure(page, `${what === 'undo' ? 'Undo' : 'Redo'} changed nothing on the canvas.`);
  }
}

/**
 * Undoes the last change with the "Undo" button (or with the keyboard: Control+Z), once or a number of times, and
 * waits until the canvas has changed back.
 *
 * Example #1: When I undo
 * Example #2: When I undo 2 times
 * Example #3: And I undo with the keyboard
 * Example #4: When we undo 3 times
 * Example #5: And I undo 2 times with the keyboard
 */
When(/^(?:I |we )*undo(?: (\d+) times)?( with the keyboard)?$/, async function (n, keys) {
  await history(this, 'undo', Boolean(keys), n ? Number(n) : 1);
});

/**
 * Redoes what was undone with the "Redo" button (or with the keyboard: Control+Shift+Z), once or a number of times,
 * and waits until the canvas has changed again.
 *
 * Example #1: When I redo
 * Example #2: When I redo 2 times
 * Example #3: And I redo with the keyboard
 * Example #4: When we redo 3 times
 * Example #5: And I redo 2 times with the keyboard
 */
When(/^(?:I |we )*redo(?: (\d+) times)?( with the keyboard)?$/, async function (n, keys) {
  await history(this, 'redo', Boolean(keys), n ? Number(n) : 1);
});

/**
 * Checks whether there is something to undo or to redo: the "Undo" or "Redo" button is enabled or disabled.
 *
 * Example #1: Then I should be able to undo
 * Example #2: And I should not be able to redo
 * Example #3: Then I should be able to redo
 * Example #4: Then I should not be able to undo
 * Example #5: And we should be able to undo
 */
Then(/^(?:I |we )*should( not)? be able to (undo|redo)$/, async function (not, what) {
  const want = !not;
  const enabled = await h.pollPage(this.page, (a) => {
    const b = document.querySelector(`[data-testid="button-${a.what}"]`);
    return Boolean(b) && b.disabled === !a.want;
  }, { what, want }, h.waitFor(this));
  if (!enabled) {
    throw h.failure(this.page, `The "${what === 'undo' ? 'Undo' : 'Redo'}" button should be ${want ? 'enabled' : 'disabled'}.`, { hint: 'undo is possible after any change of the drawing; redo only after an undo, until the next change.' });
  }
});
