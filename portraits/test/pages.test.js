const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../server/db');
const { createApp } = require('../server/app');
const { galleryPage, formatEventDate } = require('../server/pages');

function setup(t) {
  const db = openDb(':memory:');
  const server = createApp({ db, storage: {}, bus: { publish() {}, subscribe: () => () => {} }, password: 'pw' }).listen(0);
  t.after(() => { server.close(); db.close(); });
  return { db, base: `http://127.0.0.1:${server.address().port}` };
}

test('gallery page renders the event', async (t) => {
  const { db, base } = setup(t);
  const event = db.createEvent({ names: 'Amara & Daniel', date: '2026-12-05' });
  const res = await fetch(`${base}/g/${event.slug}`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  const html = await res.text();
  assert.ok(html.includes('Amara'));
  assert.ok(html.includes('Daniel'));
  assert.ok(html.includes('Saturday, December 5, 2026'));
  assert.ok(html.includes('Save to Photos'));
  assert.ok(html.includes('noindex'));
  assert.ok(html.includes(`"${event.slug}"`));
});

test('gallery page escapes names', async (t) => {
  const { db, base } = setup(t);
  const event = db.createEvent({ names: '<script>alert(1)</script> & "Q"', date: '' });
  const html = await (await fetch(`${base}/g/${event.slug}`)).text();
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});

test('unknown slug is 404; assets are served', async (t) => {
  const { base } = setup(t);
  assert.equal((await fetch(`${base}/g/nope-abc123`)).status, 404);
  assert.equal((await fetch(`${base}/assets/styles.css`)).status, 200);
  assert.equal((await fetch(`${base}/assets/live.js`)).status, 200);
});

test('formatEventDate has no timezone shift and tolerates bad input', () => {
  assert.equal(formatEventDate('2026-12-05'), 'Saturday, December 5, 2026');
  assert.equal(formatEventDate('2026-01-01'), 'Thursday, January 1, 2026');
  assert.equal(formatEventDate(''), '');
  assert.equal(formatEventDate('soon'), 'soon');
});

test('galleryPage splits names around the ampersand', () => {
  const html = galleryPage({ slug: 's', names: 'A & B', date: '' });
  assert.ok(html.includes('A <i>&amp;</i> B'));
});

test('qr.svg is an SVG for the absolute gallery URL', async (t) => {
  const { db, base } = setup(t);
  const event = db.createEvent({ names: 'Amara & Daniel', date: '' });
  const res = await fetch(`${base}/g/${event.slug}/qr.svg`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /image\/svg\+xml/);
  assert.ok((await res.text()).startsWith('<svg'));
  assert.equal((await fetch(`${base}/g/nope-abc123/qr.svg`)).status, 404);
});

for (const page of ['slideshow', 'sign', 'cards']) {
  test(`${page} page shows names and the QR`, async (t) => {
    const { db, base } = setup(t);
    const event = db.createEvent({ names: 'Amara & Daniel', date: '' });
    const res = await fetch(`${base}/g/${event.slug}/${page}`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
    assert.equal(res.headers.get('x-robots-tag'), 'noindex');
    const html = await res.text();
    assert.ok(html.includes('Amara'));
    assert.ok(html.includes('Daniel'));
    assert.ok(html.includes('qr.svg'));
    assert.ok(html.includes('Scan to save your portrait'));
    assert.ok(html.includes('noindex'));
    assert.equal((await fetch(`${base}/g/nope-abc123/${page}`)).status, 404);
  });
}

test('sign and cards print the short URL without a scheme', async (t) => {
  const { db, base } = setup(t);
  const event = db.createEvent({ names: 'A & B', date: '' });
  const host = base.replace('http://', '');
  for (const page of ['sign', 'cards']) {
    const html = await (await fetch(`${base}/g/${event.slug}/${page}`)).text();
    assert.ok(html.includes(`${host}/g/${event.slug}`), page);
    assert.ok(!html.includes(`>http://${host}`), page);
  }
});

test('PUBLIC_URL overrides the request host in the QR and printed URL', async (t) => {
  const { db, base } = setup(t);
  const event = db.createEvent({ names: 'A & B', date: '' });
  process.env.PUBLIC_URL = 'https://portraits.example.com/';
  t.after(() => { delete process.env.PUBLIC_URL; });
  const html = await (await fetch(`${base}/g/${event.slug}/sign`)).text();
  assert.ok(html.includes(`portraits.example.com/g/${event.slug}`));
  assert.ok(!html.includes('//g/'));
});
