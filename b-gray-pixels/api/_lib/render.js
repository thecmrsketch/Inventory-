// Renders the parts of the pages that the admin controls, from the content JSON.
// tools/build.py renders the same blocks the same way for the static pages (from seed.json);
// tools/check_render.js proves the two match. Blocks sit between <!--d:name--> and <!--/d:name-->.
const CFG = require('../../admin/config.json');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' }[c]));

function pic(p, sizes, eager = false) {
  const s = p.src, w = p.w, h = p.h, sw = Math.min(720, w);
  const load = eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  return `<picture><source type="image/avif" srcset="${esc(s)}-720.avif ${sw}w, ${esc(s)}-1440.avif ${w}w" sizes="${sizes}">` +
    `<img src="${esc(s)}-720.jpg" srcset="${esc(s)}-720.jpg ${sw}w, ${esc(s)}-1440.jpg ${w}w" sizes="${sizes}" ` +
    `width="${w}" height="${h}" alt="${esc(p.alt)}" ${load} decoding="async"></picture>`;
}
const ph = (p, sizes, eager, cls) => `<a class="${cls}" href="${esc(p.src)}-1440.jpg" data-avif="${esc(p.src)}-1440.avif" data-cat="${esc(p.cat)}">${pic(p, sizes, eager)}</a>`;
const GS = '(min-width: 1600px) 19vw, (min-width: 1100px) 24vw, (min-width: 700px) 32vw, 48vw';

function blocks(content) {
  const photos = (content.photos || []).filter(p => !p.hidden), reels = (content.reels || []).filter(r => !r.hidden);
  const home = photos.filter(p => !CFG.homeSkip.includes(p.cat));
  const wed = photos.filter(p => p.cat === 'Weddings' && !(CFG.wallSkip || []).includes(p.src));
  const n = CFG.homeCount;
  let spread = home.slice(0, n).map((p, i) => `<figure class="pf${i === 0 ? ' big' : ''}">${ph(p, i === 0 ? '(min-width: 900px) 50vw, 100vw' : '(min-width: 900px) 25vw, 50vw', false, 'ph zoom')}</figure>`).join('');
  const back = home[n] || home[0];
  if (back) spread += `<a class="pf more" href="/gallery">${pic(back, '25vw')}<b>See the full gallery</b><span>${photos.length} photographs <i aria-hidden="true">→</i></span></a>`;
  const pdata = JSON.stringify(home.map(p => ({ s: p.src, c: p.cat, a: p.alt, w: p.w, h: p.h, sw: Math.min(720, p.w) }))).replace(/</g, '\\u003c');
  return {
    spread, pdata: `<script type="application/json" id="photos">${pdata}</script>`,
    gcount: String(photos.length),
    gallery: photos.map((p, i) => `<figure class="g-item">${ph(p, GS, i < 8, 'ph zoom')}</figure>`).join(''),
    wall: wed.map(p => `<figure class="g-item reveal">${ph(p, '(min-width: 1100px) 31vw, 46vw', false, 'ph zoom')}</figure>`).join(''),
    rlscreens: reels.map((r, i) => `<figure class="rl-s${i === 0 ? ' on' : ''}" data-i="${i}">${pic(r, '(min-width: 900px) 360px, 80vw')}</figure>`).join(''),
    rlbars: reels.map(() => '<span><i></i></span>').join(''),
    rllist: reels.map((r, i) => `<li><a class="rl-it${i === 0 ? ' on' : ''}" href="${esc(r.link || CFG.reelLink)}" target="_blank" rel="noopener" data-i="${i}"><span class="rl-t">${esc(r.title)}</span><span class="rl-k">${esc(r.kind)}</span></a></li>`).join(''),
  };
}
// Swap every marked block in a page for the rendered one; blocks a page doesn't have are skipped.
function inject(html, content) {
  const b = blocks(content);
  return html.replace(/<!--d:([a-z]+)-->[\s\S]*?<!--\/d:\1-->/g, (m, k) => k in b ? `<!--d:${k}-->${b[k]}<!--/d:${k}-->` : m);
}
module.exports = { blocks, inject, esc, CFG };
