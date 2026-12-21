'use strict';

// What this pack sets up for every page and scenario, and the entry point of the package (`main`). Not a step file.
//
// Files: in Chromium the whiteboard saves and opens files through the File System Access API (its file pickers),
// which a test browser cannot drive: no download comes and no file chooser opens. Firefox and WebKit have no such
// pickers, and there the app hands its files to the browser as downloads and takes them from the browser's file
// chooser. With worldParameters.whiteboard.fileAccess "download" (the default), every page this pack's World opens
// leaves those pickers out before the app loads, so the app does the same in Chromium; a person's own browser is not
// touched. "picker" keeps them (the file steps then cannot work in Chromium).
//
// The drawing places of a scenario start from the first one.

const { Before } = require('@cucumber/cucumber');
const { onNewPage } = require('webship-js/tests/step-definitions/webship');

onNewPage(async (world, page) => {
  const s = (world.parameters && world.parameters.whiteboard) || {};
  if ((s.fileAccess || 'download') !== 'download') return;
  await page.addInitScript(() => {
    for (const name of ['showOpenFilePicker', 'showSaveFilePicker', 'showDirectoryPicker']) {
      try { delete window[name]; } catch { /* not there */ }
    }
  });
});

Before(function () {
  this.whiteboardSlot = 0;
});
