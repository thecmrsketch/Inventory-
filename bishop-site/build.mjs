// Builds the static site: wraps each file in src/pages with src/layout.html
// and writes the result to dist/. Run with: node build.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const DRAFT = true; // set to false once the Bishop's office has approved the content

const layout = readFileSync(join(root, 'src/layout.html'), 'utf8');
const out = join(root, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'assets'), join(out, 'assets'), { recursive: true });

const draftBar = DRAFT
  ? '<p class="draft-bar">Draft for review. This site has not yet been approved by the Bishop\'s office.</p>'
  : '';

for (const file of readdirSync(join(root, 'src/pages'))) {
  const raw = readFileSync(join(root, 'src/pages', file), 'utf8');
  const meta = {};
  const body = raw.replace(/^<!--([\s\S]*?)-->\s*/, (_, block) => {
    for (const line of block.trim().split('\n')) {
      const i = line.indexOf(':');
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    return '';
  });
  const html = layout
    .replaceAll('{{title}}', meta.title)
    .replaceAll('{{description}}', meta.description)
    .replaceAll('{{bodyClass}}', meta.bodyClass || '')
    .replace('{{draftBar}}', draftBar)
    .replace('{{content}}', body)
    .replace(`href="${file}"`, `href="${file}" aria-current="page"`);
  writeFileSync(join(out, file), html);
  console.log('built', file);
}
