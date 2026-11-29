const crypto = require('node:crypto');
const express = require('express');

function createApp({ db, storage, bus, password }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('password', password);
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

  const publicView = (eventSlug, p) => {
    const root = `/g/${eventSlug}/p/${p.id}/${p.version}`;
    return { id: p.id, version: p.version, width: p.width, height: p.height,
             thumb: `${root}/thumb.jpg`, full: `${root}/full.jpg` };
  };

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

        // Files first, so a failed write never leaves a record. The target id/version is
        // only known after the upsert, so for a brand-new photo we upsert then write and
        // repair on retry (an "unchanged" result with missing files rewrites them).
        const { photo, change } = db.upsertPhoto(req.event.id, {
          fileName, hash, width: prepared.width, height: prepared.height });
        if (change === 'unchanged') {
          if (!storage.exists(req.event.id, photo.id, photo.version)) {
            await storage.write(req.event.id, photo.id, photo.version, prepared);
          }
          return res.status(200).json({ photo: publicView(req.event.slug, photo), change });
        }
        try {
          await storage.write(req.event.id, photo.id, photo.version, prepared);
        } catch (e) {
          if (change === 'created') db.setHidden(req.event.id, photo.id, true); // never expose a photo with no files
          throw e;
        }
        if (!photo.hidden) bus.publish(req.event.id, 'photo', publicView(req.event.slug, photo));
        res.status(201).json({ photo: publicView(req.event.slug, photo), change });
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
    if (!p) return res.status(404).json({ error: 'no photos' });
    res.json({ photo: { ...publicView(req.event.slug, p), fileName: p.file_name, hash: p.hash, hidden: !!p.hidden } });
  });

  app.get('/g/:slug/photos.json', (req, res) => {
    const event = db.getEventBySlug(req.params.slug);
    if (!event) return res.status(404).json({ error: 'not found' });
    res.set('Cache-Control', 'no-store');
    res.json(db.listPhotos(event.id).map((p) => publicView(event.slug, p)));
  });

  const serve = (kind) => (req, res) => {
    const event = db.getEventBySlug(req.params.slug);
    const id = Number(req.params.id), version = Number(req.params.version);
    const photo = event && db.listPhotos(event.id).find((p) => p.id === id && p.version === version);
    if (!photo) return res.status(404).end();
    const file = (kind === 'thumb' ? storage.thumbPath : storage.fullPath)(event.id, id, version);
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
