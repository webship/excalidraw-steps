'use strict';

// Drawing on the canvas: picking a tool, drawing shapes, arrows and lines, connecting two shapes with an arrow,
// adding a text or a label. A shape drawn without a place goes to the next free place on the visible canvas (right
// of the side panel, below the toolbar), so the shapes of a scenario never overlap. Each step waits until the scene
// the app keeps holds what was drawn.

const { When, Then } = require('@cucumber/cucumber');
const { fillLocator } = require('webship-js/tests/step-definitions/webship');
const h = require('./excalidraw-helpers');

/** Draws one element of a kind between two page points with its tool, and waits until the scene holds one more. */
async function drawWith(world, kind, from, to) {
  const before = h.live(await h.readScene(world.page)).filter((e) => e.type === kind).length;
  await h.pickTool(world, { rectangle: 'Rectangle', diamond: 'Diamond', ellipse: 'Ellipse', arrow: 'Arrow', line: 'Line', freedraw: 'Draw' }[kind]);
  await h.drag(world.page, from, to);
  const { held, scene } = await h.waitForScene(world, { count: before + 1, type: kind });
  if (!held) {
    throw h.failure(world.page, `Drawing a ${kind} left the canvas with ${h.live(scene).filter((e) => e.type === kind).length} of them (${before} before).`, {
      found: h.describe(h.live(scene)),
      hint: 'a dialog, a menu or the side panel may have taken the pointer; draw at another place.',
    });
  }
}

/** A page point from "x, y" on the canvas (pixels from its top left corner). */
async function canvasPoint(world, x, y) {
  const box = await h.canvas(world.page).boundingBox();
  return { x: box.x + Number(x), y: box.y + Number(y) };
}

/** The type of a shape a drawing step names. */
const SHAPE = { rectangle: 'rectangle', diamond: 'diamond', ellipse: 'ellipse', arrow: 'arrow', line: 'line' };

/**
 * Picks a tool of the toolbar by the name it shows ("Selection", "Hand", "Rectangle", "Diamond", "Ellipse",
 * "Arrow", "Line", "Draw", "Text", "Insert image", "Eraser") and waits until it is on.
 *
 * Example #1: When I pick the "Rectangle" tool
 * Example #2: When I pick the "Arrow" tool
 * Example #3: And I pick the "Selection" tool
 * Example #4: When we pick the "Text" tool
 * Example #5: And I pick the "Eraser" tool
 */
When(/^(?:I |we )*pick the "([^"]*)" tool$/, async function (name) {
  await h.pickTool(this, name);
});

/**
 * Checks which tool of the toolbar is on.
 *
 * Example #1: Then the "Selection" tool should be active
 * Example #2: And the "Rectangle" tool should be active
 * Example #3: Then the "Arrow" tool should be active
 * Example #4: Then the "Text" tool should be active
 * Example #5: And the "Hand" tool should be active
 */
Then(/^the "([^"]*)" tool should be active$/, async function (name) {
  const id = h.toolId(this.page, name);
  const on = await h.pollPage(this.page, (sel) => Boolean(document.querySelector(sel) && document.querySelector(sel).checked),
    `[data-testid="toolbar-${id}"]`, h.waitFor(this));
  if (!on) {
    throw h.failure(this.page, `The "${name}" tool should be active.`, { found: `the "${await h.activeTool(this.page)}" tool`, hint: 'after drawing, the app goes back to the "Selection" tool; pick one with: When I pick the "Rectangle" tool' });
  }
});

/**
 * Draws a shape, an arrow or a line with its tool at the next free place of the canvas, and waits until the canvas
 * holds it. After drawing, the toolbar goes back to the Selection tool, as the app does.
 *
 * Example #1: When I draw a rectangle
 * Example #2: When I draw an ellipse
 * Example #3: And I draw an arrow
 * Example #4: When we draw a diamond
 * Example #5: And I draw a line
 */
When(/^(?:I |we )*draw (?:a|an) (rectangle|diamond|ellipse|arrow|line)$/, async function (shape) {
  const place = await h.nextPlace(this);
  const kind = SHAPE[shape];
  const flat = kind === 'arrow' || kind === 'line';
  await drawWith(this, kind, { x: place.x1, y: flat ? (place.y1 + place.y2) / 2 : place.y1 },
    { x: place.x2, y: flat ? (place.y1 + place.y2) / 2 : place.y2 });
});

/**
 * Draws a shape, an arrow or a line between two points of the canvas (pixels from its top left corner), and waits
 * until the canvas holds it.
 *
 * Example #1: When I draw a rectangle from 400, 200 to 560, 300
 * Example #2: When I draw an arrow from 400, 400 to 700, 400
 * Example #3: And I draw an ellipse from 650, 200 to 800, 300
 * Example #4: When we draw a diamond from 300, 450 to 420, 560
 * Example #5: And I draw a line from 300, 600 to 600, 650
 */
When(/^(?:I |we )*draw (?:a|an) (rectangle|diamond|ellipse|arrow|line) from (\d+), ?(\d+) to (\d+), ?(\d+)$/, async function (shape, x1, y1, x2, y2) {
  await drawWith(this, SHAPE[shape], await canvasPoint(this, x1, y1), await canvasPoint(this, x2, y2));
});

/**
 * Draws a free-hand stroke with the Draw tool at the next free place of the canvas.
 *
 * Example #1: When I draw a free-hand stroke
 * Example #2: And I draw a free-hand stroke
 * Example #3: When we draw a free-hand stroke
 * Example #4: Given I draw a free-hand stroke
 * Example #5: Then I draw a free-hand stroke
 */
When(/^(?:I |we )*draw a free-hand stroke$/, async function () {
  const place = await h.nextPlace(this);
  await drawWith(this, 'freedraw', { x: place.x1, y: place.y2 }, { x: place.x2, y: place.y1 });
});

/**
 * Draws an arrow from one shape to another (the last of each kind on the canvas, or a shape with a text label:
 * "the rectangle "Start""), from edge to edge, so the app binds the arrow to both; waits until the arrow is bound.
 *
 * Example #1: When I connect the rectangle to the ellipse with an arrow
 * Example #2: When I connect the ellipse to the diamond with an arrow
 * Example #3: And I connect the diamond to the rectangle with an arrow
 * Example #4: When we connect the rectangle to the ellipse with an arrow
 * Example #5: And I connect the ellipse to the rectangle with an arrow
 */
When(/^(?:I |we )*connect the (rectangle|diamond|ellipse) to the (rectangle|diamond|ellipse) with an arrow$/, async function (fromKind, toKind) {
  const page = this.page;
  const { element: a, scene } = await h.waitForElement(this, fromKind, undefined, `${fromKind} to start the arrow from`);
  const { element: b } = await h.waitForElement(this, toKind, undefined, `${toKind} to end the arrow at`);
  if (a.id === b.id) throw h.failure(page, `The arrow needs two shapes; "the ${fromKind}" and "the ${toKind}" are the same one.`);
  const ca = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
  const cb = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  // From just inside the edge of one shape that faces the other, to just inside the facing edge of the other.
  const inset = (e, c, toward) => {
    const dx = toward.x - c.x;
    const dy = toward.y - c.y;
    if (Math.abs(dx) >= Math.abs(dy)) return { x: c.x + Math.sign(dx) * (e.width / 2 - 8), y: c.y };
    return { x: c.x, y: c.y + Math.sign(dy) * (e.height / 2 - 8) };
  };
  const from = await h.toPage(page, scene, ...Object.values(inset(a, ca, cb)));
  const to = await h.toPage(page, scene, ...Object.values(inset(b, cb, ca)));
  await drawWith(this, 'arrow', from, to);
  const bound = await h.pollPage(page, (ids) => {
    let els = [];
    try { els = JSON.parse(window.localStorage.getItem('excalidraw')) || []; } catch { /* not written yet */ }
    return els.some((e) => !e.isDeleted && e.type === 'arrow' && e.startBinding && e.endBinding
      && e.startBinding.elementId === ids[0] && e.endBinding.elementId === ids[1]);
  }, [a.id, b.id], h.waitFor(this));
  if (!bound) {
    throw h.failure(page, `The arrow was drawn, but it is not bound to the ${fromKind} and the ${toKind}.`, {
      hint: 'the shapes may be too close together for an arrow between them.',
    });
  }
});

/**
 * Checks that an arrow on the canvas starts at one shape and ends at another (it is bound to both).
 *
 * Example #1: Then an arrow should connect the rectangle to the ellipse
 * Example #2: And an arrow should connect the ellipse to the diamond
 * Example #3: Then an arrow should connect the diamond to the rectangle
 * Example #4: Then an arrow should connect the ellipse to the rectangle
 * Example #5: And an arrow should connect the rectangle to the diamond
 */
Then(/^an arrow should connect the (rectangle|diamond|ellipse) to the (rectangle|diamond|ellipse)$/, async function (fromKind, toKind) {
  const page = this.page;
  const held = await h.pollPage(page, (kinds) => {
    let els = [];
    try { els = JSON.parse(window.localStorage.getItem('excalidraw')) || []; } catch { /* not written yet */ }
    const byId = Object.fromEntries(els.filter((e) => !e.isDeleted).map((e) => [e.id, e]));
    return els.some((e) => !e.isDeleted && e.type === 'arrow' && e.startBinding && e.endBinding
      && byId[e.startBinding.elementId] && byId[e.startBinding.elementId].type === kinds[0]
      && byId[e.endBinding.elementId] && byId[e.endBinding.elementId].type === kinds[1]);
  }, [fromKind, toKind], h.waitFor(this));
  if (!held) {
    const scene = await h.readScene(page);
    const byId = Object.fromEntries(h.live(scene).map((e) => [e.id, e]));
    const arrows = h.live(scene).filter((e) => e.type === 'arrow').map((e) => {
      const s = e.startBinding && byId[e.startBinding.elementId];
      const t = e.endBinding && byId[e.endBinding.elementId];
      return `from ${s ? s.type : 'nothing'} to ${t ? t.type : 'nothing'}`;
    });
    throw h.failure(page, `No arrow connects the ${fromKind} to the ${toKind}.`, { found: arrows.length ? `arrows ${h.listed(arrows)}` : 'no arrow', hint: `connect them first: When I connect the ${fromKind} to the ${toKind} with an arrow` });
  }
});

/** Types a text in the text box the app has opened, and ends it with Escape; waits until the scene holds it. */
async function typeText(world, text, kind) {
  const page = world.page;
  const box = page.locator('textarea.excalidraw-wysiwyg');
  try {
    await box.waitFor({ state: 'visible', timeout: h.waitFor(world) });
  } catch (err) {
    if (!h.isTimeout(err)) throw err;
    throw h.failure(page, 'The text box did not open on the canvas.', { hint: 'a dialog or a menu may cover the canvas.' });
  }
  await fillLocator(page, box, text, 'the text box');
  await page.keyboard.press('Escape');
  await box.waitFor({ state: 'detached', timeout: h.waitFor(world) });
  const { held, scene } = await h.waitForScene(world, { has: 'text', text: h.clean(text) });
  if (!held) {
    throw h.failure(page, `The ${kind} "${text}" is not on the canvas.`, { found: h.describe(h.live(scene)) });
  }
}

/**
 * Adds a text with the Text tool at the next free place of the canvas (or at a point of it: pixels from its top
 * left corner), and waits until the canvas shows it.
 *
 * Example #1: When I add the text "Plan for the week"
 * Example #2: When I add the text "Start" at 400, 250
 * Example #3: And I add the text "Ship it"
 * Example #4: When we add the text "Notes"
 * Example #5: And I add the text "Done" at 700, 500
 */
When(/^(?:I |we )*add the text "([^"]*)"(?: at (\d+), ?(\d+))?$/, async function (text, x, y) {
  const place = x === undefined || x === null ? null : await canvasPoint(this, x, y);
  const where = place || await h.nextPlace(this).then((p) => ({ x: p.x1, y: p.y1 }));
  await h.pickTool(this, 'Text');
  await this.page.mouse.click(where.x, where.y);
  await typeText(this, text, 'text');
});

/**
 * Gives a shape a text label (a double click in the shape opens its text box), and waits until the canvas shows it.
 * The shape is the last of its kind on the canvas.
 *
 * Example #1: When I label the rectangle "Start"
 * Example #2: When I label the ellipse "Finish"
 * Example #3: And I label the diamond "Decide"
 * Example #4: When we label the rectangle "Draft"
 * Example #5: And I label the ellipse "Review"
 */
When(/^(?:I |we )*label the (rectangle|diamond|ellipse) "([^"]*)"$/, async function (kind, text) {
  const { element: e, scene } = await h.waitForElement(this, kind, undefined, `${kind} to label`);
  const centre = await h.toPage(this.page, scene, e.x + e.width / 2, e.y + e.height / 2);
  await this.page.mouse.dblclick(centre.x, centre.y);
  await typeText(this, text, 'label');
  const bound = await h.pollPage(this.page, (a) => {
    let els = [];
    try { els = JSON.parse(window.localStorage.getItem('excalidraw')) || []; } catch { /* not written yet */ }
    return els.some((t) => !t.isDeleted && t.type === 'text' && t.containerId === a.id
      && String(t.originalText || t.text).replace(/\s+/g, ' ').trim().toLowerCase() === a.text);
  }, { id: e.id, text: h.clean(text).toLowerCase() }, h.waitFor(this));
  if (!bound) throw h.failure(this.page, `The text "${text}" is on the canvas, but not as the label of the ${kind}.`);
});

/**
 * Checks that a shape on the canvas carries a text label.
 *
 * Example #1: Then the rectangle should be labelled "Start"
 * Example #2: And the ellipse should be labelled "Finish"
 * Example #3: Then the diamond should be labelled "Decide"
 * Example #4: Then the rectangle should be labelled "Draft"
 * Example #5: And the ellipse should be labelled "Review"
 */
Then(/^the (rectangle|diamond|ellipse) should be labelled "([^"]*)"$/, async function (kind, text) {
  const held = await h.pollPage(this.page, (a) => {
    let els = [];
    try { els = JSON.parse(window.localStorage.getItem('excalidraw')) || []; } catch { /* not written yet */ }
    const shapes = new Set(els.filter((e) => !e.isDeleted && e.type === a.kind).map((e) => e.id));
    return els.some((t) => !t.isDeleted && t.type === 'text' && shapes.has(t.containerId)
      && String(t.originalText || t.text).replace(/\s+/g, ' ').trim().toLowerCase() === a.text);
  }, { kind, text: h.clean(text).toLowerCase() }, h.waitFor(this));
  if (!held) {
    const scene = await h.readScene(this.page);
    const ids = new Set(h.live(scene).filter((e) => e.type === kind).map((e) => e.id));
    const labels = h.live(scene).filter((t) => t.type === 'text' && ids.has(t.containerId)).map(h.textOf);
    throw h.failure(this.page, `The ${kind} should be labelled "${text}".`, { found: labels.length ? `the labels ${h.listed(labels)}` : `no ${kind} with a label`, hint: `label it first: When I label the ${kind} "${text}"` });
  }
});
