// Admin page: sign-in (same cookie pattern as the Inventory app), event setup, archive, unhide.
const crypto = require('node:crypto');
const express = require('express');
const { escapeHtml, formatEventDate, FONTS } = require('./pages');
const { publicView } = require('./views');

const COOKIE = 'portraits_session';
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;
const MAX_TRACKED_IPS = 1000;
const NO_PASSWORD = 'Set APP_PASSWORD to use the admin page';

const CSS = `*{box-sizing:border-box}
:root{--display:"Bodoni Moda","Didot",Georgia,serif;--body:"Inter",system-ui,-apple-system,sans-serif;--mono:"IBM Plex Mono",ui-monospace,Menlo,monospace}
html{background:#fff;color-scheme:light}
body{margin:0;font-family:var(--body);font-size:15px;line-height:1.5;color:#111;background:#fff}
main{max-width:860px;margin:0 auto;padding:28px 18px 60px}
h1{font-family:var(--display);font-weight:400;font-size:30px;margin:4px 0 2px}
h2{font-family:var(--display);font-weight:400;font-size:24px;margin:0}
h3{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#777;font-weight:500;margin:18px 0 8px}
.eyebrow{font-size:10.5px;letter-spacing:.22em;text-transform:uppercase;color:#777}
.top{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
a{color:#111}
label{display:block;font-size:12px;color:#555;margin:10px 0 4px}
input[type=text],input[type=password],input[type=date],textarea{width:100%;font:inherit;padding:10px 12px;border:1px solid #ccc;border-radius:8px;background:#fff;color:#111}
textarea{font-family:var(--mono);font-size:12px;word-break:break-all}
button{font:inherit;cursor:pointer;border-radius:8px;padding:9px 14px;border:1px solid #111;background:#fff;color:#111}
button.primary{background:#111;color:#fff;font-weight:600}
button.danger{border-color:#a11;color:#a11}
button:disabled{opacity:.4;cursor:not-allowed}
button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid #111;outline-offset:2px}
.card{border:1px solid #e3e3e3;border-radius:12px;padding:18px;margin:16px 0}
.card.archived{opacity:.5;background:#f6f6f6}
.date{font-size:13px;color:#777}
.mono{font-family:var(--mono);font-size:12px;color:#666}
.links{display:flex;flex-wrap:wrap;gap:8px 16px;margin:10px 0}
.err{background:#fdecec;color:#7a1010;border-radius:8px;padding:10px 12px;margin:12px 0}
.ok{background:#eef6ef;color:#14502a;border-radius:8px;padding:10px 12px;margin:12px 0}
.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.row input{flex:1;min-width:200px;width:auto}
.hidden-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}
.hidden-grid figure{margin:0}
.hidden-grid img{width:100%;aspect-ratio:4/5;object-fit:cover;background:#f0f0f0;border-radius:6px;display:block}
.hidden-grid figcaption{font-family:var(--mono);font-size:11px;color:#666;margin:4px 0;word-break:break-all}
details{margin-top:14px}
summary{cursor:pointer;color:#a11;font-size:14px}
[hidden]{display:none!important}`;

const shell = (title, body, script = '') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<style>${CSS}</style>
</head>
<body>
<main>
${body}
</main>
${script ? `<script>${script}</script>` : ''}
</body>
</html>
`;

const notConfiguredPage = () => shell('Admin', `<div class="eyebrow">The Portrait Studio</div><h1>Admin</h1>
<div class="err">${NO_PASSWORD}.</div>`);

function loginPage({ next = '/admin', error = '' } = {}) {
  return shell('Sign in', `<div class="eyebrow">The Portrait Studio</div><h1>Admin sign-in</h1>
${error ? `<div class="err" role="alert">${escapeHtml(error)}</div>` : ''}
<form method="post" action="/login" class="card">
  <input type="hidden" name="next" value="${escapeHtml(next)}">
  <label for="pw">Password</label>
  <input id="pw" type="password" name="password" autocomplete="current-password" autofocus required>
  <p><button class="primary" type="submit">Sign in</button></p>
</form>`);
}

// Copy button: clipboard API first, then a selectable textarea as fallback.
const ADMIN_SCRIPT = `
document.querySelectorAll('[data-copy]').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var box = document.getElementById(btn.getAttribute('data-copy'));
    var done = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy uploader setup code'; }, 2000); };
    var fallback = function () {
      box.hidden = false; box.focus(); box.select();
      try { if (document.execCommand('copy')) { done(); return; } } catch (e) {}
      btn.textContent = 'Select the code below and copy it';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(box.value).then(done, fallback);
    } else { fallback(); }
  });
});
document.querySelectorAll('[data-confirm-names]').forEach(function (input) {
  var form = input.form, btn = form.querySelector('button[type=submit]');
  var check = function () { btn.disabled = input.value.trim() !== input.getAttribute('data-confirm-names'); };
  input.addEventListener('input', check); check();
});`;

function eventCard({ event, setupCode, photos, created }) {
  const names = escapeHtml(event.names);
  const date = formatEventDate(event.date);
  const head = `<div class="top"><h2>${names}</h2><span class="date">${escapeHtml(date)}</span></div>`;
  if (event.archived_at) {
    return `<section class="card archived">${head}<div class="mono">Archived ${escapeHtml(event.archived_at.slice(0, 10))}. Photos deleted.</div></section>`;
  }
  const s = encodeURIComponent(event.slug);
  const hidden = photos.filter((p) => p.hidden);
  const hiddenHtml = hidden.length ? `<h3>Hidden photos (${hidden.length})</h3><div class="hidden-grid">${hidden.map((p) => `
    <figure><img src="/admin/events/${s}/photos/${p.id}/thumb.jpg" alt="Hidden photo ${escapeHtml(p.file_name)}" loading="lazy">
    <figcaption>${escapeHtml(p.file_name)}</figcaption>
    <form method="post" action="/admin/events/${s}/photos/${p.id}/unhide"><button type="submit">Unhide</button></form></figure>`).join('')}</div>` : '';
  return `<section class="card" id="${escapeHtml(event.slug)}">${head}
  <div class="mono">${escapeHtml(event.slug)}</div>
  ${created ? '<div class="ok">Event created. Copy the uploader setup code below.</div>' : ''}
  <div class="links">
    <a href="/g/${s}">Gallery</a><a href="/g/${s}/slideshow">Slideshow</a>
    <a href="/g/${s}/sign">QR sign</a><a href="/g/${s}/cards">Table cards</a>
  </div>
  <h3>Uploader</h3>
  <button type="button" class="primary" data-copy="code-${event.id}">Copy uploader setup code</button>
  <textarea id="code-${event.id}" rows="3" readonly hidden aria-label="Uploader setup code">${escapeHtml(setupCode)}</textarea>
  ${hiddenHtml}
  <details><summary>Archive this event</summary>
    <form method="post" action="/admin/events/${s}/archive">
      <p>This deletes the event's photos and turns the gallery link off. It cannot be undone. Type <b>${names}</b> to confirm.</p>
      <div class="row"><input type="text" name="confirm" data-confirm-names="${names}" autocomplete="off" aria-label="Type the names to confirm" placeholder="${names}">
      <button type="submit" class="danger">Archive and delete photos</button></div>
    </form>
  </details>
</section>`;
}

function adminPage({ events, setupCodeFor, photosFor, error, created }) {
  return shell('Admin · The Portrait Studio', `<div class="top"><div><div class="eyebrow">The Portrait Studio</div><h1>Galleries</h1></div>
<a href="/logout">Sign out</a></div>
${error ? `<div class="err" role="alert">${escapeHtml(error)}</div>` : ''}
<form method="post" action="/admin/events" class="card">
  <h3 style="margin-top:0">New wedding</h3>
  <label for="names">Names (as shown to guests)</label>
  <input id="names" type="text" name="names" placeholder="Amelia &amp; James" required maxlength="120">
  <label for="date">Date</label>
  <input id="date" type="date" name="date">
  <p><button class="primary" type="submit">Create gallery</button></p>
</form>
${events.map((event) => eventCard({
    event, created: created === event.slug,
    setupCode: event.archived_at ? '' : setupCodeFor(event),
    photos: event.archived_at ? [] : photosFor(event),
  })).join('\n') || '<p class="mono">No events yet.</p>'}`, ADMIN_SCRIPT);
}

function mountAdmin(app, { db, storage, bus, password, baseUrl }) {
  const configured = typeof password === 'string' && password.trim() !== '';
  const secret = configured ? password.trim() : '';
  const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();
  const token = configured ? crypto.createHmac('sha256', secret).update('portraits-session-v1').digest('base64url') : '';
  const failures = new Map(); // ip -> [timestamps], slows down password guessing

  const signedIn = (req) => {
    if (!configured) return false;
    const c = (req.headers.cookie || '').split(/;\s*/).find((x) => x.startsWith(COOKIE + '='));
    const v = c ? c.slice(COOKIE.length + 1) : '';
    return v.length === token.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(token));
  };
  const safeNext = (n) => (typeof n === 'string' && /^\/(?!\/)/.test(n) ? n : '/admin');

  // POST forms must come from this site: Origin (or Referer) host has to match ours.
  const sameOrigin = (req, res, next) => {
    const from = req.get('origin') || req.get('referer') || '';
    let host = '';
    try { host = new URL(from).host; } catch { /* missing or malformed */ }
    if (host && host === req.get('host')) return next();
    res.status(403).type('text/plain').send('Forbidden: request did not come from this site.');
  };
  const form = express.urlencoded({ extended: false, limit: '10kb' });

  const needConfig = (req, res, next) => (configured ? next() : res.status(503).type('html').send(notConfiguredPage()));
  const needLogin = (req, res, next) => {
    if (signedIn(req)) return next();
    if (req.method === 'GET') return res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
    return res.status(401).type('text/plain').send('Sign in first.');
  };
  const admin = [needConfig, needLogin];
  const noStore = (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); };

  app.get('/login', needConfig, noStore, (req, res) => {
    if (signedIn(req)) return res.redirect(safeNext(req.query.next));
    res.type('html').send(loginPage({ next: safeNext(req.query.next) }));
  });
  app.post('/login', needConfig, noStore, sameOrigin, form, (req, res) => {
    const now = Date.now();
    const recent = (failures.get(req.ip) || []).filter((t) => now - t < WINDOW_MS);
    const next = safeNext(req.body.next);
    if (recent.length >= MAX_FAILURES) {
      return res.status(429).type('html').send(loginPage({ next, error: 'Too many attempts. Wait 15 minutes and try again.' }));
    }
    const ok = crypto.timingSafeEqual(hash(String(req.body.password || '').trim()), hash(secret));
    if (!ok) {
      recent.push(now);
      failures.delete(req.ip); // re-insert so Map order is oldest-activity first
      failures.set(req.ip, recent);
      for (const [ip, times] of failures) { // drop stale entries, then cap the size
        if (times[times.length - 1] <= now - WINDOW_MS) failures.delete(ip); else break;
      }
      while (failures.size > MAX_TRACKED_IPS) failures.delete(failures.keys().next().value);
      return res.status(401).type('html').send(loginPage({ next, error: 'That password is not right.' }));
    }
    failures.delete(req.ip);
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 365 * 24 * 3600 * 1000, path: '/' });
    res.redirect(next);
  });
  app.get('/logout', (req, res) => {
    res.clearCookie(COOKIE, { path: '/' });
    res.redirect('/login');
  });

  const setupCodeFor = (req) => (event) => Buffer.from(JSON.stringify({
    server: baseUrl(req), slug: event.slug, token: event.upload_token,
  })).toString('base64url');

  const render = (req, res, status = 200, extra = {}) => {
    const events = db.listEvents();
    res.status(status).set('Cache-Control', 'no-store').type('html').send(adminPage({
      events, setupCodeFor: setupCodeFor(req),
      photosFor: (e) => db.listPhotos(e.id, { includeHidden: true }),
      ...extra,
    }));
  };

  app.get('/admin', ...admin, (req, res) => render(req, res, 200, { created: String(req.query.created || '') }));

  app.post('/admin/events', ...admin, sameOrigin, form, (req, res) => {
    const names = String(req.body.names || '').trim().slice(0, 120);
    const date = String(req.body.date || '').trim();
    if (!names) return render(req, res, 400, { error: 'Please enter the names.' });
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return render(req, res, 400, { error: 'The date should look like 2026-12-05.' });
    const event = db.createEvent({ names, date });
    res.redirect(303, `/admin?created=${encodeURIComponent(event.slug)}#${event.slug}`);
  });

  app.post('/admin/events/:slug/archive', ...admin, sameOrigin, form, async (req, res) => {
    const event = db.getEventBySlug(req.params.slug);
    if (!event) return res.status(404).type('text/plain').send('Not found');
    if (String(req.body.confirm || '').trim() !== event.names) {
      return render(req, res, 400, { error: `Not archived: the names you typed did not match "${event.names}".` });
    }
    try {
      // Files first: if removal fails the event stays active and the archive can be retried.
      await storage.removeEvent(event.id);
      db.archiveEvent(event.id);
    } catch (e) {
      console.error('archive failed:', e);
      return render(req, res, 500, { error: 'Archiving failed, so nothing was archived. Try again.' });
    }
    res.redirect(303, '/admin');
  });

  const thumbRoute = (req, res) => {
    const event = db.getEventBySlug(req.params.slug);
    const photo = event && db.getPhoto(event.id, Number(req.params.id));
    if (!photo) return res.status(404).end();
    res.set('Cache-Control', 'private, no-store').type('image/jpeg')
      .sendFile(storage.thumbPath(event.id, photo.hash), { headers: {} }, (err) => {
        if (err && !res.headersSent) res.status(404).end();
      });
  };
  app.get('/admin/events/:slug/photos/:id/thumb.jpg', ...admin, thumbRoute);

  app.post('/admin/events/:slug/photos/:id/unhide', ...admin, sameOrigin, form, (req, res) => {
    const event = db.getEventBySlug(req.params.slug);
    const id = Number(req.params.id);
    const photo = event && Number.isInteger(id) ? db.setHidden(event.id, id, false) : null;
    if (!photo) return res.status(404).type('text/plain').send('Not found');
    bus.publish(event.id, 'photo', publicView(event.slug, photo));
    res.redirect(303, `/admin#${event.slug}`);
  });
}

module.exports = { mountAdmin };
