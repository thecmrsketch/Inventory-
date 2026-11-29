// SQLite storage for the portrait gallery, using Node's built-in driver (Node 22.5+).
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

function makeSlug(names) {
  const kebab = String(names || '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'event';
  let rand = '';
  for (let i = 0; i < 6; i++) rand += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return `${kebab}-${rand}`;
}

function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS events (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      slug         TEXT NOT NULL UNIQUE,
      names        TEXT NOT NULL,
      date         TEXT NOT NULL DEFAULT '',
      upload_token TEXT NOT NULL,
      created_at   TEXT NOT NULL,
      archived_at  TEXT
    );

    CREATE TABLE IF NOT EXISTS photos (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id   INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      file_name  TEXT NOT NULL,
      hash       TEXT NOT NULL,
      version    INTEGER NOT NULL DEFAULT 1,
      width      INTEGER NOT NULL DEFAULT 0,
      height     INTEGER NOT NULL DEFAULT 0,
      hidden     INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (event_id, file_name)
    );
    CREATE INDEX IF NOT EXISTS idx_photos_event ON photos(event_id, id);
  `);

  // Millisecond timestamps, forced strictly increasing so "latest" is never ambiguous.
  let lastTs = 0;
  const now = () => {
    lastTs = Math.max(Date.now(), lastTs + 1);
    return new Date(lastTs).toISOString();
  };

  const q = {
    insertEvent: db.prepare('INSERT INTO events (slug, names, date, upload_token, created_at) VALUES (?, ?, ?, ?, ?)'),
    eventById: db.prepare('SELECT * FROM events WHERE id = ?'),
    eventBySlug: db.prepare('SELECT * FROM events WHERE slug = ? AND archived_at IS NULL'),
    listEvents: db.prepare('SELECT * FROM events ORDER BY id DESC'),
    archive: db.prepare('UPDATE events SET archived_at = ? WHERE id = ? AND archived_at IS NULL'),
    photoByName: db.prepare('SELECT * FROM photos WHERE event_id = ? AND file_name = ?'),
    photoById: db.prepare('SELECT * FROM photos WHERE event_id = ? AND id = ?'),
    insertPhoto: db.prepare(`INSERT INTO photos (event_id, file_name, hash, width, height, created_at, updated_at)
                             VALUES (?, ?, ?, ?, ?, ?, ?)`),
    replacePhoto: db.prepare(`UPDATE photos SET hash = ?, width = ?, height = ?, version = version + 1, updated_at = ?
                              WHERE id = ?`),
    setHidden: db.prepare('UPDATE photos SET hidden = ? WHERE event_id = ? AND id = ?'),
    listVisible: db.prepare('SELECT * FROM photos WHERE event_id = ? AND hidden = 0 ORDER BY id DESC'),
    listAll: db.prepare('SELECT * FROM photos WHERE event_id = ? ORDER BY id DESC'),
    lastPhoto: db.prepare('SELECT * FROM photos WHERE event_id = ? AND hidden = 0 ORDER BY updated_at DESC, id DESC LIMIT 1'),
  };

  return {
    createEvent({ names, date }) {
      const upload_token = crypto.randomBytes(32).toString('base64url');
      for (let attempt = 0; ; attempt++) {
        try {
          const r = q.insertEvent.run(makeSlug(names), String(names || '').trim(), date || '', upload_token, now());
          return q.eventById.get(Number(r.lastInsertRowid));
        } catch (e) {
          if (attempt < 5 && /UNIQUE/.test(e.message)) continue; // slug collision: draw a new suffix
          throw e;
        }
      }
    },
    getEventBySlug(slug) {
      return q.eventBySlug.get(String(slug)) || null;
    },
    listEvents() {
      return q.listEvents.all();
    },
    archiveEvent(id) {
      q.archive.run(now(), id);
    },
    // Same name + same hash is a no-op (safe retries); same name + new hash replaces in place.
    upsertPhoto(eventId, { fileName, hash, width = 0, height = 0 }) {
      const existing = q.photoByName.get(eventId, fileName);
      if (!existing) {
        const t = now();
        const r = q.insertPhoto.run(eventId, fileName, hash, width, height, t, t);
        return { photo: q.photoById.get(eventId, Number(r.lastInsertRowid)), change: 'created' };
      }
      if (existing.hash === hash) return { photo: existing, change: 'unchanged' };
      q.replacePhoto.run(hash, width, height, now(), existing.id);
      return { photo: q.photoById.get(eventId, existing.id), change: 'replaced' };
    },
    getPhoto(eventId, photoId) {
      return q.photoById.get(eventId, photoId) || null;
    },
    getPhotoByName(eventId, fileName) {
      return q.photoByName.get(eventId, fileName) || null;
    },
    setHidden(eventId, photoId, hidden) {
      q.setHidden.run(hidden ? 1 : 0, eventId, photoId);
      return q.photoById.get(eventId, photoId) || null;
    },
    // Newest created first; a replaced photo keeps its place.
    listPhotos(eventId, { includeHidden = false } = {}) {
      return (includeHidden ? q.listAll : q.listVisible).all(eventId);
    },
    lastPhoto(eventId) {
      return q.lastPhoto.get(eventId) || null;
    },
    close() {
      db.close();
    },
  };
}

module.exports = { openDb, makeSlug };
