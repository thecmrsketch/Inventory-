// HTML templates for guest-facing pages.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 'YYYY-MM-DD' -> 'Saturday, December 5, 2026'. Calendar arithmetic only, so no timezone shift.
function formatEventDate(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || '').trim());
  if (!m) return String(date || '').trim();
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  if (mo < 1 || mo > 12 || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) return String(date).trim();
  return `${WEEKDAYS[probe.getUTCDay()]}, ${MONTHS[mo - 1]} ${d}, ${y}`;
}

// Escapes the names, then sets a standalone "&" in italics.
const namesHtml = (names) => escapeHtml(names).replace(/ &amp; /, ' <i>&amp;</i> ');

const FONTS = 'https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400' +
  '&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap';

function galleryPage(event) {
  const date = formatEventDate(event.date);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${escapeHtml(event.names)} · The Portrait Studio</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="/assets/styles.css">
</head>
<body data-slug="${escapeHtml(event.slug)}">
<main class="screen" id="screen">
  <header class="g-head">
    <div class="g-eyebrow">The Portrait Studio</div>
    <h1 class="g-names">${namesHtml(event.names)}</h1>
    ${date ? `<div class="g-date">${escapeHtml(date)}</div>` : ''}
    <div class="g-status"><span class="dot"></span><span id="g-count">0 portraits</span><span class="sep">·</span><span>live</span></div>
  </header>
  <div class="g-scroll">
    <p class="g-hint">Find your portrait, tap it, and save it to your phone.</p>
    <div class="grid" id="grid"></div>
    <div class="g-foot">Photographed by The Content Studio</div>
  </div>
  <div class="lightbox" id="lb" role="dialog" aria-modal="true" aria-label="Portrait viewer" hidden>
    <div class="lb-top"><button type="button" id="lb-close">Close</button><span class="lb-frame" id="lb-frame"></span></div>
    <div class="lb-img"><img id="lb-img" alt="Portrait, full size"></div>
    <div class="lb-actions">
      <button type="button" class="btn-save" id="lb-save">Save to Photos</button>
      <div class="lb-sub">Full resolution. On iPhone you can also press and hold the photo and tap "Save to Photos".</div>
    </div>
    <div class="toast" id="toast" role="status" hidden></div>
  </div>
</main>
<script src="/assets/live.js"></script>
<script src="/assets/save.js"></script>
<script src="/assets/gallery.js"></script>
</body>
</html>
`;
}

const head = (title, css) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<style>${css}</style>
</head>`;

const shortUrl = (url) => url.replace(/^https?:\/\//, '');

const BASE_CSS = `*{box-sizing:border-box;margin:0}
:root{--display:"Bodoni Moda","Didot",Georgia,serif;--body:"Inter",system-ui,-apple-system,sans-serif;--mono:"IBM Plex Mono",ui-monospace,Menlo,monospace}
body{font-family:var(--body)}
.names i{font-style:italic}`;

// Full-screen reception TV: the two newest portraits side by side, names/QR/count in a side column.
function slideshowPage(event) {
  const css = `${BASE_CSS}
html,body{height:100%;background:#000;color:#fff;overflow:hidden;cursor:none}
.stage{position:absolute;inset:0 24% 0 0;display:flex;align-items:center;justify-content:center;gap:2.5%;padding:4% 3% 4% 4%}
.stage img{height:100%;max-width:48%;aspect-ratio:4/5;object-fit:cover;background:#111;transition:opacity 1.2s ease}
.stage img[hidden]{display:none}
.stage.fade img{opacity:0}
.empty{position:absolute;inset:0 24% 0 0;display:flex;align-items:center;justify-content:center;font:italic 400 2.4vw var(--display);color:#777}
.empty[hidden]{display:none}
.side{position:absolute;right:0;top:0;bottom:0;width:24%;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:5.5vh;padding:3%;text-align:center}
.names{font-family:var(--display);font-weight:400;font-size:2.6vw;line-height:1.1}
.qr{background:#fff;padding:6%;border-radius:.4vw;width:78%}
.qr img{width:100%;display:block}
.cta{font-size:1.25vw;letter-spacing:.05em;color:#ddd}
.count{font-family:var(--mono);font-size:1vw;color:#888}
@media (prefers-reduced-motion:reduce){.stage img{transition:none}}`;
  return `${head(`${event.names} · Slideshow`, css)}
<body data-slug="${escapeHtml(event.slug)}">
<div class="stage fade" id="stage"><img id="img-a" alt="Portrait" hidden><img id="img-b" alt="Portrait" hidden></div>
<div class="empty" id="empty">Portraits will appear here</div>
<aside class="side">
  <div class="names">${namesHtml(event.names)}</div>
  <div class="qr"><img src="/g/${encodeURIComponent(event.slug)}/qr.svg" alt="QR code for the gallery"></div>
  <div class="cta">Scan to save your portrait</div>
  <div class="count" id="count"></div>
</aside>
<script src="/assets/live.js"></script>
<script src="/assets/slideshow.js"></script>
</body>
</html>
`;
}

// 5x7in printed sign for the photo station.
function signPage(event, url) {
  const css = `${BASE_CSS}
@page{size:5in 7in;margin:0}
html,body{background:#fff;color:#111}
.sign{width:5in;height:7in;margin:0 auto;padding:.5in .45in;display:flex;flex-direction:column;align-items:center;justify-content:space-between;text-align:center}
.eyebrow{font-size:9pt;letter-spacing:.22em;text-transform:uppercase;color:#555;font-weight:500}
.names{font-family:var(--display);font-weight:400;font-size:34pt;line-height:1.08;margin-top:.12in}
.qr{width:3.1in;height:3.1in}
.qr img{width:100%;height:100%;display:block}
.cta{font-size:15pt;font-weight:500;letter-spacing:.02em}
.url{font-family:var(--mono);font-size:10pt;color:#333;margin-top:.08in;word-break:break-all}
.foot{font-size:8pt;letter-spacing:.08em;color:#777}
@media screen{body{background:#e8e8e6;padding:24px}.sign{background:#fff;box-shadow:0 2px 14px rgba(0,0,0,.18)}}
@media print{body{padding:0}}`;
  return `${head(`${event.names} · Sign`, css)}
<body>
<main class="sign">
  <div><div class="eyebrow">The Portrait Studio</div><div class="names">${namesHtml(event.names)}</div></div>
  <div class="qr"><img src="/g/${encodeURIComponent(event.slug)}/qr.svg" alt="QR code for the gallery"></div>
  <div><div class="cta">Scan to save your portrait</div><div class="url">${escapeHtml(shortUrl(url))}</div></div>
  <div class="foot">Photographed by The Content Studio</div>
</main>
</body>
</html>
`;
}

// US Letter sheet of 3.5x2in cards, 2 across by 4 down, centred on the page.
function cardsPage(event, url) {
  const css = `${BASE_CSS}
@page{size:letter;margin:0}
html,body{background:#fff;color:#111}
.sheet{width:8.5in;height:11in;margin:0 auto;display:grid;grid-template-columns:repeat(2,3.5in);grid-template-rows:repeat(4,2in);justify-content:center;align-content:center}
.card{width:3.5in;height:2in;padding:.16in .18in;border:1px dashed #bbb;display:flex;align-items:center;gap:.14in}
.qr{width:1.35in;height:1.35in;flex:none}
.qr img{width:100%;height:100%;display:block}
.txt{display:flex;flex-direction:column;gap:.05in;min-width:0}
.eyebrow{font-size:5.5pt;letter-spacing:.2em;text-transform:uppercase;color:#666;font-weight:500}
.names{font-family:var(--display);font-weight:400;font-size:15pt;line-height:1.1}
.cta{font-size:8pt;font-weight:500}
.url{font-family:var(--mono);font-size:5.8pt;color:#444;word-break:break-all}
@media screen{body{background:#e8e8e6;padding:24px}.sheet{background:#fff;box-shadow:0 2px 14px rgba(0,0,0,.18)}}
@media print{body{padding:0}.card{border-color:#ddd}}`;
  const card = `<div class="card">
    <div class="qr"><img src="/g/${encodeURIComponent(event.slug)}/qr.svg" alt="QR code for the gallery"></div>
    <div class="txt"><div class="eyebrow">The Portrait Studio</div><div class="names">${namesHtml(event.names)}</div>
    <div class="cta">Scan to save your portrait</div><div class="url">${escapeHtml(shortUrl(url))}</div></div>
  </div>`;
  return `${head(`${event.names} · Table cards`, css)}
<body>
<main class="sheet">
  ${Array(8).fill(card).join('\n  ')}
</main>
</body>
</html>
`;
}

module.exports = { galleryPage, slideshowPage, signPage, cardsPage, formatEventDate, escapeHtml, FONTS };
