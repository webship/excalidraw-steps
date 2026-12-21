'use strict';

// The look of the selection and the view: the choices of the side panel ("Stroke width", "Stroke style",
// "Sloppiness", "Edges", "Font size", "Text align"…, each a group of options named by their tooltips), the zoom
// buttons at the bottom of the board, the lock that keeps a tool on after drawing, and the eraser.

const { When, Then } = require('@cucumber/cucumber');
const { setChecked } = require('webship-js/tests/step-definitions/webship');
const h = require('./excalidraw-helpers');

/** The group of the side panel named by its legend ("Stroke style"); fails with the groups there are. */
async function panelGroup(world, group) {
  const page = world.page;
  const panel = page.locator('.App-menu__left');
  try {
    await panel.waitFor({ state: 'visible', timeout: h.waitFor(world) });
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    throw h.failure(page, `The side panel is not shown, so there is no "${group}".`, { hint: 'select an element first: When I select the rectangle' });
  }
  const set = panel.locator('fieldset').filter({ has: page.locator('legend', { hasText: new RegExp(`^\\s*${group.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') }) });
  try {
    await set.first().waitFor({ state: 'visible', timeout: h.waitFor(world) });
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    const groups = await panel.locator('legend').allInnerTexts();
    throw h.failure(page, `The side panel has no "${group}".`, { found: h.listed(groups), hint: 'the groups depend on what is selected: a text has "Font size", a shape "Edges".' });
  }
  return set.first();
}

/** The options of a group, as their tooltips name them (the shortcut after "—" left out), and which is chosen. */
async function options(set) {
  return set.locator('label').evaluateAll((labels) => labels.map((l) => {
    const input = l.querySelector('input');
    return { name: String(l.title || l.getAttribute('aria-label') || '').split(' — ')[0].trim(), checked: Boolean(input && input.checked) };
  }).filter((o) => o.name));
}

/**
 * Chooses an option of a group of the side panel for the selection ("Dashed" for "Stroke style", "Bold" for
 * "Stroke width", "Architect" for "Sloppiness", "Sharp" for "Edges"…), by the name its tooltip shows, and waits
 * until it is chosen.
 *
 * Example #1: When I set the "Stroke style" of the selection to "Dashed"
 * Example #2: When I set the "Stroke width" of the selection to "Extra bold"
 * Example #3: And I set the "Sloppiness" of the selection to "Architect"
 * Example #4: When we set the "Edges" of the selection to "Sharp"
 * Example #5: And I set the "Stroke style" of the selection to "Dotted"
 */
When(/^(?:I |we )*set the "([^"]*)" of the selection to "([^"]*)"$/, async function (group, option) {
  const set = await panelGroup(this, group);
  const all = await options(set);
  const index = all.findIndex((o) => h.same(o.name, option));
  if (index < 0) {
    throw h.failure(this.page, `"${group}" has no option "${option}".`, { found: h.listed(all.map((o) => o.name)), hint: 'use the name the option shows when the pointer rests on it.' });
  }
  const input = set.locator('label').nth(index).locator('input');
  await h.act(this, `set the "${group}" of the selection to "${option}"`, () => setChecked(input, true, { timeout: h.waitFor(this) }));
});

/**
 * Checks which option of a group of the side panel is chosen for the selection.
 *
 * Example #1: Then the "Stroke style" of the selection should be "Dashed"
 * Example #2: And the "Stroke width" of the selection should be "Bold"
 * Example #3: Then the "Sloppiness" of the selection should be "Artist"
 * Example #4: Then the "Edges" of the selection should be "Round"
 * Example #5: And the "Stroke style" of the selection should be "Solid"
 */
Then(/^the "([^"]*)" of the selection should be "([^"]*)"$/, async function (group, option) {
  const set = await panelGroup(this, group);
  const chosen = await h.pollPage(this.page, (a) => {
    const legend = Array.from(document.querySelectorAll('.App-menu__left fieldset legend'))
      .find((l) => l.textContent.trim().toLowerCase() === a.group);
    if (!legend) return false;
    return Array.from(legend.closest('fieldset').querySelectorAll('label')).some((l) => {
      const input = l.querySelector('input');
      return input && input.checked && String(l.title || '').split(' — ')[0].trim().toLowerCase() === a.option;
    });
  }, { group: h.clean(group).toLowerCase(), option: h.clean(option).toLowerCase() }, h.waitFor(this));
  if (!chosen) {
    const now = (await options(set)).filter((o) => o.checked).map((o) => o.name);
    throw h.failure(this.page, `the "${group}" of the selection should be "${option}".`, { found: now.length ? `"${now.join('", "')}" chosen` : 'nothing chosen', hint: `choose it: When I set the "${group}" of the selection to "${option}"` });
  }
});

/** The zoom the board shows on its "Reset zoom" button ("100%"). */
async function zoomText(page) {
  return h.clean(await page.getByRole('button', { name: 'Reset zoom' }).innerText());
}

/**
 * Zooms the board in or out, or back to 100%, with the zoom buttons at the bottom left, and waits until the zoom
 * shown has changed.
 *
 * Example #1: When I zoom in
 * Example #2: When I zoom out
 * Example #3: And I reset the zoom
 * Example #4: When we zoom in
 * Example #5: And I zoom out
 */
When(/^(?:I |we )*(zoom in|zoom out|reset the zoom)$/, async function (what) {
  const page = this.page;
  const name = { 'zoom in': 'Zoom in', 'zoom out': 'Zoom out', 'reset the zoom': 'Reset zoom' }[what];
  const button = page.getByRole('button', { name, exact: true });
  try {
    await button.waitFor({ state: 'visible', timeout: h.waitFor(this) });
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    throw h.failure(page, `The board has no "${name}" button.`, { hint: 'the zoom buttons are at the bottom left of the board.' });
  }
  const before = await zoomText(page);
  await h.act(this, `press "${name}"`, () => button.click({ timeout: h.waitFor(this) }));
  if (what === 'reset the zoom' && before === '100%') return;
  const changed = await h.pollPage(page, (b) => {
    const el = Array.from(document.querySelectorAll('button')).find((x) => x.getAttribute('aria-label') === 'Reset zoom');
    return Boolean(el) && el.textContent.replace(/\s+/g, '').trim() !== b;
  }, before.replace(/\s+/g, ''), h.waitFor(this));
  if (!changed) throw h.failure(page, `"${name}" did not change the zoom (${before}).`, { hint: 'the zoom has a lowest and a highest value.' });
});

/**
 * Checks the zoom the board shows (on its "Reset zoom" button).
 *
 * Example #1: Then the zoom should be 100%
 * Example #2: Then the zoom should be 110%
 * Example #3: And the zoom should be 90%
 * Example #4: Then the zoom should be 120%
 * Example #5: And the zoom should be 100%
 */
Then(/^the zoom should be (\d+)%$/, async function (n) {
  const held = await h.pollPage(this.page, (want) => {
    const el = Array.from(document.querySelectorAll('button')).find((x) => x.getAttribute('aria-label') === 'Reset zoom');
    return Boolean(el) && el.textContent.replace(/\s+/g, '').trim() === want;
  }, `${n}%`, h.waitFor(this));
  if (!held) {
    throw h.failure(this.page, `The zoom should be ${n}%.`, { found: await zoomText(this.page), hint: 'each "Zoom in" or "Zoom out" changes it by 10%.' });
  }
});

/**
 * Turns the lock of the toolbar on or off: with it on, the tool picked stays on after drawing, so several shapes
 * are drawn one after the other.
 *
 * Example #1: When I keep the tool after drawing
 * Example #2: When I stop keeping the tool after drawing
 * Example #3: And I keep the tool after drawing
 * Example #4: When we keep the tool after drawing
 * Example #5: And we stop keeping the tool after drawing
 */
When(/^(?:I |we )*(keep|stop keeping) the tool after drawing$/, async function (what) {
  const lock = this.page.getByTestId('toolbar-lock');
  try {
    await lock.waitFor({ state: 'attached', timeout: h.waitFor(this) });
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    throw h.failure(this.page, 'The toolbar has no lock ("Keep selected tool active after drawing").');
  }
  await h.act(this, `${what === 'keep' ? 'turn on' : 'turn off'} the lock of the toolbar`,
    () => setChecked(lock, what === 'keep', { timeout: h.waitFor(this) }));
});

/**
 * Erases an element with the Eraser tool: the last of its kind on the canvas, or a text by what it reads; waits
 * until it is gone.
 *
 * Example #1: When I erase the rectangle
 * Example #2: When I erase the arrow
 * Example #3: And I erase the text "Draft"
 * Example #4: When we erase the ellipse
 * Example #5: And I erase the line
 */
When(/^(?:I |we )*erase the (?:(rectangle|diamond|ellipse|arrow|line|drawing)|text "([^"]*)")$/, async function (kind, text) {
  const type = kind ? h.kindType(kind) : 'text';
  const what = kind || `text "${text}"`;
  const { element, scene } = await h.waitForElement(this, type, kind ? undefined : text, what);
  const before = h.live(scene).length;
  await h.pickTool(this, 'Eraser');
  const at = await h.pickPoint(this.page, scene, element);
  await this.page.mouse.click(at.x, at.y);
  const gone = await h.pollPage(this.page, (id) => {
    let els = [];
    try { els = JSON.parse(window.localStorage.getItem('excalidraw')) || []; } catch { /* not written yet */ }
    return !els.some((e) => e.id === id && !e.isDeleted);
  }, element.id, h.waitFor(this));
  if (!gone) {
    throw h.failure(this.page, `The eraser did not erase the ${what}.`, { found: `${h.live(await h.readScene(this.page)).length} elements (${before} before)`, hint: 'another element may lie on top of it.' });
  }
  await h.pickTool(this, 'Selection');
});
