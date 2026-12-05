// Builds the static site into dist/. Run with: node build.mjs
//
// Pages live in src/pages and are wrapped with src/layout.html.
// Lists (books, messages, press, gallery) come from src/data/*.json.
// Photos: drop a file into assets/img/ with the expected name and rebuild;
// the placeholder is replaced by the photo. MISSING.md lists what is still outstanding.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const DRAFT = false; // set to false once the Bishop's office has approved the content

const read = (p) => readFileSync(join(root, p), 'utf8');
const data = (name) => JSON.parse(read(`src/data/${name}.json`));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const layout = read('src/layout.html');
const out = join(root, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'assets'), join(out, 'assets'), { recursive: true });

const missing = { photos: [], details: [] };

// A photo if the file has been supplied, otherwise a labelled placeholder.
function img(file, alt, ratio = '4/3', kind = 'Photo') {
  if (existsSync(join(root, 'assets/img', file))) {
    return `<img class="photo" style="aspect-ratio:${ratio}" src="assets/img/${file}" alt="${esc(alt)}" loading="lazy">`;
  }
  missing.photos.push(`\`assets/img/${file}\` — ${alt}`);
  return `<div class="placeholder" style="aspect-ratio:${ratio}" role="img" aria-label="${esc(kind)} to come: ${esc(alt)}"><span>${kind} to come</span>${esc(alt)}</div>`;
}

// A YouTube embed if the video id has been supplied, otherwise a placeholder.
function video(m) {
  if (m.textOnly) return '<div class="text-only">Written address</div>';
  if (m.youtubeId) {
    return `<a class="video" href="https://www.youtube.com/watch?v=${m.youtubeId}"><img src="https://i.ytimg.com/vi/${m.youtubeId}/hqdefault.jpg" alt="" loading="lazy"><span>Watch on YouTube</span></a>`;
  }
  missing.details.push(`Video link for the message "${m.title}" (add \`youtubeId\` in src/data/messages.json)`);
  return `<div class="placeholder video-slot" role="img" aria-label="Video to come: ${esc(m.title)}"><span>Video to come</span>${esc(m.title)}</div>`;
}

const books = data('books');
const messages = data('messages');
const press = data('press');
const gallery = data('gallery');
const events = data('events');
const channel = data('channel');
const channelCard = (v) => `<li class="message"><a class="video" href="https://www.youtube.com/watch?v=${v.id}"><img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="" loading="lazy"><span>Watch on YouTube</span></a><div><h3>${esc(v.title)}</h3><p class="meta">${v.date}. ${esc(v.series)}.</p></div></li>`;

// A book cover if the file has been supplied, otherwise a plain typographic cover.
function cover(b) {
  const file = `book-${b.slug}.jpg`;
  if (existsSync(join(root, 'assets/img', file))) return img(file, `Cover of ${b.title}`, '2/3', 'Cover');
  missing.photos.push(`\`assets/img/${file}\` — Cover of ${b.title}`);
  return `<div class="cover" aria-hidden="true"><strong>${b.title}</strong><span>N.A. Tackie-Yarboi</span></div>`;
}
const bookCard = (b) => `<li><a href="book-${b.slug}.html">${cover(b)}<strong>${b.title}</strong></a><span>${b.theme}</span></li>`;

const messageCard = (m) => `<li class="message">
  ${video(m)}
  <div>
    <h3>${m.title}</h3>
    <p class="meta">${m.date}. ${m.occasion}.</p>
    <p>${m.summary}</p>
    ${m.readUrl ? `<p><a href="${m.readUrl}">${m.readLabel}</a></p>` : ''}
  </div>
</li>`;

const blocks = {
  books: () => `<ul class="book-grid">${books.map(bookCard).join('')}</ul>`,
  messages: () => `<ul class="messages">${messages.map(messageCard).join('')}</ul>`,
  messageCards: () => `<ul class="card-row">${messages.filter((m) => m.youtubeId).slice(0, 3).map(messageCard).join('')}</ul>`,
  heroMessage: () => { const v = channel.videos[0]; return `<a class="hero-card" href="https://www.youtube.com/watch?v=${v.id}"><img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt=""><strong>${esc(v.title)}</strong><span>${v.date}</span><em>Watch</em></a>`; },
  channelCards: () => `<ul class="card-row three">${channel.videos.map(channelCard).join('')}</ul>`,
  channelLatest: () => `<ul class="card-row three">${channel.videos.slice(0, 3).map(channelCard).join('')}</ul>`,
  latestMessage: () => `<ul class="messages">${messageCard(messages[0])}</ul>`,
  press: () => [...new Set(press.map((p) => p.year))].map((year) => `<h3 class="year">${year}</h3><ul class="press">${press.filter((p) => p.year === year).map((p) => `<li><a href="${p.url}">${p.title}</a><span>${p.outlet}, ${p.date} ${p.year}</span></li>`).join('')}</ul>`).join(''),
  events: () => `<ul class="events-list">${events.map((e) => {
    if (!e.when) missing.details.push(`Dates for the event "${e.title}" (src/data/events.json)`);
    return `<li><h3>${e.title}</h3><p class="meta">${e.when || 'Dates to be announced'}. ${e.where}.</p><p>${e.summary}</p></li>`;
  }).join('')}</ul>`,
  gallery: () => !gallery.length ? '<p class="lede">Photographs will be added here soon.</p>' : `<ul class="gallery">${gallery.map((g) => `<li><figure>${img(g.file, g.caption, g.ratio).replace('class="photo"', g.cutout ? 'class="photo cutout"' : 'class="photo"')}<figcaption>${g.caption}</figcaption></figure></li>`).join('')}</ul>`,
};

const draftBar = DRAFT
  ? '<p class="draft-bar">Draft for review. This site has not yet been approved by the Bishop\'s office.</p>'
  : '';

function render(file, meta, body, navFile = file) {
  body = body
    .replace(/\{\{img:([^|}]+)\|([^|}]+)(?:\|([^}]+))?\}\}/g, (_, f, alt, ratio) => img(f.trim(), alt.trim(), ratio?.trim()))
    .replace(/\{\{(\w+)\}\}/g, (m, name) => (blocks[name] ? blocks[name]() : m));
  const bodyClass = meta.bodyClass || 'inner';
  if (bodyClass === 'inner' && body.includes('<section class="page-head">')) {
    const label = file.startsWith('book-') ? 'Books' : meta.title.split(' | ')[0];
    const words = ['Purpose', 'Heaven on earth', 'The church that solves problems', 'Prosperity as a tool', 'Raising leaders'];
    const run = words.map((w) => `<span>${w}</span><i>✦</i>`).join('');
    body = body
      .replace('<section class="page-head">', `<section class="page-head">\n  <p class="eyebrow">${label}</p>`)
      .replace('</section>', `</section>\n<div class="ticker" aria-hidden="true"><div>${run}${run}</div></div>`);
  }
  const html = layout
    .replaceAll('{{title}}', meta.title)
    .replaceAll('{{description}}', meta.description)
    .replaceAll('{{bodyClass}}', bodyClass)
    .replace('{{draftBar}}', draftBar)
    .replace('{{content}}', body)
    .replace(`href="${navFile}"`, `href="${navFile}" aria-current="page"`);
  writeFileSync(join(out, file), html);
}

for (const file of readdirSync(join(root, 'src/pages'))) {
  const meta = {};
  const body = read(`src/pages/${file}`).replace(/^<!--([\s\S]*?)-->\s*/, (_, block) => {
    for (const line of block.trim().split('\n')) {
      const i = line.indexOf(':');
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    return '';
  });
  render(file, meta, body);
}

// One page per book
for (const b of books) {
  const detail = (label, value, what) => {
    if (!value) missing.details.push(`${what} for the book "${b.title}" (src/data/books.json)`);
    return `<div><dt>${label}</dt><dd>${value || 'To be added'}</dd></div>`;
  };
  if (!b.description) missing.details.push(`Description for the book "${b.title}" (src/data/books.json)`);
  if (!b.buyUrl) missing.details.push(`Where to buy the book "${b.title}" (src/data/books.json)`);
  const body = `<section class="page-head">
  <h1>${b.title}</h1>
  ${b.subtitle ? `<p>${b.subtitle}</p>` : ''}
</section>
<section class="section white">
  <div class="book-page">
    ${cover(b)}
    <div class="prose">
      <h2>About this book</h2>
      <p>${b.description || 'A description of this book will be added here.'}</p>
      <dl class="facts">
        <div><dt>Author</dt><dd>Bishop N.A. Tackie-Yarboi</dd></div>
        <div><dt>Theme</dt><dd>${b.theme}</dd></div>
        ${detail('Published', b.year, 'Year of publication')}
        ${detail('Publisher', b.publisher, 'Publisher')}
      </dl>
      <p class="after">${b.buyUrl ? `<a class="button" href="${b.buyUrl}">Buy this book</a>` : '<a class="button" href="https://vbcint.org/contact-us/">Ask the church office for a copy</a>'}</p>
      <p><a href="books.html">See all the books</a></p>
    </div>
  </div>
</section>`;
  render(`book-${b.slug}.html`, { title: `${b.title} | Bishop N.A. Tackie-Yarboi`, description: `${b.title}, a book by Bishop N.A. Tackie-Yarboi.` }, body, 'books.html');
}

const uniq = (a) => [...new Set(a)];
writeFileSync(join(root, 'MISSING.md'), `# Still needed for the site

This file is rewritten every time the site is built. It lists every placeholder still showing.

## Photos and covers (${uniq(missing.photos).length})

Save each file under the exact name shown, then run \`node build.mjs\`.

${uniq(missing.photos).map((m) => `- [ ] ${m}`).join('\n')}

## Details (${uniq(missing.details).length})

${uniq(missing.details).map((m) => `- [ ] ${m}`).join('\n')}
`);
console.log(`Built ${readdirSync(out).filter((f) => f.endsWith('.html')).length} pages. ${uniq(missing.photos).length} photos and ${uniq(missing.details).length} details still to come (see MISSING.md).`);
