const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const { startUploader, parseSetupCode } = require('../uploader/index');
const { FatalError } = require('../uploader/client');

const tmp = (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'portraits-app-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  return d;
};
const code = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const post = (app, p, body, headers = {}) => fetch(app.url + p, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body || {}),
}).then(async (r) => ({ status: r.status, body: await r.json() }));

async function launch(t, client, extra = {}) {
  const configDir = tmp(t); const folder = tmp(t);
  fs.writeFileSync(path.join(configDir, 'config.json'), JSON.stringify({ server: 'https://x.test', slug: 'a-b-123456', token: 'tok', folder }));
  const app = await startUploader({ configDir, port: 0, client, scanIntervalMs: 100, ...extra });
  t.after(() => app.close());
  return { app, configDir, folder };
}

async function readState(app) {
  const ac = new AbortController();
  const res = await fetch(app.url + '/state', { signal: ac.signal });
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  const { value } = await res.body.getReader().read();
  ac.abort();
  return JSON.parse(new TextDecoder().decode(value).replace(/^data: /, ''));
}

test('status server hides last', async (t) => {
  const calls = [];
  const client = { last: async () => ({ id: 'p9' }), hide: async (id) => { calls.push(id); return {}; }, upload: async () => ({}), unhide: async () => ({}) };
  const { app } = await launch(t, client);
  const r = await post(app, '/hide-last');
  assert.equal(r.body.ok, true);
  assert.deepEqual(calls, ['p9']);
});

test('hide last with no photo says so and hides nothing', async (t) => {
  let hid = false;
  const client = { last: async () => null, hide: async () => { hid = true; }, upload: async () => ({}), unhide: async () => ({}) };
  const { app } = await launch(t, client);
  const r = await post(app, '/hide-last');
  assert.equal(r.body.ok, false);
  assert.match(r.body.message, /no photo/i);
  assert.equal(hid, false);
});

test('serves the status page and state over SSE; rejects foreign hosts and origins', async (t) => {
  const client = { last: async () => null, hide: async () => ({}), upload: async () => ({}), unhide: async () => ({}) };
  const { app } = await launch(t, client);
  const html = await (await fetch(app.url + '/')).text();
  assert.match(html, /Portrait Uploader/);
  const s = await readState(app);
  assert.equal(s.status.kind, 'ready');
  assert.equal(s.signUrl, 'https://x.test/g/a-b-123456/sign');
  const bad = await post(app, '/hide-last', {}, { Origin: 'https://evil.example' });
  assert.equal(bad.status, 403);
});

test('config: rejects bad setup codes and missing folders, saves good ones', async (t) => {
  const { app, configDir, folder } = await launch(t, undefined);
  let r = await post(app, '/config', { setupCode: 'not a code!!' });
  assert.equal(r.status, 400); assert.match(r.body.message, /setup code/i);
  r = await post(app, '/config', { setupCode: code({ server: 'nope', slug: 's', token: 't' }) });
  assert.equal(r.status, 400);
  r = await post(app, '/config', { folder: path.join(folder, 'does-not-exist') });
  assert.equal(r.status, 400); assert.match(r.body.message, /cannot find a folder/i);
  const good = { server: 'https://gallery.example/', slug: 'x-y-abc123', token: 'secret' };
  r = await post(app, '/config', { setupCode: code(good), folder });
  assert.equal(r.status, 200);
  const saved = JSON.parse(fs.readFileSync(path.join(configDir, 'config.json'), 'utf8'));
  assert.deepEqual(saved, { server: 'https://gallery.example', slug: 'x-y-abc123', token: 'secret', folder });
  assert.equal(parseSetupCode(code(good)).slug, 'x-y-abc123');
});

test('first run writes a config template and asks for setup', async (t) => {
  const configDir = path.join(tmp(t), 'cfg');
  const app = await startUploader({ configDir, port: 0 });
  t.after(() => app.close());
  assert.ok(fs.existsSync(path.join(configDir, 'config.json')));
  assert.equal((await readState(app)).status.kind, 'setup-needed');
});

test('401 on upload shows the setup problem state; saving config retries the file', async (t) => {
  let reject = true; const uploaded = [];
  const client = {
    last: async () => null, hide: async () => ({}), unhide: async () => ({}),
    upload: async (name) => { if (reject) throw new FatalError('HTTP 401'); uploaded.push(name); return { photo: { id: 'p1' } }; },
  };
  const { app, folder } = await launch(t, client);
  const jpg = await sharp({ create: { width: 40, height: 50, channels: 3, background: '#888' } }).jpeg().toBuffer();
  fs.writeFileSync(path.join(folder, 'one.jpg'), jpg);
  let s;
  for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 100)); s = await readState(app); if (s.status.kind === 'setup-problem') break; }
  assert.equal(s.status.kind, 'setup-problem');
  assert.match(s.status.title, /Setup problem/);
  reject = false;
  assert.equal((await post(app, '/config', { folder })).status, 200);
  for (let i = 0; i < 60 && !uploaded.length; i++) await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(uploaded, ['one.jpg']);
  assert.equal((await readState(app)).status.kind === 'setup-problem', false);
});

const { RetryableError } = require('../uploader/client');
const tinyJpeg = () => sharp({ create: { width: 40, height: 50, channels: 3, background: '#888' } }).jpeg().toBuffer();
async function waitKind(app, kind, tries = 80) {
  let s;
  for (let i = 0; i < tries; i++) { s = await readState(app); if (s.status.kind === kind) return s; await new Promise((r) => setTimeout(r, 100)); }
  return s;
}

test('a rejected file (not a setup problem) shows a prominent file-error banner, cleared once it succeeds', async (t) => {
  let mode = 'bad'; const names = [];
  const client = {
    last: async () => null, hide: async () => ({}), unhide: async () => ({}),
    upload: async (name) => { if (mode === 'bad') throw new FatalError('HTTP 415'); names.push(name); return { photo: { id: 'p' } }; },
  };
  const { app, folder } = await launch(t, client);
  fs.writeFileSync(path.join(folder, 'DSC_1.jpg'), await tinyJpeg());
  let s = await waitKind(app, 'file-error');
  assert.equal(s.status.kind, 'file-error');
  assert.match(s.status.title, /1 photo could not upload: DSC_1\.jpg/);
  mode = 'ok';
  // new export of the same name with different content gets retried by the scan
  fs.writeFileSync(path.join(folder, 'DSC_1.jpg'), await sharp({ create: { width: 60, height: 50, channels: 3, background: '#222' } }).jpeg().toBuffer());
  s = await waitKind(app, 'ready');
  assert.equal(s.status.kind, 'ready');
  assert.deepEqual(names, ['DSC_1.jpg']);
});

test('unreadable folder shows a banner that clears by itself for live subscribers', async (t) => {
  const client = { last: async () => null, hide: async () => ({}), unhide: async () => ({}), upload: async () => ({}) };
  const { app } = await launch(t, client);
  // Stop the 3s heartbeat from being the thing that clears it: the expiry timer must do it.
  const ac = new AbortController();
  const res = await fetch(app.url + '/state', { signal: ac.signal });
  const reader = res.body.getReader(); const dec = new TextDecoder();
  const next = async () => JSON.parse(dec.decode((await reader.read()).value).replace(/^data: /, ''));
  assert.equal((await next()).status.kind, 'ready');
  app.engine.emit('error-scan', new Error('EACCES'));
  assert.equal((await next()).status.kind, 'folder-unreadable');
  const after = await next(); // pushed with no other trigger
  assert.notEqual(after.status.kind, 'folder-unreadable');
  ac.abort();
});

test('folder-unreadable does not mask a file-error', async (t) => {
  const client = { last: async () => null, hide: async () => ({}), unhide: async () => ({}), upload: async () => { throw new FatalError('HTTP 415'); } };
  const { app, folder } = await launch(t, client);
  fs.writeFileSync(path.join(folder, 'x.jpg'), await tinyJpeg());
  await waitKind(app, 'file-error');
  app.engine.emit('error-scan', new Error('EACCES'));
  assert.equal((await readState(app)).status.kind, 'file-error');
});

test('offline while retrying, back to normal after success', async (t) => {
  let down = true;
  const client = {
    last: async () => null, hide: async () => ({}), unhide: async () => ({}),
    upload: async () => { if (down) throw new RetryableError('network'); return { photo: { id: 'p' } }; },
  };
  const { app, folder } = await launch(t, client);
  fs.writeFileSync(path.join(folder, 'a.jpg'), await tinyJpeg());
  let s = await waitKind(app, 'offline');
  assert.equal(s.status.kind, 'offline');
  assert.match(s.status.title, /Offline/);
  down = false;
  s = await waitKind(app, 'ready', 120); // engine backs off 2s, then retries
  assert.equal(s.status.kind, 'ready');
  assert.equal(s.uploaded, 1);
});

test('folder-missing when the watched folder disappears', async (t) => {
  const client = { last: async () => null, hide: async () => ({}), unhide: async () => ({}), upload: async () => ({}) };
  const { app, folder } = await launch(t, client);
  fs.rmSync(folder, { recursive: true, force: true });
  const s = await readState(app);
  assert.equal(s.status.kind, 'folder-missing');
});
