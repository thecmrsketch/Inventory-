const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const { scanReady } = require('../uploader/scan');
const { openLedger } = require('../uploader/ledger');
const { resizeForUpload } = require('../uploader/resize');
const { createClient, RetryableError, FatalError } = require('../uploader/client');
const { createEngine } = require('../uploader/engine');

const tmp = (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'portraits-up-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  return d;
};
const jpeg = (shade, w = 40, h = 30) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r: shade, g: shade, b: shade } } }).jpeg().toBuffer();

function clock(start = 1_000_000) {
  let t = start;
  const now = () => t;
  now.advance = (ms) => { t += ms; };
  return now;
}

test('half-written file waits', async (t) => {
  const dir = tmp(t); const now = clock();
  const full = await jpeg(100);
  const f = path.join(dir, 'a.jpg');
  fs.writeFileSync(f, full.subarray(0, full.length - 10));
  let r = await scanReady(dir, new Map(), { now });
  assert.deepEqual(r.ready, []);
  now.advance(2000);
  r = await scanReady(dir, r.snapshot, { now });
  assert.deepEqual(r.ready, [], 'stable but no EOI yet');
  fs.appendFileSync(f, full.subarray(full.length - 10));
  now.advance(2000);
  r = await scanReady(dir, r.snapshot, { now });
  assert.deepEqual(r.ready, [], 'changed since last scan');
  now.advance(2000);
  r = await scanReady(dir, r.snapshot, { now });
  assert.deepEqual(r.ready, ['a.jpg']);
});

test('stable for less than 1.5s is not ready', async (t) => {
  const dir = tmp(t); const now = clock();
  fs.writeFileSync(path.join(dir, 'a.jpg'), await jpeg(1));
  let r = await scanReady(dir, new Map(), { now });
  now.advance(500);
  r = await scanReady(dir, r.snapshot, { now });
  assert.deepEqual(r.ready, []);
  now.advance(1000);
  r = await scanReady(dir, r.snapshot, { now });
  assert.deepEqual(r.ready, ['a.jpg']);
});

test('ignores non-jpeg and dotfiles', async (t) => {
  const dir = tmp(t); const now = clock();
  const b = await jpeg(50);
  for (const n of ['a.CR3', '._a.jpg', '.DS_Store', 'A.JPG']) fs.writeFileSync(path.join(dir, n), b);
  let r = await scanReady(dir, new Map(), { now });
  now.advance(2000);
  r = await scanReady(dir, r.snapshot, { now });
  assert.deepEqual(r.ready, ['A.JPG']);
});

test('ledger persists atomically', (t) => {
  const dir = tmp(t); const f = path.join(dir, 'ledger.json');
  const l = openLedger(f);
  l.set('a.jpg', { hash: 'h', photoId: 1 });
  assert.deepEqual(openLedger(f).get('a.jpg'), { hash: 'h', photoId: 1 });
  assert.deepEqual(fs.readdirSync(dir), ['ledger.json']);
});

test('resize output', async (t) => {
  const dir = tmp(t);
  const f = path.join(dir, 'big.jpg');
  fs.writeFileSync(f, await jpeg(120, 6000, 4000));
  const meta = await sharp(await resizeForUpload(f)).metadata();
  assert.equal(meta.width, 3000);
  assert.equal(meta.height, 2000);
  const small = await sharp(await resizeForUpload(await jpeg(5, 100, 80))).metadata();
  assert.equal(small.width, 100, 'no upscaling');
});

function fakeClient({ failures = [] } = {}) {
  const calls = [];
  const queue = [...failures];
  return {
    calls,
    async upload(name, buf) {
      if (queue.length) throw queue.shift();
      calls.push({ name, buf });
      return { photo: { id: calls.length }, change: 'created' };
    },
  };
}

async function harness(t, { client = fakeClient(), dir = tmp(t), ledgerFile, sleeps = [] } = {}) {
  const now = clock();
  const ledger = openLedger(ledgerFile || path.join(tmp(t), 'ledger.json'));
  const engine = createEngine({
    dir, ledger, client, resize: async (b) => b, now,
    sleep: async (ms) => { sleeps.push(ms); now.advance(ms); },
  });
  const cycle = async () => {
    await engine.scan(); now.advance(2000); await engine.scan(); await engine.idle();
  };
  return { engine, ledger, client, dir, now, cycle, sleeps };
}

test('restart resumes without re-upload', async (t) => {
  const dir = tmp(t); const ledgerFile = path.join(tmp(t), 'ledger.json');
  fs.writeFileSync(path.join(dir, 'x.jpg'), await jpeg(10));
  const h1 = await harness(t, { dir, ledgerFile });
    await h1.cycle();
  assert.deepEqual(h1.client.calls.map((c) => c.name), ['x.jpg']);

  fs.writeFileSync(path.join(dir, 'y.jpg'), await jpeg(20));
  const h2 = await harness(t, { dir, ledgerFile });
    await h2.cycle();
  assert.deepEqual(h2.client.calls.map((c) => c.name), ['y.jpg']);
});

test('re-export with new content re-uploads', async (t) => {
  const h = await harness(t);
  const f = path.join(h.dir, 'x.jpg');
  fs.writeFileSync(f, await jpeg(10));
  await h.cycle();
  await h.cycle();
  assert.equal(h.client.calls.length, 1, 'unchanged file not re-sent');
  fs.writeFileSync(f, await jpeg(200));
  await h.cycle();
  assert.equal(h.client.calls.length, 2);
  assert.equal(h.engine.state().recent[0].status, 'in-gallery');
});

test('offline then online', async (t) => {
  const client = fakeClient({ failures: [new RetryableError('x'), new RetryableError('y')] });
  const sleeps = [];
  const h = await harness(t, { client, sleeps });
  fs.writeFileSync(path.join(h.dir, 'x.jpg'), await jpeg(10));
  const onlineSeen = [];
  h.engine.on('change', () => onlineSeen.push(h.engine.state().online));
  await h.cycle();
  assert.equal(client.calls.length, 1);
  assert.deepEqual(sleeps, [2000, 4000]);
  assert.ok(onlineSeen.includes(false));
  assert.equal(h.engine.state().online, true);
  assert.ok(h.ledger.get('x.jpg'));
});

test('backoff doubles and caps at 60s', async (t) => {
  const client = fakeClient({ failures: Array.from({ length: 8 }, () => new RetryableError('x')) });
  const sleeps = [];
  const h = await harness(t, { client, sleeps });
  fs.writeFileSync(path.join(h.dir, 'x.jpg'), await jpeg(10));
  await h.cycle();
  assert.deepEqual(sleeps, [2000, 4000, 8000, 16000, 32000, 60000, 60000, 60000]);
});

test('fatal error marks file error, skips it, keeps going, not in ledger', async (t) => {
  const client = fakeClient({ failures: [new FatalError('HTTP 413')] });
  const h = await harness(t, { client });
  fs.writeFileSync(path.join(h.dir, 'a.jpg'), await jpeg(10));
  fs.writeFileSync(path.join(h.dir, 'b.jpg'), await jpeg(20));
  await h.cycle();
  await h.cycle();
  assert.deepEqual(client.calls.map((c) => c.name), ['b.jpg']);
  const st = Object.fromEntries(h.engine.state().recent.map((r) => [r.name, r.status]));
  assert.deepEqual(st, { 'a.jpg': 'error', 'b.jpg': 'in-gallery' });
  assert.equal(h.ledger.get('a.jpg'), undefined);
});

test('file changed while queued uploads only the latest bytes', async (t) => {
  const h = await harness(t);
  const f = path.join(h.dir, 'x.jpg');
  const v1 = await jpeg(10); const v2 = await jpeg(240);
  fs.writeFileSync(f, v1);
  h.engine.stop(); // halted: scans queue, nothing uploads
  await h.engine.scan(); h.now.advance(2000); await h.engine.scan();
  assert.equal(h.engine.state().queued, 1);
  fs.writeFileSync(f, v2);
  h.now.advance(2000); await h.engine.scan(); h.now.advance(2000); await h.engine.scan();
  assert.equal(h.engine.state().queued, 1);
  assert.equal(h.client.calls.length, 0);
  h.engine.start(); await h.engine.idle(); h.engine.stop();
  assert.equal(h.client.calls.length, 1);
  assert.ok(h.client.calls[0].buf.equals(v2));
});

test('client: headers, error mapping', async () => {
  const seen = [];
  const mk = (status) => createClient({ server: 'http://s/', slug: 'sl', token: 'tok',
    fetch: async (url, opts) => { seen.push({ url, opts }); return { status, json: async () => ({ photo: { id: 1 }, change: 'created' }) }; } });
  const res = await mk(201).upload('Ünï 1.jpg', Buffer.from('x'));
  assert.equal(res.change, 'created');
  assert.equal(seen[0].url, 'http://s/api/events/sl/photos');
  assert.equal(seen[0].opts.headers['X-File-Name'], encodeURIComponent('Ünï 1.jpg'));
  assert.equal(seen[0].opts.headers.Authorization, 'Bearer tok');
  assert.equal(seen[0].opts.headers['Content-Type'], 'image/jpeg');
  for (const s of [401, 404, 413, 415]) await assert.rejects(mk(s).upload('a.jpg', Buffer.from('x')), FatalError);
  await assert.rejects(mk(500).upload('a.jpg', Buffer.from('x')), RetryableError);
  const down = createClient({ server: 'http://s', slug: 'sl', token: 't', fetch: async () => { throw new Error('ECONNRESET'); } });
  await assert.rejects(down.upload('a.jpg', Buffer.from('x')), RetryableError);
});

test('re-export during an in-flight upload is uploaded afterwards', async (t) => {
  let release; const gate = new Promise((r) => { release = r; });
  const calls = [];
  const client = { async upload(name, buf) { calls.push(buf); if (calls.length === 1) await gate; return { photo: { id: calls.length }, change: 'created' }; } };
  const h = await harness(t, { client });
  const f = path.join(h.dir, 'x.jpg');
  const v1 = await jpeg(10); const v2 = await jpeg(240);
  fs.writeFileSync(f, v1);
  await h.engine.scan(); h.now.advance(2000); await h.engine.scan();
  await new Promise((r) => setTimeout(r, 20)); // v1 now blocked in flight
  assert.equal(h.engine.state().queued, 1, 'in-flight file counted once');
  assert.equal(h.engine.state().recent[0].status, 'uploading');
  fs.writeFileSync(f, v2);
  h.now.advance(2000); await h.engine.scan(); h.now.advance(2000); await h.engine.scan();
  release(); await h.engine.idle();
  assert.equal(calls.length, 2);
  assert.ok(calls[1].equals(v2));
  assert.equal(h.ledger.get('x.jpg').photoId, 2);
  assert.equal(h.engine.state().queued, 0);
});

test('files ready in the same scan upload in mtime order', async (t) => {
  const h = await harness(t);
  const b = await jpeg(10);
  fs.writeFileSync(path.join(h.dir, 'a.jpg'), b); fs.utimesSync(path.join(h.dir, 'a.jpg'), 3000, 3000);
  fs.writeFileSync(path.join(h.dir, 'b.jpg'), await jpeg(20)); fs.utimesSync(path.join(h.dir, 'b.jpg'), 1000, 1000);
  fs.writeFileSync(path.join(h.dir, 'c.jpg'), await jpeg(30)); fs.utimesSync(path.join(h.dir, 'c.jpg'), 2000, 2000);
  await h.cycle();
  assert.deepEqual(h.client.calls.map((c) => c.name), ['b.jpg', 'c.jpg', 'a.jpg']);
});

test('start scans on the injected interval and stop cancels it', async (t) => {
  const dir = tmp(t); const now = clock();
  const ledger = openLedger(path.join(tmp(t), 'l.json'));
  const client = fakeClient();
  let tick = null; let cleared = false;
  const timers = { setInterval: (fn, ms) => { tick = { fn, ms }; return 7; }, clearInterval: (id) => { cleared = id === 7; } };
  const engine = createEngine({ dir, ledger, client, resize: async (b) => b, now, timers, scanIntervalMs: 1234, sleep: async () => {} });
  fs.writeFileSync(path.join(dir, 'x.jpg'), await jpeg(10));
  engine.start();
  assert.equal(tick.ms, 1234);
  await engine.idle();           // first scan (immediate) only records the snapshot
  now.advance(2000); tick.fn(); await engine.idle();
  assert.deepEqual(client.calls.map((c) => c.name), ['x.jpg']);
  engine.stop();
  assert.ok(cleared);
});

test('client.last returns null when there are no photos', async () => {
  const c = createClient({ server: 'http://s', slug: 'sl', token: 't', fetch: async () => ({ status: 200, json: async () => ({ photo: null }) }) });
  assert.equal(await c.last(), null);
});
