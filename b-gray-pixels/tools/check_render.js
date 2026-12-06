// Proves api/_lib/render.js (live site) and tools/build.py (static pages) draw the same markup:
// renders seed.json with the JS renderer and compares every marked block in the built pages.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { blocks } = require(path.join(ROOT, 'api/_lib/render.js'));
const b = blocks(JSON.parse(fs.readFileSync(path.join(ROOT, 'seed.json'), 'utf8')));
let bad = 0, n = 0;
for (const page of ['index.html', 'gallery.html', 'weddings.html']) {
  const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
  for (const [, k, inner] of html.matchAll(/<!--d:([a-z]+)-->([\s\S]*?)<!--\/d:\1-->/g)) {
    n++; if (inner !== b[k]) { bad++; let i = 0; while (inner[i] === b[k][i]) i++; console.log(`${page} [${k}] differs at ${i}:\n  built: ${inner.slice(i - 40, i + 80)}\n  js:    ${b[k].slice(i - 40, i + 80)}`); }
  }
}
console.log(bad ? `${bad} of ${n} blocks differ` : `all ${n} blocks match`); process.exit(bad ? 1 : 0);
