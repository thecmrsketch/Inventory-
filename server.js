const express = require('express');
const path = require('node:path');
const QRCode = require('qrcode');
const inv = require('./db');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

app.get('/healthz', (req, res) => res.send('ok'));

// Optional shared password: set APP_PASSWORD to require sign-in.
// People sign in once on a branded page (/login) and stay signed in on that device for a year.
// Changing APP_PASSWORD signs everyone out.
if (process.env.APP_PASSWORD) {
  const crypto = require('node:crypto');
  const secret = process.env.APP_PASSWORD.trim();
  const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();
  const token = crypto.createHmac('sha256', secret).update('tcs-session-v1').digest('base64url');
  const COOKIE = 'tcs_session';
  const PUBLIC = /^\/(login|logout|healthz|styles\.css|icon\.svg|manifest\.webmanifest|brand\/)/;
  const failures = new Map(); // ip -> [timestamps], slows down password guessing

  const signedIn = (req) => {
    const c = (req.headers.cookie || '').split(/;\s*/).find((x) => x.startsWith(COOKIE + '='));
    const v = c ? c.slice(COOKIE.length + 1) : '';
    return v.length === token.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(token));
  };
  const safeNext = (n) => (typeof n === 'string' && /^\/(?!\/)/.test(n) ? n : '/');

  app.get('/login', (req, res) => {
    if (signedIn(req)) return res.redirect(safeNext(req.query.next));
    res.send(loginPage({ next: safeNext(req.query.next) }));
  });
  app.post('/login', express.urlencoded({ extended: false }), (req, res) => {
    const ip = req.ip;
    const now = Date.now();
    const recent = (failures.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
    const next = safeNext(req.body.next);
    if (recent.length >= 10) {
      return res.status(429).send(loginPage({ next, error: 'Too many attempts. Wait 15 minutes and try again.' }));
    }
    const ok = crypto.timingSafeEqual(hash(String(req.body.password || '').trim()), hash(secret));
    if (!ok) {
      recent.push(now);
      failures.set(ip, recent);
      return res.status(401).send(loginPage({ next, name: req.body.name, error: 'That password isn’t right. Check with the team and try again.' }));
    }
    failures.delete(ip);
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 365 * 24 * 3600 * 1000, path: '/' });
    res.redirect(next);
  });
  app.get('/logout', (req, res) => {
    res.clearCookie(COOKIE, { path: '/' });
    res.redirect('/login');
  });
  app.use((req, res, next) => {
    if (PUBLIC.test(req.path) || signedIn(req)) return next();
    if (req.method === 'GET' && !req.path.startsWith('/api/') && req.accepts('html')) {
      return res.redirect('/login?next=' + encodeURIComponent(req.originalUrl));
    }
    res.status(401).json({ error: 'You’ve been signed out. Sign in again.', signin: true });
  });
}

function loginPage({ next = '/', name = '', error = '' } = {}) {
  const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f2f2f7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">
<title>Sign in · TCS Inventory</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="/styles.css"></head>
<body class="signin">
<main class="signin-wrap">
  <form class="signin-card" method="post" action="/login" id="f">
    <picture><source srcset="/brand/logo-white.png" media="(prefers-color-scheme: dark)">
      <img class="signin-logo" src="/brand/logo-black.png" alt="The Content Studio"></picture>
    <h1>Inventory</h1>
    <p class="signin-sub">Every camera, light and cable, and where it is right now.</p>
    ${error ? `<p class="signin-err" role="alert">${e(error)}</p>` : ''}
    <div class="form-group">
      <div class="frow"><label for="name">Your name</label><input id="name" name="name" autocomplete="name" placeholder="So we know who checked things out" value="${e(name)}"></div>
      <div class="frow"><label for="password">Team password</label><input id="password" name="password" type="password" autocomplete="current-password" required ${error ? 'autofocus' : ''}></div>
    </div>
    <input type="hidden" name="next" value="${e(next)}">
    <button class="btn fill block" type="submit">Sign In</button>
    <p class="signin-foot"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span> The Content Studio</p>
  </form>
</main>
<script>
  try { var n = localStorage.getItem('tcs.name'); var el = document.getElementById('name'); if (n && !el.value) el.value = n; if (el.value) document.getElementById('password').focus(); } catch (e) {}
  document.getElementById('f').addEventListener('submit', function () {
    try { var v = document.getElementById('name').value.trim(); if (v) localStorage.setItem('tcs.name', v); } catch (e) {}
  });
</script>
</body></html>`;
}

const fixedBase = process.env.PUBLIC_URL
  || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : '');
const publicBase = (req) => (fixedBase || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const labelUrl = (req, tag) => `${publicBase(req)}/i/${encodeURIComponent(tag)}`;
const wrap = (fn) => (req, res, next) => { try { res.json(fn(req, res)); } catch (e) { next(e); } };
const idParam = (req) => Number(req.params.id);

// ---- API ----
app.get('/api/meta', wrap(() => ({ categories: inv.CATEGORIES, statuses: inv.STATUSES, ephemeral: inv.EPHEMERAL, signin: Boolean(process.env.APP_PASSWORD) })));
app.get('/api/stats', wrap(() => inv.stats()));
app.get('/api/activity', wrap((req) => inv.recentActivity(Math.min(Number(req.query.limit) || 40, 200))));
app.get('/api/items', wrap((req) => inv.listItems(req.query)));
app.get('/api/lookup', wrap((req) => inv.lookup(req.query.code)));
app.get('/api/items/:id', wrap((req) => {
  const item = inv.getItem(idParam(req));
  if (!item) throw inv.httpError(404, 'Item not found');
  return { ...item, history: inv.history(item.id) };
}));
app.post('/api/items', wrap((req, res) => { res.status(201); return inv.createItem(req.body); }));
app.put('/api/items/:id', wrap((req) => inv.updateItem(idParam(req), req.body)));
app.delete('/api/items/:id', wrap((req) => { inv.deleteItem(idParam(req)); return { ok: true }; }));
app.post('/api/items/:id/checkout', wrap((req) => inv.checkOut(idParam(req), req.body)));
app.post('/api/items/:id/checkin', wrap((req) => inv.checkIn(idParam(req), req.body)));
app.post('/api/items/:id/status', wrap((req) => inv.setStatus(idParam(req), req.body)));
app.post('/api/items/:id/move', wrap((req) => inv.moveItem(idParam(req), req.body)));

// Photos: upload the image bytes directly, or give a link and the server saves a copy.
app.post('/api/items/:id/photo', express.raw({ type: 'image/*', limit: '8mb' }), wrap((req) =>
  inv.setPhoto(idParam(req), req.get('content-type'), req.body)));
app.delete('/api/items/:id/photo', wrap((req) => inv.removePhoto(idParam(req))));
app.post('/api/items/:id/photo-url', async (req, res, next) => {
  try {
    let url;
    try { url = new URL(String(req.body.url || '').trim()); } catch { throw inv.httpError(400, 'That doesn’t look like a web address'); }
    if (!['http:', 'https:'].includes(url.protocol)) throw inv.httpError(400, 'Use an http or https link');
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1|0\.)/i.test(url.hostname) || url.hostname.endsWith('.internal')) {
      throw inv.httpError(400, 'That link isn’t allowed');
    }
    const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TCS-Inventory/1.0)', Accept: 'image/*' } });
    if (!r.ok) throw inv.httpError(400, `That site refused the download (${r.status}). Save the image and upload it instead.`);
    const type = r.headers.get('content-type') || '';
    if (!type.startsWith('image/')) throw inv.httpError(400, 'That link is a web page, not an image. Long-press the picture and copy the image address.');
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 8 * 1024 * 1024) throw inv.httpError(413, 'That image is over 8 MB');
    res.json(inv.setPhoto(idParam(req), type, buf));
  } catch (e) {
    if (e.name === 'TimeoutError') e = inv.httpError(504, 'That site took too long to respond');
    else if (!e.status) e = inv.httpError(400, 'Couldn’t download that image. Save it and upload it instead.');
    next(e);
  }
});
app.get('/photos/:id.jpg', (req, res) => {
  const p = inv.getPhoto(Number(req.params.id));
  if (!p) return res.status(404).end();
  res.set('Content-Type', p.mime).set('Cache-Control', 'private, max-age=31536000, immutable').send(Buffer.from(p.data));
});

// Batch actions for a whole shoot's worth of gear: { ids: [...], ...fields }
app.post('/api/batch/:action', wrap((req) => {
  const fn = { checkout: inv.checkOut, checkin: inv.checkIn }[req.params.action];
  if (!fn) throw inv.httpError(404, 'Unknown action');
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number) : [];
  if (!ids.length) throw inv.httpError(400, 'Nothing selected');
  inv.db.exec('BEGIN');
  try {
    const done = ids.map((id) => fn(id, req.body));
    inv.db.exec('COMMIT');
    return done;
  } catch (e) { inv.db.exec('ROLLBACK'); throw e; }
}));

app.get('/api/export.csv', (req, res) => {
  const cols = ['tag', 'name', 'category', 'brand', 'model', 'serial', 'status', 'location', 'holder',
    'project', 'due_date', 'home_location', 'value', 'purchase_date', 'notes', 'updated_at'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = inv.listItems({}).concat(inv.listItems({ status: 'retired' }));
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
  res.set('Content-Type', 'text/csv').set('Content-Disposition', 'attachment; filename="tcs-inventory.csv"').send(csv);
});

app.get('/qr/:tag.svg', async (req, res, next) => {
  try {
    const svg = await QRCode.toString(labelUrl(req, req.params.tag), { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
    res.set('Content-Type', 'image/svg+xml').set('Cache-Control', 'public, max-age=86400').send(svg);
  } catch (e) { next(e); }
});

// Printable label sheet: /labels?ids=1,2,3  (or no ids for every active item)
app.get('/labels', async (req, res, next) => {
  try {
    const ids = String(req.query.ids || '').split(',').map(Number).filter(Boolean);
    const items = ids.length ? ids.map(inv.getItem).filter(Boolean) : inv.listItems({});
    const size = ['small', 'large'].includes(req.query.size) ? req.query.size : 'medium';
    const cards = await Promise.all(items.map(async (it) => {
      const svg = await QRCode.toString(labelUrl(req, it.tag), { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
      return `<div class="label"><div class="qr">${svg}</div><div class="txt">
        <img class="logo" src="/brand/logo-black.png" alt="The Content Studio"><div class="tag">${esc(it.tag)}</div>
        <div class="name">${esc(it.name)}</div></div></div>`;
    }));
    res.send(`<!doctype html><html><head><meta charset="utf-8"><title>TCS labels</title>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <link rel="stylesheet" href="/labels.css"></head>
      <body class="${size}"><div class="bar no-print">
        <strong>${items.length} label${items.length === 1 ? '' : 's'}</strong>
        <span>Size:
          <a href="?ids=${ids.join(',')}&size=small">Small</a> ·
          <a href="?ids=${ids.join(',')}&size=medium">Medium</a> ·
          <a href="?ids=${ids.join(',')}&size=large">Large</a></span>
        <button onclick="print()">Print</button><a href="/">Back to inventory</a></div>
      <div class="sheet">${cards.join('')}</div></body></html>`);
  } catch (e) { next(e); }
});
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// What a phone camera opens when it scans a label.
app.get('/i/:tag', (req, res) => {
  const [item] = inv.lookup(req.params.tag);
  res.redirect(item ? `/#/item/${item.id}` : `/#/scan?code=${encodeURIComponent(req.params.tag)}`);
});

app.use('/vendor/html5-qrcode.min.js', express.static(path.join(__dirname, 'node_modules/html5-qrcode/html5-qrcode.min.js')));
app.use(express.static(path.join(__dirname, 'public')));

app.use((err, req, res, _next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: err.message || 'Something went wrong' });
});

const loaded = inv.loadStarterList();
if (loaded) console.log(`Loaded ${loaded} items from gear/tcs-starter.json`);

app.listen(PORT, () => console.log(`TCS Inventory running on port ${PORT} (data: ${inv.DB_PATH})`));
