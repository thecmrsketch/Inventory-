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
      <div class="lb-sub">Full resolution, ready to share</div>
    </div>
    <div class="toast" id="toast" role="status" hidden></div>
  </div>
</main>
<script src="/assets/live.js"></script>
<script src="/assets/gallery.js"></script>
</body>
</html>
`;
}

module.exports = { galleryPage, formatEventDate, escapeHtml };
