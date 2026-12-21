#!/usr/bin/env node
'use strict';

// Makes the whiteboard's official build self-contained, so that a test site sends nothing off the machine:
//
//   node site/localize-build.js <folder of the build>
//
// The official image serves a build made for the public site: its fonts come from a content network (the
// EXCALIDRAW_ASSET_PATH list of index.html, the font preloads and the stylesheet's font URLs) and index.html loads
// a page-view counter from a third-party host. The build ships the same fonts itself, so this:
//   - points every content-network URL at the site's own root ("/");
//   - leaves out the script that loads the page-view counter;
//   - serves the weights of the interface font the build does not ship (fonts/Assistant/*) with the regular face it
//     does ship (Assistant-Regular.woff2), so no font request answers 404.
// Running it again changes nothing.

const fs = require('fs');
const path = require('path');

const dir = path.resolve(process.argv[2] || '.');
const index = path.join(dir, 'index.html');
if (!fs.existsSync(index)) {
  console.error(`No index.html in ${dir}: give the folder of the whiteboard's build.`);
  process.exit(1);
}

const CDN = /https:\/\/[a-z0-9.-]*cdn\.digitaloceanspaces\.com\/oss\//g;
const changed = [];

function rewrite(file, fn) {
  const before = fs.readFileSync(file, 'utf8');
  const after = fn(before);
  if (after !== before) {
    fs.writeFileSync(file, after);
    changed.push(path.relative(dir, file));
  }
}

rewrite(index, (html) => html
  .replace(CDN, '/')
  // The asset path list then reads ["/", "/"]: one entry is enough.
  .replace(/window\.EXCALIDRAW_ASSET_PATH\s*=\s*\[\s*"\/",\s*"\/",?\s*\]/, 'window.EXCALIDRAW_ASSET_PATH = ["/"]')
  // The inline script that adds the page-view counter's script tag.
  .replace(/<script>(?:(?!<\/script>)[\s\S])*?simpleanalytics(?:(?!<\/script>)[\s\S])*?<\/script>/g, ''));

const assets = path.join(dir, 'assets');
for (const name of fs.existsSync(assets) ? fs.readdirSync(assets) : []) {
  if (/\.(css|js)$/.test(name)) rewrite(path.join(assets, name), (text) => text.replace(CDN, '/'));
}

const regular = path.join(dir, 'Assistant-Regular.woff2');
if (fs.existsSync(regular)) {
  const folder = path.join(dir, 'fonts', 'Assistant');
  fs.mkdirSync(folder, { recursive: true });
  for (const weight of ['Regular', 'Medium', 'SemiBold', 'Bold']) {
    const file = path.join(folder, `Assistant-${weight}.woff2`);
    if (!fs.existsSync(file)) {
      fs.copyFileSync(regular, file);
      changed.push(path.relative(dir, file));
    }
  }
}

const left = fs.readFileSync(index, 'utf8');
if (/simpleanalytics|cdn\.digitaloceanspaces\.com/.test(left)) {
  console.error('index.html still names an outside host: the build has changed; look at localize-build.js.');
  process.exit(1);
}
console.log(changed.length ? `Localized the build in ${dir}: ${changed.join(', ')}` : `The build in ${dir} is already local.`);
