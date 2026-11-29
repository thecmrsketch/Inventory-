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

const makeJpeg = (shade) => sharp({ create: { width: 80, height: 60, channels: 3,
  background: { r: shade, g: shade, b: shade } } }).jpeg().toBuffer();

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'portraits-live-'));
  const db = openDb(':memory:');
  const bus = createBus();
  const server = createApp({ db, storage: createStorage(dir), bus, password: 'pw' }).listen(0);
  const ac = new AbortController();
  t.after(() => { ac.abort(); server.closeAllConnections(); server.close(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const event = db.createEvent({ names: 'A & B', date: '2026-06-01' });
  const upload = (body, name = 'a.jpg') => fetch(`${base}/api/events/${event.slug}/photos`, { method: 'POST', body,
    headers: { 'Content-Type': 'image/jpeg', 'X-File-Name': name, Authorization: `Bearer ${event.upload_token}` } });
  return { base, db, event, upload, bus, signal: ac.signal };
}

async function readUntil(reader, re, ms = 2000) {
  const dec = new TextDecoder();
  let buf = '';
  const deadline = Date.now() + ms;
  while (!re.test(buf)) {
    const left = deadline - Date.now();
    if (left <= 0) throw new Error(`timeout; got: ${JSON.stringify(buf)}`);
    const r = await Promise.race([reader.read(),
      new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout; got: ${JSON.stringify(buf)}`)), left))]);
    if (r.done) break;
    buf += dec.decode(r.value);
  }
  return buf;
}

test('upload pushes photo event', async (t) => {
  const { base, event, upload, signal } = setup(t);
  const res = await fetch(`${base}/g/${event.slug}/events`, { signal });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  assert.equal(res.headers.get('cache-control'), 'no-cache');
  assert.equal(res.headers.get('x-accel-buffering'), 'no');
  const reader = res.body.getReader();
  const up = await (await upload(await makeJpeg(100))).json();
  const got = await readUntil(reader, /event: photo\ndata: .*\n\n/);
  assert.match(got, new RegExp(`"id":${up.photo.id}[,}]`));
});

test('unknown slug is 404', async (t) => {
  const { base } = setup(t);
  assert.equal((await fetch(`${base}/g/nope-abc123/events`)).status, 404);
});

test('archived slug is 404', async (t) => {
  const { base, db, event } = setup(t);
  db.archiveEvent(event.id);
  assert.equal((await fetch(`${base}/g/${event.slug}/events`)).status, 404);
});

test('bus unsubscribes and isolates events', () => {
  const bus = createBus();
  const a = []; const b = [];
  const offA = bus.subscribe(1, (...x) => a.push(x));
  bus.subscribe(2, (...x) => b.push(x));
  bus.publish(1, 'photo', { id: 1 });
  offA();
  bus.publish(1, 'photo', { id: 2 });
  assert.deepEqual(a, [['photo', { id: 1 }]]);
  assert.deepEqual(b, []);
});
