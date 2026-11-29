const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const { openDb } = require('../server/db');
const { createStorage } = require('../server/storage');
const { createApp } = require('../server/app');
const { createBus } = require('../server/bus');
const { openLedger } = require('../uploader/ledger');
const { createClient } = require('../uploader/client');
const { resizeForUpload } = require('../uploader/resize');
const { createEngine } = require('../uploader/engine');

test('e2e: a JPEG written in two chunks reaches the gallery at 3000px', async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portraits-e2e-data-'));
  const watch = fs.mkdtempSync(path.join(os.tmpdir(), 'portraits-e2e-watch-'));
  const cfg = fs.mkdtempSync(path.join(os.tmpdir(), 'portraits-e2e-cfg-'));
  const db = openDb(path.join(dataDir, 'portraits.db'));
  const server = createApp({ db, storage: createStorage(dataDir), bus: createBus(), password: 'pw' }).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const ac = new AbortController();
  let engine;
  t.after(() => {
    ac.abort(); if (engine) engine.stop();
    server.closeAllConnections(); server.close(); db.close();
    for (const d of [dataDir, watch, cfg]) fs.rmSync(d, { recursive: true, force: true });
  });

  const event = db.createEvent({ names: 'Ana & Ben', date: '2026-12-05' });
  const sse = await fetch(`${base}/g/${event.slug}/events`, { signal: ac.signal });
  const reader = sse.body.getReader();
  const got = (async () => {
    const dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error('stream ended');
      buf += dec.decode(value);
      if (/event: photo\n/.test(buf)) return buf;
    }
  })();
  got.catch(() => {});

  engine = createEngine({
    dir: watch, ledger: openLedger(path.join(cfg, 'ledger.json')),
    client: createClient({ server: base, slug: event.slug, token: event.upload_token }),
    resize: resizeForUpload, scanIntervalMs: 200,
  });
  engine.start();

  const width = 4000, height = 2667; // bigger than 3000px so it is resized
  const raw = Buffer.alloc(width * height * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = (i * 31 + (i >> 9)) & 0xff;
  const jpeg = await sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 70 }).toBuffer();
  const file = path.join(watch, 'IMG_0001.jpg');
  const half = Math.floor(jpeg.length / 2);
  fs.writeFileSync(file, jpeg.subarray(0, half)); // Evoto is still writing
  await new Promise((r) => setTimeout(r, 2000));
  assert.equal(db.listPhotos(event.id).length, 0, 'half-written file must not upload');
  fs.appendFileSync(file, jpeg.subarray(half));

  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('no photo event within 10s')), 10000));
  const seen = await Promise.race([got, timeout]);
  assert.match(seen, /event: photo\ndata: /);

  const list = await (await fetch(`${base}/g/${event.slug}/photos.json`)).json();
  assert.equal(list.length, 1);
  const full = await fetch(base + list[0].full);
  assert.equal(full.status, 200);
  const meta = await sharp(Buffer.from(await full.arrayBuffer())).metadata();
  assert.equal(Math.max(meta.width, meta.height), 3000);
});
