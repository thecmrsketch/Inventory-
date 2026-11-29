const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../server/db');

const photo = (hash, extra = {}) => ({ fileName: 'a.jpg', hash, width: 3000, height: 2000, ...extra });

test('createEvent slug format', () => {
  const db = openDb(':memory:');
  const e = db.createEvent({ names: 'Amara & Daniel', date: '2026-06-01' });
  assert.match(e.slug, /^amara-daniel-[a-z0-9]{6}$/);
  assert.equal(Buffer.from(e.upload_token, 'base64url').length, 32);
  assert.equal(e.archived_at, null);
  assert.equal(db.listEvents().length, 1);
});

test('upsert create/unchanged/replace', () => {
  const db = openDb(':memory:');
  const e = db.createEvent({ names: 'A & B', date: '2026-06-01' });
  const first = db.upsertPhoto(e.id, photo('h1'));
  assert.equal(first.change, 'created');
  assert.equal(first.photo.version, 1);
  const same = db.upsertPhoto(e.id, photo('h1'));
  assert.equal(same.change, 'unchanged');
  assert.equal(same.photo.id, first.photo.id);
  assert.equal(same.photo.version, 1);
  const rep = db.upsertPhoto(e.id, photo('h2'));
  assert.equal(rep.change, 'replaced');
  assert.equal(rep.photo.id, first.photo.id);
  assert.equal(rep.photo.version, 2);
  assert.equal(rep.photo.hash, 'h2');
  assert.equal(db.listPhotos(e.id).length, 1);
});

test('hidden excluded', () => {
  const db = openDb(':memory:');
  const e = db.createEvent({ names: 'A & B', date: '2026-06-01' });
  const { photo: p } = db.upsertPhoto(e.id, photo('h1'));
  assert.equal(db.setHidden(e.id, p.id, true).hidden, 1);
  assert.equal(db.listPhotos(e.id).length, 0);
  assert.equal(db.listPhotos(e.id, { includeHidden: true }).length, 1);
  // a replace keeps hidden as it was
  assert.equal(db.upsertPhoto(e.id, photo('h2')).photo.hidden, 1);
  assert.equal(db.setHidden(e.id, 9999, true), null);
});

test('listPhotos newest first, replace keeps place; lastPhoto', () => {
  const db = openDb(':memory:');
  const e = db.createEvent({ names: 'A & B', date: '2026-06-01' });
  assert.equal(db.lastPhoto(e.id), null);
  db.upsertPhoto(e.id, photo('h1', { fileName: 'one.jpg' }));
  db.upsertPhoto(e.id, photo('h2', { fileName: 'two.jpg' }));
  db.upsertPhoto(e.id, photo('h3', { fileName: 'one.jpg' }));
  assert.deepEqual(db.listPhotos(e.id).map((p) => p.file_name), ['two.jpg', 'one.jpg']);
  assert.equal(db.lastPhoto(e.id).file_name, 'one.jpg');
});

test('archived not found', () => {
  const db = openDb(':memory:');
  const e = db.createEvent({ names: 'A & B', date: '2026-06-01' });
  assert.equal(db.getEventBySlug(e.slug).id, e.id);
  db.archiveEvent(e.id);
  assert.equal(db.getEventBySlug(e.slug), null);
});

test('lastPhoto skips hidden photos', () => {
  const db = openDb(':memory:');
  const e = db.createEvent({ names: 'A & B', date: '2026-06-01' });
  const a = db.upsertPhoto(e.id, photo('h1', { fileName: 'one.jpg' }));
  const b = db.upsertPhoto(e.id, photo('h2', { fileName: 'two.jpg' }));
  const idOf = (r) => (r.photo || r).id;
  assert.equal(db.lastPhoto(e.id).file_name, 'two.jpg');
  db.setHidden(e.id, idOf(b), true);
  assert.equal(db.lastPhoto(e.id).file_name, 'one.jpg');
  db.setHidden(e.id, idOf(a), true);
  assert.equal(db.lastPhoto(e.id), null);
});
