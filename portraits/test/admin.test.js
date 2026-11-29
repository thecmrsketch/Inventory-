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
const { parseSetupCode } = require('../uploader/index');

const makeJpeg = (shade) => sharp({ create: { width: 80, height: 60, channels: 3,
  background: { r: shade, g: shade, b: shade } } }).jpeg().toBuffer();

function setup(t, { password = 'pw' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'portraits-admin-'));
  const db = openDb(':memory:');
  const storage = createStorage(dir);
  const bus = createBus();
  const server = createApp({ db, storage, bus, password }).listen(0);
  t.after(() => { server.closeAllConnections(); server.close(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const host = new URL(base).host;
  const req = (p, { method = 'GET', body, cookie, origin = base, headers = {} } = {}) => fetch(base + p, {
    method, redirect: 'manual', body: body && new URLSearchParams(body),
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(method === 'POST' && origin ? { Origin: origin } : {}), ...headers },
  });
  const signIn = async () => {
    const res = await req('/login', { method: 'POST', body: { password: 'pw' } });
    assert.equal(res.status, 302);
    return res.headers.get('set-cookie').split(';')[0];
  };
  return { base, host, db, storage, bus, dir, req, signIn };
}

test('admin requires password', async (t) => {
  const { req } = setup(t);
  const res = await req('/admin');
  assert.equal(res.status, 302);
  assert.match(res.headers.get('location'), /^\/login/);
  assert.equal((await req('/admin/events', { method: 'POST', body: { names: 'X' } })).status, 401);
});

test('wrong password is refused, right one sets a hardened cookie', async (t) => {
  const { req } = setup(t);
  assert.equal((await req('/login', { method: 'POST', body: { password: 'nope' } })).status, 401);
  const ok = await req('/login', { method: 'POST', body: { password: 'pw' } });
  const c = ok.headers.get('set-cookie');
  assert.match(c, /HttpOnly/i);
  assert.match(c, /SameSite=Lax/i);
  assert.doesNotMatch(c, /Secure/i); // plain http here
  const https = await req('/login', { method: 'POST', body: { password: 'pw' }, headers: { 'X-Forwarded-Proto': 'https' } });
  assert.match(https.headers.get('set-cookie'), /Secure/i);
});

test('without APP_PASSWORD the admin refuses to work', async (t) => {
  const { req } = setup(t, { password: '' });
  for (const p of ['/admin', '/login']) {
    const res = await req(p);
    assert.equal(res.status, 503);
    assert.match(await res.text(), /Set APP_PASSWORD to use the admin page/);
  }
});

test('POSTs from another site are refused', async (t) => {
  const { req, signIn, db } = setup(t);
  const cookie = await signIn();
  const evil = await req('/admin/events', { method: 'POST', body: { names: 'X' }, cookie, origin: 'https://evil.example' });
  assert.equal(evil.status, 403);
  const none = await req('/admin/events', { method: 'POST', body: { names: 'X' }, cookie, origin: '' });
  assert.equal(none.status, 403);
  assert.equal(db.listEvents().length, 0);
});

test('create and archive', async (t) => {
  const { req, signIn, db, dir, base } = setup(t);
  const cookie = await signIn();
  const created = await req('/admin/events', { method: 'POST', body: { names: 'Ana & Ben', date: '2026-12-05' }, cookie });
  assert.equal(created.status, 303);
  const [event] = db.listEvents();
  assert.match(event.slug, /^ana-ben-[a-z0-9]{6}$/);
  assert.match(created.headers.get('location'), new RegExp(event.slug));

  // a photo exists
  const up = await fetch(`${base}/api/events/${event.slug}/photos`, { method: 'POST', body: await makeJpeg(90),
    headers: { 'Content-Type': 'image/jpeg', 'X-File-Name': 'a.jpg', Authorization: `Bearer ${event.upload_token}` } });
  assert.equal(up.status, 201);
  const photoDir = path.join(dir, 'photos', String(event.id));
  assert.ok(fs.existsSync(photoDir));
  assert.equal((await fetch(`${base}/g/${event.slug}`)).status, 200);

  const page = await (await req('/admin', { cookie })).text();
  assert.match(page, new RegExp(`/g/${event.slug}/slideshow`));
  assert.match(page, new RegExp(`/g/${event.slug}/sign`));
  assert.match(page, new RegExp(`/g/${event.slug}/cards`));

  // wrong confirmation does nothing
  const wrong = await req(`/admin/events/${event.slug}/archive`, { method: 'POST', body: { confirm: 'Ana' }, cookie });
  assert.equal(wrong.status, 400);
  assert.equal((await fetch(`${base}/g/${event.slug}`)).status, 200);
  assert.ok(fs.existsSync(photoDir));

  const ok = await req(`/admin/events/${event.slug}/archive`, { method: 'POST', body: { confirm: 'Ana & Ben' }, cookie });
  assert.equal(ok.status, 303);
  assert.equal((await fetch(`${base}/g/${event.slug}`)).status, 404);
  assert.equal(fs.existsSync(photoDir), false);
  assert.ok(db.listEvents()[0].archived_at);

  // archived events are greyed with no links or token
  const after = await (await req('/admin', { cookie })).text();
  assert.match(after, /class="card archived"/);
  assert.doesNotMatch(after, new RegExp(`/g/${event.slug}`));
  assert.doesNotMatch(after, new RegExp(event.upload_token));
});

test('setup code from the admin is accepted by the uploader parser', async (t) => {
  const { req, signIn, db, base } = setup(t);
  const cookie = await signIn();
  await req('/admin/events', { method: 'POST', body: { names: 'Ana & Ben' }, cookie });
  const [event] = db.listEvents();
  const html = await (await req('/admin', { cookie })).text();
  const m = /<textarea id="code-\d+"[^>]*>([^<]+)<\/textarea>/.exec(html);
  assert.ok(m, 'setup code present');
  assert.deepEqual(parseSetupCode(m[1]), { server: base, slug: event.slug, token: event.upload_token });
});

test('hidden photos: admin-only thumbnail and unhide', async (t) => {
  const { req, signIn, db, base, bus } = setup(t);
  const cookie = await signIn();
  await req('/admin/events', { method: 'POST', body: { names: 'Ana & Ben' }, cookie });
  const [event] = db.listEvents();
  const auth = { Authorization: `Bearer ${event.upload_token}` };
  const up = await (await fetch(`${base}/api/events/${event.slug}/photos`, { method: 'POST', body: await makeJpeg(90),
    headers: { 'Content-Type': 'image/jpeg', 'X-File-Name': 'a.jpg', ...auth } })).json();
  await fetch(`${base}/api/events/${event.slug}/photos/${up.photo.id}/hide`, { method: 'POST', headers: auth });
  assert.equal((await fetch(base + up.photo.thumb)).status, 404); // public route hides it

  const thumb = `/admin/events/${event.slug}/photos/${up.photo.id}/thumb.jpg`;
  assert.equal((await req(thumb)).status, 302); // not signed in
  const img = await req(thumb, { cookie });
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/jpeg');

  const page = await (await req('/admin', { cookie })).text();
  assert.match(page, /Hidden photos \(1\)/);
  assert.match(page, new RegExp(`/photos/${up.photo.id}/unhide`));

  const seen = [];
  bus.subscribe(event.id, (type, data) => seen.push([type, data.id]));
  const res = await req(`/admin/events/${event.slug}/photos/${up.photo.id}/unhide`, { method: 'POST', cookie });
  assert.equal(res.status, 303);
  assert.equal((await fetch(base + up.photo.thumb)).status, 200);
  assert.deepEqual(seen, [['photo', up.photo.id]]);
  assert.doesNotMatch(await (await req('/admin', { cookie })).text(), /Hidden photos/);
});

test('admin pages escape names', async (t) => {
  const { req, signIn } = setup(t);
  const cookie = await signIn();
  await req('/admin/events', { method: 'POST', body: { names: '<script>alert(1)</script>' }, cookie });
  const page = await (await req('/admin', { cookie })).text();
  assert.doesNotMatch(page, /<script>alert/);
});

test('login throttle: 429 after 10 failures, and rotating X-Forwarded-For does not reset it', async (t) => {
  const { req } = setup(t);
  // One trusted proxy hop: the proxy appends the real address last; the leftmost part is client-controlled.
  const bad = (n) => req('/login', { method: 'POST', body: { password: 'nope' },
    headers: { 'X-Forwarded-For': `10.0.0.${n}, 203.0.113.9` } });
  for (let i = 0; i < 10; i++) assert.equal((await bad(i)).status, 401);
  assert.equal((await bad(99)).status, 429);
  const right = await req('/login', { method: 'POST', body: { password: 'pw' },
    headers: { 'X-Forwarded-For': '10.9.9.9, 203.0.113.9' } });
  assert.equal(right.status, 429); // even the right password waits
  // a different real client is unaffected
  const other = await req('/login', { method: 'POST', body: { password: 'pw' },
    headers: { 'X-Forwarded-For': '10.0.0.1, 198.51.100.7' } });
  assert.equal(other.status, 302);
});

test('archive: files removed first; a failed removal leaves the event active and retry works', async (t) => {
  const { req, signIn, db, storage, base, dir } = setup(t);
  const cookie = await signIn();
  await req('/admin/events', { method: 'POST', body: { names: 'Ana & Ben' }, cookie });
  const [event] = db.listEvents();
  const real = storage.removeEvent;
  let fail = true;
  storage.removeEvent = async (...a) => { if (fail) throw new Error('disk error'); return real(...a); };
  const orig = console.error; console.error = () => {};
  let res;
  try { res = await req(`/admin/events/${event.slug}/archive`, { method: 'POST', body: { confirm: 'Ana & Ben' }, cookie }); }
  finally { console.error = orig; }
  assert.equal(res.status, 500);
  assert.match(await res.text(), /nothing was archived/);
  assert.equal(db.listEvents()[0].archived_at, null);
  assert.equal((await fetch(`${base}/g/${event.slug}`)).status, 200);
  fail = false;
  const retry = await req(`/admin/events/${event.slug}/archive`, { method: 'POST', body: { confirm: 'Ana & Ben' }, cookie });
  assert.equal(retry.status, 303);
  assert.ok(db.listEvents()[0].archived_at);
  assert.equal((await fetch(`${base}/g/${event.slug}`)).status, 404);
  assert.ok(dir);
});
