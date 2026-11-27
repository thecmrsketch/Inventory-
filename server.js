const express = require('express');
const path = require('node:path');
const QRCode = require('qrcode');
const inv = require('./db');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

app.get('/healthz', (req, res) => res.send('ok'));

// Optional shared password: set APP_PASSWORD (and optionally APP_USER) to require a login.
if (process.env.APP_PASSWORD) {
  const user = process.env.APP_USER || 'tcs';
  const expected = 'Basic ' + Buffer.from(`${user}:${process.env.APP_PASSWORD}`).toString('base64');
  app.use((req, res, next) => {
    if (req.headers.authorization === expected) return next();
    res.set('WWW-Authenticate', 'Basic realm="TCS Inventory"').status(401).send('Login required');
  });
}

const fixedBase = process.env.PUBLIC_URL
  || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : '');
const publicBase = (req) => (fixedBase || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const labelUrl = (req, tag) => `${publicBase(req)}/i/${encodeURIComponent(tag)}`;
const wrap = (fn) => (req, res, next) => { try { res.json(fn(req, res)); } catch (e) { next(e); } };
const idParam = (req) => Number(req.params.id);

// ---- API ----
app.get('/api/meta', wrap(() => ({ categories: inv.CATEGORIES, statuses: inv.STATUSES, ephemeral: inv.EPHEMERAL })));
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
        <div class="org">THE CONTENT STUDIO</div><div class="tag">${esc(it.tag)}</div>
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
