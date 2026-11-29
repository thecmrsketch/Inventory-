const crypto = require('node:crypto');
const path = require('node:path');
const express = require('express');
const QRCode = require('qrcode');
const { mountAdmin } = require('./admin');
const { publicView } = require('./views');
const { galleryPage, slideshowPage, signPage, cardsPage } = require('./pages');

function createApp({ db, storage, bus, password }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('password', password);
  // Railway puts exactly one proxy in front of us, so trust one hop: req.protocol is https and
  // req.ip is the address that proxy saw (a client-supplied X-Forwarded-For cannot spoof it).
  const tp = process.env.TRUST_PROXY;
  app.set('trust proxy', tp === undefined || tp === '' ? 1 : (/^\d+$/.test(tp) ? Number(tp) : tp === 'true' ? true : tp === 'false' ? false : tp));
  app.use((req, res, next) => { res.set('X-Robots-Tag', 'noindex'); next(); });

  app.get('/healthz', (req, res) => res.type('text/plain').send('ok'));
  app.get('/robots.txt', (req, res) => res.type('text/plain').send('User-agent: *\nDisallow: /\n'));

  // Bearer-token auth against the event named in the URL. Unknown/archived slug is 404.
  function eventAuth(req, res, next) {
    const event = db.getEventBySlug(req.params.slug);
    if (!event) return res.status(404).json({ error: 'not found' });
    const m = /^Bearer (.+)$/.exec(req.get('authorization') || '');
    const given = Buffer.from(m ? m[1] : '');
    const want = Buffer.from(event.upload_token);
    if (!m || given.length !== want.length || !crypto.timingSafeEqual(given, want)) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    req.event = event;
    next();
  }

  const requireJpegType = (req, res, next) =>
    req.is('image/jpeg') ? next() : res.status(415).json({ error: 'image/jpeg required' });

  app.post('/api/events/:slug/photos', eventAuth, requireJpegType,
    express.raw({ type: 'image/jpeg', limit: '30mb' }),
    async (req, res) => {
      try {
        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length < 2 || body[0] !== 0xFF || body[1] !== 0xD8) {
          return res.status(415).json({ error: 'not a JPEG' });
        }
        let fileName = req.get('x-file-name') || '';
        try { fileName = decodeURIComponent(fileName); } catch { /* use raw header */ }
        fileName = fileName.split(/[\\/]/).pop().trim();
        if (!fileName) return res.status(400).json({ error: 'X-File-Name required' });

        const hash = crypto.createHash('sha256').update(body).digest('hex');
        let prepared;
        try { prepared = await storage.prepare(body); } catch { return res.status(415).json({ error: 'undecodable image' }); }

        // Files first (content-addressed by hash), then the DB row: a failed write leaves
        // no record and any previous version keeps serving.
        if (!storage.has(req.event.id, hash)) await storage.write(req.event.id, hash, prepared);
        const previous = db.getPhotoByName(req.event.id, fileName);
        const { photo, change } = db.upsertPhoto(req.event.id, {
          fileName, hash, width: prepared.width, height: prepared.height });
        const view = publicView(req.event.slug, photo);
        if (change === 'unchanged') return res.status(200).json({ photo: view, change });
        if (change === 'replaced' && previous && previous.hash !== hash &&
            !db.listPhotos(req.event.id, { includeHidden: true }).some((p) => p.hash === previous.hash)) {
          await storage.remove(req.event.id, previous.hash).catch(() => {});
        }
        if (!photo.hidden) bus.publish(req.event.id, 'photo', view);
        res.status(201).json({ photo: view, change });
      } catch (e) {
        console.error('upload failed:', e);
        res.status(500).json({ error: 'upload failed' });
      }
    });

  const setHidden = (hidden) => (req, res) => {
    const id = Number(req.params.id);
    const photo = Number.isInteger(id) ? db.setHidden(req.event.id, id, hidden) : null;
    if (!photo) return res.status(404).json({ error: 'not found' });
    if (hidden) bus.publish(req.event.id, 'hide', { id: photo.id });
    else bus.publish(req.event.id, 'photo', publicView(req.event.slug, photo));
    res.json({ photo: publicView(req.event.slug, photo), hidden: !!photo.hidden });
  };
  app.post('/api/events/:slug/photos/:id/hide', eventAuth, setHidden(true));
  app.post('/api/events/:slug/photos/:id/unhide', eventAuth, setHidden(false));

  app.get('/api/events/:slug/photos/last', eventAuth, (req, res) => {
    const p = db.lastPhoto(req.event.id);
    if (!p) return res.json({ photo: null });
    res.json({ photo: { ...publicView(req.event.slug, p), fileName: p.file_name, hash: p.hash, hidden: !!p.hidden } });
  });

  app.use('/assets', express.static(path.join(__dirname, '..', 'public'), { maxAge: '5m' }));

  app.get('/g/:slug', (req, res) => {
    const event = db.getEventBySlug(req.params.slug);
    if (!event) return res.status(404).type('text/plain').send('Not found');
    res.set('Cache-Control', 'no-cache').type('html').send(galleryPage(event));
  });

  // Absolute gallery URL for QR codes and print: PUBLIC_URL if set, else the request's own origin.
  const baseUrl = (req) => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  const galleryUrl = (req, event) => `${baseUrl(req)}/g/${event.slug}`;
  mountAdmin(app, { db, storage, bus, password, baseUrl });
  const eventPage = (render) => (req, res) => {
    const event = db.getEventBySlug(req.params.slug);
    if (!event) return res.status(404).type('text/plain').send('Not found');
    res.set('Cache-Control', 'no-cache').type('html').send(render(event, galleryUrl(req, event)));
  };
  app.get('/g/:slug/slideshow', eventPage(slideshowPage));
  app.get('/g/:slug/sign', eventPage(signPage));
  app.get('/g/:slug/cards', eventPage(cardsPage));
  app.get('/g/:slug/qr.svg', async (req, res) => {
    const event = db.getEventBySlug(req.params.slug);
    if (!event) return res.status(404).type('text/plain').send('Not found');
    const svg = await QRCode.toString(galleryUrl(req, event), { type: 'svg', margin: 1 });
    res.set('Cache-Control', 'no-cache').type('image/svg+xml').send(svg);
  });

  app.get('/g/:slug/photos.json', (req, res) => {
    const event = db.getEventBySlug(req.params.slug);
    if (!event) return res.status(404).json({ error: 'not found' });
    res.set('Cache-Control', 'no-store');
    res.json(db.listPhotos(event.id).map((p) => publicView(event.slug, p)));
  });

  app.get('/g/:slug/events', (req, res) => {
    const event = db.getEventBySlug(req.params.slug);
    if (!event) return res.status(404).json({ error: 'not found' });
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache',
              'X-Accel-Buffering': 'no', Connection: 'keep-alive' });
    res.flushHeaders();
    res.write(': connected\n\n');
    const unsubscribe = bus.subscribe(event.id, (type, data) => {
      res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
    });
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    ping.unref();
    req.on('close', () => { clearInterval(ping); unsubscribe(); });
  });

  const serve = (kind) => (req, res) => {
    const event = db.getEventBySlug(req.params.slug);
    const photo = event && db.getPhoto(event.id, Number(req.params.id));
    if (!photo || photo.hidden || photo.version !== Number(req.params.version)) return res.status(404).end();
    const file = (kind === 'thumb' ? storage.thumbPath : storage.fullPath)(event.id, photo.hash);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.type('image/jpeg').sendFile(file, { headers: {} }, (err) => {
      if (err && !res.headersSent) res.status(404).end();
    });
  };
  app.get('/g/:slug/p/:id/:version/thumb.jpg', serve('thumb'));
  app.get('/g/:slug/p/:id/:version/full.jpg', serve('full'));

  return app;
}

module.exports = { createApp };
