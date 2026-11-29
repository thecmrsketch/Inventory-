const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const { openDb } = require('../server/db');
const { createStorage } = require('../server/storage');
const { createApp } = require('../server/app');

async function makeJpeg(shade, w = 80, h = 60) {
  return sharp({ create: { width: w, height: h, channels: 3, background: { r: shade, g: shade, b: shade } } })
    .grayscale().jpeg().toBuffer();
}

async function setup(t, { failWrites = 0 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'portraits-api-'));
  const db = openDb(':memory:');
  const events = [];
  const bus = { publish: (...a) => events.push(a) };
  const storage = createStorage(dir);
  const realWrite = storage.write;
  const ctl = { failNext: failWrites };
  storage.write = async (...a) => {
    if (ctl.failNext > 0) { ctl.failNext--; throw new Error('disk full'); }
    return realWrite(...a);
  };
  const server = createApp({ db, storage, bus, password: 'pw' }).listen(0);
  t.after(() => { server.close(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const event = db.createEvent({ names: 'A & B', date: '2026-06-01' });
  const upload = (body, { name = 'a.jpg', token = event.upload_token, type = 'image/jpeg', slug = event.slug } = {}) =>
    fetch(`${base}/api/events/${slug}/photos`, { method: 'POST', body,
      headers: { 'Content-Type': type, 'X-File-Name': name, Authorization: `Bearer ${token}` } });
  const list = async () => (await fetch(`${base}/g/${event.slug}/photos.json`)).json();
  const post = (p) => fetch(`${base}${p}`, { method: 'POST', headers: { Authorization: `Bearer ${event.upload_token}` } });
  return { base, db, event, events, upload, list, post, ctl };
}

test('last returns null photo when the event has none', async (t) => {
  const { base, event } = await setup(t);
  const res = await fetch(`${base}/api/events/${event.slug}/photos/last`, { headers: { Authorization: `Bearer ${event.upload_token}` } });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { photo: null });
  const bad = await fetch(`${base}/api/events/nope/photos/last`, { headers: { Authorization: `Bearer ${event.upload_token}` } });
  assert.equal(bad.status, 404);
});

test('upload creates and lists', async (t) => {
  const { base, upload, list } = await setup(t);
  const res = await upload(await makeJpeg(100));
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.change, 'created');
  const photos = await list();
  assert.equal(photos.length, 1);
  assert.deepEqual(Object.keys(photos[0]).sort(), ['full', 'height', 'id', 'thumb', 'version', 'width']);
  const thumb = await fetch(base + photos[0].thumb);
  assert.equal(thumb.status, 200);
  assert.equal(thumb.headers.get('content-type'), 'image/jpeg');
  assert.match(thumb.headers.get('cache-control'), /max-age=31536000/);
  assert.equal((await fetch(base + photos[0].full)).status, 200);
});

test('retry is idempotent', async (t) => {
  const { upload, list, events } = await setup(t);
  const a = await makeJpeg(100);
  assert.equal((await upload(a)).status, 201);
  const again = await upload(a);
  assert.equal(again.status, 200);
  assert.equal((await again.json()).change, 'unchanged');
  assert.equal((await list()).length, 1);
  assert.equal(events.length, 1);
});

test('same name new content replaces', async (t) => {
  const { base, upload, list } = await setup(t);
  await upload(await makeJpeg(100));
  const old = (await list())[0];
  const res = await upload(await makeJpeg(200));
  const body = await res.json();
  assert.equal(body.change, 'replaced');
  assert.equal(body.photo.version, 2);
  assert.equal((await list()).length, 1);
  assert.equal((await fetch(base + old.thumb)).status, 404); // old version URL is gone
  assert.equal((await fetch(base + body.photo.thumb)).status, 200);
});

test('hide removes from public list and publishes', async (t) => {
  const { base, event, upload, list, post, events } = await setup(t);
  const { photo } = await (await upload(await makeJpeg(100))).json();
  const res = await post(`/api/events/${event.slug}/photos/${photo.id}/hide`);
  assert.equal(res.status, 200);
  assert.deepEqual(await list(), []);
  assert.deepEqual(events.at(-1).slice(1), ['hide', { id: photo.id }]);
  assert.equal((await fetch(base + photo.thumb)).status, 404);
  const last = await fetch(`${base}/api/events/${event.slug}/photos/last`, { headers: { Authorization: `Bearer ${event.upload_token}` } });
  assert.equal((await last.json()).photo, null); // hidden photos are not 'last' (no double-hide)
  await post(`/api/events/${event.slug}/photos/${photo.id}/unhide`);
  assert.equal((await list()).length, 1);
  assert.equal(events.at(-1)[1], 'photo');
});

test('rejects bad requests', async (t) => {
  const { db, event, upload, list } = await setup(t);
  const a = await makeJpeg(100);
  assert.equal((await upload(a, { token: 'nope' })).status, 401);
  assert.equal((await upload(a, { slug: 'unknown-abc123' })).status, 404);
  assert.equal((await upload(a, { type: 'text/plain' })).status, 415);
  assert.equal((await upload(Buffer.from('definitely not a jpeg'))).status, 415);
  assert.equal((await upload(Buffer.from([0xFF, 0xD8, 1, 2, 3]))).status, 415); // JPEG magic but undecodable
  assert.deepEqual(await list(), []);
  db.archiveEvent(event.id);
  assert.equal((await upload(a)).status, 404);
});

test('noindex', async (t) => {
  const { base, event } = await setup(t);
  const robots = await fetch(`${base}/robots.txt`);
  assert.match(await robots.text(), /Disallow: \//);
  assert.equal(robots.headers.get('x-robots-tag'), 'noindex');
  assert.equal((await fetch(`${base}/g/${event.slug}/photos.json`)).headers.get('x-robots-tag'), 'noindex');
  assert.equal((await fetch(`${base}/healthz`)).status, 200);
});

test('failed write on create: 500, nothing listed, retry creates and publishes once', async (t) => {
  const { upload, list, events, ctl } = await setup(t, { failWrites: 1 });
  const a = await makeJpeg(100);
  assert.equal((await upload(a)).status, 500);
  assert.deepEqual(await list(), []);
  const retry = await upload(a);
  assert.equal(retry.status, 201);
  assert.equal((await retry.json()).change, 'created');
  assert.equal((await list()).length, 1);
  assert.deepEqual(events.map((e) => e[1]), ['photo']);
  assert.equal(ctl.failNext, 0);
});

test('failed write on replace keeps the previous version serving; retry replaces', async (t) => {
  const { base, upload, list, ctl } = await setup(t);
  await upload(await makeJpeg(100));
  const before = (await list())[0];
  const b = await makeJpeg(200);
  ctl.failNext = 1;
  assert.equal((await upload(b)).status, 500);
  const during = await list();
  assert.deepEqual(during, [before]);
  assert.equal((await fetch(base + during[0].thumb)).status, 200);
  assert.equal((await fetch(base + during[0].full)).status, 200);
  const retry = await (await upload(b)).json();
  assert.equal(retry.change, 'replaced');
  assert.equal(retry.photo.version, 2);
  assert.equal((await fetch(base + before.thumb)).status, 404);
  assert.equal((await fetch(base + retry.photo.thumb)).status, 200);
});

test('an uploaded JPEG within 3000px is stored byte-identical as the full image', async (t) => {
  const { base, upload, list } = await setup(t);
  const body = await makeJpeg(120, 400, 300);
  assert.equal((await upload(body)).status, 201);
  const [photo] = await list();
  assert.equal(photo.width, 400);
  assert.equal(photo.height, 300);
  const full = Buffer.from(await (await fetch(base + photo.full)).arrayBuffer());
  assert.ok(full.equals(body));
  assert.equal((await fetch(base + photo.thumb)).status, 200);
});
