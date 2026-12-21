'use strict';

// The whiteboard as a whole: opening it, what the canvas holds (counting the elements, by kind, and the texts on
// it), the main menu, and resetting the canvas. Each step waits for the app's own marks (the toolbar drawn, the
// scene it keeps written), never for a fixed time.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./excalidraw-helpers');

/**
 * Opens the whiteboard (worldParameters.whiteboard.path on the launch URL, "/" by default) and waits until its
 * toolbar and canvas are there. Each scenario starts in a new browser, so the canvas starts empty.
 *
 * Example #1: Given I am on the whiteboard
 * Example #2: When I go to the whiteboard
 * Example #3: Given we are on the whiteboard
 * Example #4: When we go to the whiteboard
 * Example #5: And I go to the whiteboard
 */
When(/^(?:I |we )*(?:am on|are on|go to) the whiteboard$/, async function () {
  await h.openBoard(this);
});

/**
 * Loads the whiteboard again, as a person does with the reload button: the drawing comes back from what the app
 * keeps in the browser.
 *
 * Example #1: When I reload the whiteboard
 * Example #2: And I reload the whiteboard
 * Example #3: When we reload the whiteboard
 * Example #4: Given I reload the whiteboard
 * Example #5: Then I reload the whiteboard
 */
When(/^(?:I |we )*reload the whiteboard$/, async function () {
  const before = h.live(await h.readScene(this.page)).length;
  // The app writes the scene a moment after each change: wait until what is on the canvas has been written.
  await h.waitForScene(this, { count: before });
  await this.page.reload({ waitUntil: 'load', timeout: h.waitFor(this) });
  await h.waitForBoard(this);
});

/**
 * Checks that the whiteboard is shown: its toolbar and its canvas.
 *
 * Example #1: Then the whiteboard should be ready
 * Example #2: And the whiteboard should be ready
 * Example #3: Then the whiteboard should be ready
 * Example #4: Given the whiteboard should be ready
 * Example #5: When the whiteboard should be ready
 */
Then(/^the whiteboard should be ready$/, async function () {
  await h.waitForBoard(this);
});

/**
 * Checks how many elements the canvas holds (every kind together; the deleted ones do not count). It waits until
 * the scene the app keeps says so, and fails with what the canvas holds.
 *
 * Example #1: Then the canvas should hold 3 elements
 * Example #2: Then the canvas should hold 1 element
 * Example #3: And the canvas should hold 0 elements
 * Example #4: Then the canvas should hold 12 elements
 * Example #5: And the canvas should hold 2 elements
 */
Then(/^the canvas should hold (\d+) elements?$/, async function (n) {
  const count = Number(n);
  const { held, scene } = await h.waitForScene(this, { count });
  if (!held) {
    const now = h.live(scene);
    throw h.failure(this.page, `The canvas should hold ${h.plural(count, 'element')}, but it holds ${now.length}.`, {
      found: h.describe(now),
      hint: 'deleted elements do not count, and a label of a shape counts as a text element.',
    });
  }
});

/**
 * Checks how many elements of one kind the canvas holds: rectangles, diamonds, ellipses, arrows, lines, texts (or
 * "text elements"), drawings (free-hand), images, frames.
 *
 * Example #1: Then the canvas should hold 1 rectangle
 * Example #2: Then the canvas should hold 2 ellipses
 * Example #3: And the canvas should hold 1 arrow
 * Example #4: Then the canvas should hold 0 diamonds
 * Example #5: And the canvas should hold 3 text elements
 */
Then(/^the canvas should hold (\d+) (rectangles?|diamonds?|ellipses?|arrows?|lines?|texts?|text elements?|drawings?|images?|frames?)$/, async function (n, kind) {
  const count = Number(n);
  const type = h.kindType(kind);
  const { held, scene } = await h.waitForScene(this, { count, type });
  if (!held) {
    const now = h.live(scene);
    throw h.failure(this.page, `The canvas should hold ${count} ${kind}, but it holds ${now.filter((e) => e.type === type).length}.`, {
      found: h.describe(now),
      hint: 'deleted elements do not count; a free-hand stroke is a "drawing", a label a "text element".',
    });
  }
});

/**
 * Checks that the canvas holds nothing (or nothing any more: deleted elements do not count).
 *
 * Example #1: Then the canvas should be empty
 * Example #2: And the canvas should be empty
 * Example #3: Then the canvas should be empty
 * Example #4: Given the canvas should be empty
 * Example #5: When the canvas should be empty
 */
Then(/^the canvas should be empty$/, async function () {
  const { held, scene } = await h.waitForScene(this, { count: 0 });
  if (!held) {
    throw h.failure(this.page, 'The canvas should be empty.', { found: h.describe(h.live(scene)), hint: 'clear it first: When I reset the canvas' });
  }
});

/**
 * Checks that a text element (or the label of a shape) on the canvas reads a text, letter case and white space
 * aside; or that none does.
 *
 * Example #1: Then the canvas should show the text "Plan for the week"
 * Example #2: And the canvas should not show the text "Draft"
 * Example #3: Then the canvas should show the text "Start"
 * Example #4: Then the canvas should not show the text "Removed note"
 * Example #5: And the canvas should show the text "Ship it"
 */
Then(/^the canvas should( not)? show the text "([^"]*)"$/, async function (not, text) {
  const { held, scene } = await h.waitForScene(this, not ? { hasNot: 'text', text: h.clean(text) } : { has: 'text', text: h.clean(text) });
  if (!held) {
    const texts = h.live(scene).filter((e) => e.type === 'text').map(h.textOf);
    throw h.failure(this.page, `The canvas should ${not ? 'not ' : ''}show the text "${text}".`, {
      found: `the texts ${h.listed(texts)}`,
      hint: 'a label of a shape counts as a text of the canvas; letter case and white space aside, the whole text must match.',
    });
  }
});

/**
 * Opens the main menu (the button at the top left) and waits for its items.
 *
 * Example #1: When I open the board menu
 * Example #2: And I open the board menu
 * Example #3: When we open the board menu
 * Example #4: Given I open the board menu
 * Example #5: Then I open the board menu
 */
When(/^(?:I |we )*open the board menu$/, async function () {
  await h.openMainMenu(this);
});

/**
 * Chooses an item of the main menu by the text a person reads, opening the menu first ("Open", "Save to...",
 * "Export image...", "Reset the canvas", "Help", "Find on canvas"…). A trailing "..." may be left out.
 *
 * Example #1: When I choose "Export image..." in the board menu
 * Example #2: When I choose "Reset the canvas" in the board menu
 * Example #3: And I choose "Save to" in the board menu
 * Example #4: When we choose "Help" in the board menu
 * Example #5: And I choose "Open" in the board menu
 */
When(/^(?:I |we )*choose "([^"]*)" in the board menu$/, async function (item) {
  await h.chooseInMainMenu(this, item);
});

/**
 * Checks that the main menu offers an item (or does not), opening the menu first.
 *
 * Example #1: Then the board menu should offer "Export image..."
 * Example #2: And the board menu should offer "Reset the canvas"
 * Example #3: Then the board menu should not offer "Delete everything"
 * Example #4: Then the board menu should offer "Open"
 * Example #5: And the board menu should offer "Save to..."
 */
Then(/^the board menu should( not)? offer "([^"]*)"$/, async function (not, item) {
  await h.openMainMenu(this);
  const items = await h.mainMenuItems(this.page);
  const wanted = h.clean(item).replace(/(\.\.\.|…)$/, '').toLowerCase();
  const has = items.some((t) => t.replace(/(\.\.\.|…)$/, '').toLowerCase() === wanted);
  if (has === Boolean(not)) {
    throw h.failure(this.page, `The board menu should ${not ? 'not ' : ''}offer "${item}".`, { found: h.listed(items), hint: 'write the item as the menu shows it; a trailing "..." may be left out.' });
  }
});

/**
 * Clears the canvas through the main menu ("Reset the canvas", then "Confirm" in the "Clear canvas" dialog) and
 * waits until the canvas is empty.
 *
 * Example #1: When I reset the canvas
 * Example #2: And I reset the canvas
 * Example #3: When we reset the canvas
 * Example #4: Given I reset the canvas
 * Example #5: Then I reset the canvas
 */
When(/^(?:I |we )*reset the canvas$/, async function () {
  await h.chooseInMainMenu(this, 'Reset the canvas');
  const box = await h.waitForDialog(this, 'Clear canvas');
  await h.press(this, box.getByRole('button', { name: 'Confirm', exact: true }), 'Confirm');
  const { held, scene } = await h.waitForScene(this, { count: 0 });
  if (!held) throw h.failure(this.page, 'The canvas was not cleared.', { found: h.describe(h.live(scene)) });
  this.whiteboardSlot = 0;
});

/**
 * Checks that a dialog of the app is open, by its title ("Clear canvas", "Export image", "Save to...", "Load from
 * file", "Error"…), or that none with that title is.
 *
 * Example #1: Then the "Clear canvas" board dialog should be open
 * Example #2: And the "Export image" board dialog should be open
 * Example #3: Then the "Load from file" board dialog should not be open
 * Example #4: Then the "Error" board dialog should be open
 * Example #5: And the "Save to..." board dialog should be open
 */
Then(/^the "([^"]*)" board dialog should( not)? be open$/, async function (title, not) {
  if (!not) {
    await h.waitForDialog(this, title);
    return;
  }
  const box = h.dialog(this.page).filter({ has: this.page.locator(h.DIALOG_TITLE, { hasText: title }) });
  try {
    await box.first().waitFor({ state: 'hidden', timeout: h.waitFor(this) });
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    throw h.failure(this.page, `The "${title}" board dialog should not be open, but it is.`, { hint: 'close it first: When I close the board dialog' });
  }
});

/**
 * Checks that the open dialog of the app says a text (a part of what it reads).
 *
 * Example #1: Then the board dialog should say "This will clear the whole canvas"
 * Example #2: And the board dialog should say "invalid file"
 * Example #3: Then the board dialog should say "Loading from a file will replace your existing content"
 * Example #4: Then the board dialog should say "Are you sure?"
 * Example #5: And the board dialog should say "Embed scene"
 */
Then(/^the board dialog should say "([^"]*)"$/, async function (text) {
  const box = h.dialog(this.page).first();
  try {
    await box.waitFor({ state: 'visible', timeout: h.waitFor(this) });
    await box.getByText(text).first().waitFor({ state: 'visible', timeout: h.waitFor(this) });
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    const said = await box.innerText().catch(() => '');
    throw h.failure(this.page, `The board dialog should say "${text}".`, { found: said ? `"${h.clean(said)}"` : 'no dialog', hint: 'the text must be part of what the dialog reads, letter case included.' });
  }
});

/**
 * Presses a button of the open dialog of the app, by its name ("Confirm", "Cancel", "Load from file"…), or closes
 * the dialog: with its close button where it has one, else with a click outside it, as a person does.
 *
 * Example #1: When I press "Cancel" in the board dialog
 * Example #2: When I press "Confirm" in the board dialog
 * Example #3: And I close the board dialog
 * Example #4: When we press "Load from file" in the board dialog
 * Example #5: When we close the board dialog
 */
When(/^(?:I |we )*(?:press "([^"]*)" in|close) the board dialog$/, async function (button) {
  const box = h.dialog(this.page).first();
  try {
    await box.waitFor({ state: 'visible', timeout: h.waitFor(this) });
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    throw h.failure(this.page, 'No dialog of the board is open.', { hint: 'open one first, for example: When I choose "Export image..." in the board menu' });
  }
  if (button) {
    const target = box.getByRole('button', { name: button, exact: true });
    try {
      await target.first().waitFor({ state: 'visible', timeout: h.waitFor(this) });
    } catch (err) {
      if (!h.isTimeout(err)) throw err;
      const names = await box.getByRole('button').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label') || x.textContent.trim()));
      throw h.failure(this.page, `The dialog has no "${button}" button.`, { found: h.listed(names), hint: 'use a button name as the dialog shows it.' });
    }
    await h.press(this, target, button);
    return;
  }
  const close = box.locator('.Modal__close, button[aria-label="Close"]');
  // The dialog is shown (waited for above) and draws its close button with it: a read of what it has, not a wait.
  if (await close.count()) {
    await h.press(this, close, 'Close', 'close what covers the dialog first.');
  } else {
    // No close button: a click outside the dialog closes it, as a person does. A click at a place of the
    // background, not on a control, so not clickLocator (which clicks an element's middle).
    const outside = this.page.locator('.Modal__background').first();
    await h.act(this, 'close the board dialog by clicking outside it',
      () => outside.click({ position: { x: 8, y: 8 }, timeout: h.waitFor(this) }));
  }
  try {
    await box.waitFor({ state: 'hidden', timeout: h.waitFor(this) });
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    throw h.failure(this.page, 'The dialog did not close.', { hint: 'it may wait for an answer: When I press "Cancel" in the board dialog' });
  }
});
