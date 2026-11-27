// SQLite storage using Node's built-in driver (Node 22.5+), so there is nothing native to compile.
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

// On Railway, a mounted volume sets RAILWAY_VOLUME_MOUNT_PATH; keep the database there so it survives redeploys.
const DB_PATH = process.env.DB_PATH
  || (process.env.RAILWAY_VOLUME_MOUNT_PATH && path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'inventory.db'))
  || path.join(__dirname, 'data', 'inventory.db');
// True when running on Railway with no volume: data would be wiped on the next deploy.
const EPHEMERAL = Boolean(process.env.RAILWAY_ENVIRONMENT && !process.env.RAILWAY_VOLUME_MOUNT_PATH && !process.env.DB_PATH);
if (EPHEMERAL) console.warn('WARNING: no Railway volume attached. Inventory data will be lost on the next deploy.');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS items (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    tag           TEXT UNIQUE,
    name          TEXT NOT NULL,
    category      TEXT NOT NULL,
    brand         TEXT DEFAULT '',
    model         TEXT DEFAULT '',
    serial        TEXT DEFAULT '',
    home_location TEXT DEFAULT '',
    location      TEXT DEFAULT '',
    status        TEXT NOT NULL DEFAULT 'available',
    holder        TEXT DEFAULT '',
    project       TEXT DEFAULT '',
    due_date      TEXT DEFAULT '',
    value         REAL,
    purchase_date TEXT DEFAULT '',
    notes         TEXT DEFAULT '',
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_items_serial ON items(serial);
  CREATE INDEX IF NOT EXISTS idx_items_category ON items(category);

  CREATE TABLE IF NOT EXISTS events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id    INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    type       TEXT NOT NULL,
    person     TEXT DEFAULT '',
    project    TEXT DEFAULT '',
    location   TEXT DEFAULT '',
    note       TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_events_item ON events(item_id, created_at);

  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);

  CREATE TABLE IF NOT EXISTS photos (
    item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
    mime    TEXT NOT NULL,
    data    BLOB NOT NULL
  );
`);
// Columns added after the first release.
if (!db.prepare('PRAGMA table_info(items)').all().some((c) => c.name === 'photo_v')) {
  db.exec("ALTER TABLE items ADD COLUMN photo_v TEXT NOT NULL DEFAULT ''");
}

const CATEGORIES = [
  'Cameras',
  'Lenses',
  'Audio',
  'Lighting',
  'Stands, Support & Grip',
  'Accessories',
  'Video & Streaming',
  'Power & Batteries',
  'Media & Storage',
  'Cables & Adapters',
  'Computers',
  'Cases & Bags',
  'Other',
];

const STATUSES = {
  available: 'Available',
  checked_out: 'Checked out',
  broken: 'Broken',
  repair: 'In repair',
  missing: 'Missing',
  retired: 'Retired',
};

const TAG_PREFIX = process.env.TAG_PREFIX || 'TCS';
const makeTag = (id) => `${TAG_PREFIX}-${String(id).padStart(4, '0')}`;

const EDITABLE = ['name', 'category', 'brand', 'model', 'serial', 'home_location', 'location',
  'value', 'purchase_date', 'notes', 'tag'];

function clean(v) {
  return typeof v === 'string' ? v.trim() : v;
}

function logEvent(itemId, type, { person = '', project = '', location = '', note = '' } = {}) {
  db.prepare(`INSERT INTO events (item_id, type, person, project, location, note) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(itemId, type, clean(person) || '', clean(project) || '', clean(location) || '', clean(note) || '');
}

function getItem(id) {
  return db.prepare('SELECT * FROM items WHERE id = ?').get(id);
}

// Accepts an asset tag, a scanned label URL (…/i/TCS-0001), or a manufacturer serial number.
function lookup(code) {
  let c = String(code || '').trim();
  const m = c.match(/\/i\/([^/?#\s]+)\s*$/);
  if (m) c = decodeURIComponent(m[1]);
  if (!c) return [];
  const byTag = db.prepare('SELECT * FROM items WHERE tag = ? COLLATE NOCASE').get(c);
  if (byTag) return [byTag];
  return db.prepare('SELECT * FROM items WHERE serial <> \'\' AND serial = ? COLLATE NOCASE').all(c);
}

function listItems({ q, category, status } = {}) {
  const where = [];
  const args = [];
  if (category) { where.push('category = ?'); args.push(category); }
  if (status) {
    const list = String(status).split(',').filter((s) => STATUSES[s]);
    where.push(`status IN (${list.map(() => '?').join(',') || "''"})`);
    args.push(...list);
  }
  else { where.push("status <> 'retired'"); }
  if (q) {
    where.push(`(name LIKE ? OR tag LIKE ? OR brand LIKE ? OR model LIKE ? OR serial LIKE ?
                 OR holder LIKE ? OR project LIKE ? OR location LIKE ?)`);
    const like = `%${q}%`;
    args.push(like, like, like, like, like, like, like, like);
  }
  const sql = `SELECT * FROM items ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY category, name COLLATE NOCASE, tag`;
  return db.prepare(sql).all(...args);
}

function createItem(data) {
  const name = clean(data.name);
  if (!name) throw httpError(400, 'Name is required');
  const category = CATEGORIES.includes(data.category) ? data.category : 'Other';
  const home = clean(data.home_location) || '';
  const value = data.value === '' || data.value == null ? null : Number(data.value);
  const tag = clean(data.tag) || null;
  if (tag && db.prepare('SELECT 1 FROM items WHERE tag = ? COLLATE NOCASE').get(tag)) {
    throw httpError(409, `Tag ${tag} is already in use`);
  }
  const r = db.prepare(`INSERT INTO items (tag, name, category, brand, model, serial, home_location, location,
                         value, purchase_date, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(tag, name, category, clean(data.brand) || '', clean(data.model) || '', clean(data.serial) || '',
      home, clean(data.location) || home, Number.isFinite(value) ? value : null,
      clean(data.purchase_date) || '', clean(data.notes) || '');
  const id = Number(r.lastInsertRowid);
  if (!tag) db.prepare('UPDATE items SET tag = ? WHERE id = ?').run(makeTag(id), id);
  logEvent(id, 'added', { location: clean(data.location) || home, note: 'Added to inventory' });
  return getItem(id);
}

function updateItem(id, data) {
  const item = getItem(id);
  if (!item) throw httpError(404, 'Item not found');
  const sets = [];
  const args = [];
  for (const k of EDITABLE) {
    if (!(k in data)) continue;
    let v = clean(data[k]);
    if (k === 'category' && !CATEGORIES.includes(v)) v = 'Other';
    if (k === 'value') v = v === '' || v == null ? null : Number(v);
    if (k === 'tag') {
      if (!v) continue;
      const clash = db.prepare('SELECT id FROM items WHERE tag = ? COLLATE NOCASE AND id <> ?').get(v, id);
      if (clash) throw httpError(409, `Tag ${v} is already in use`);
    }
    if (k === 'name' && !v) throw httpError(400, 'Name is required');
    sets.push(`${k} = ?`);
    args.push(v ?? '');
  }
  if (sets.length) {
    db.prepare(`UPDATE items SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(...args, id);
    logEvent(id, 'edited', { note: 'Details updated' });
  }
  return getItem(id);
}

function checkOut(id, { person, project, location, due_date, note }) {
  const item = getItem(id);
  if (!item) throw httpError(404, 'Item not found');
  if (!clean(person)) throw httpError(400, 'Who is taking it?');
  if (item.status === 'retired') throw httpError(400, `${item.tag} is retired`);
  if (item.status === 'broken' || item.status === 'repair') {
    throw httpError(400, `${item.tag} is marked ${STATUSES[item.status].toLowerCase()}. Mark it fixed first.`);
  }
  db.prepare(`UPDATE items SET status = 'checked_out', holder = ?, project = ?, location = ?, due_date = ?,
              updated_at = datetime('now') WHERE id = ?`)
    .run(clean(person), clean(project) || '', clean(location) || '', clean(due_date) || '', id);
  logEvent(id, 'checked_out', { person, project, location, note: [note, due_date && `Due back ${due_date}`].filter(Boolean).join(' · ') });
  return getItem(id);
}

function checkIn(id, { person, location, note }) {
  const item = getItem(id);
  if (!item) throw httpError(404, 'Item not found');
  const loc = clean(location) || item.home_location || '';
  db.prepare(`UPDATE items SET status = 'available', holder = '', project = '', due_date = '', location = ?,
              updated_at = datetime('now') WHERE id = ?`).run(loc, id);
  logEvent(id, 'checked_in', { person, location: loc, note });
  return getItem(id);
}

function setStatus(id, { status, note, location, person }) {
  const item = getItem(id);
  if (!item) throw httpError(404, 'Item not found');
  if (!STATUSES[status]) throw httpError(400, 'Unknown status');
  if (status === 'checked_out') throw httpError(400, 'Use check out instead');
  const loc = clean(location) || (status === 'available' ? item.home_location : item.location) || '';
  db.prepare(`UPDATE items SET status = ?, location = ?, holder = '', project = '', due_date = '',
              updated_at = datetime('now') WHERE id = ?`).run(status, loc, id);
  logEvent(id, status, { person, location: loc, note });
  return getItem(id);
}

function moveItem(id, { location, person, note }) {
  const item = getItem(id);
  if (!item) throw httpError(404, 'Item not found');
  if (!clean(location)) throw httpError(400, 'Where is it now?');
  db.prepare(`UPDATE items SET location = ?, updated_at = datetime('now') WHERE id = ?`).run(clean(location), id);
  logEvent(id, 'moved', { person, location, note });
  return getItem(id);
}

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
function setPhoto(id, mime, data) {
  if (!getItem(id)) throw httpError(404, 'Item not found');
  mime = String(mime || '').split(';')[0].trim().toLowerCase();
  if (!PHOTO_TYPES.includes(mime)) throw httpError(415, 'Use a JPEG, PNG, WebP or GIF image');
  if (!data || !data.length) throw httpError(400, 'The image is empty');
  db.prepare('INSERT OR REPLACE INTO photos (item_id, mime, data) VALUES (?, ?, ?)').run(id, mime, data);
  db.prepare("UPDATE items SET photo_v = ?, updated_at = datetime('now') WHERE id = ?").run(Date.now().toString(36), id);
  return getItem(id);
}
function getPhoto(id) {
  return db.prepare('SELECT mime, data FROM photos WHERE item_id = ?').get(id);
}
function removePhoto(id) {
  db.prepare('DELETE FROM photos WHERE item_id = ?').run(id);
  db.prepare("UPDATE items SET photo_v = '' WHERE id = ?").run(id);
  return getItem(id);
}

function deleteItem(id) {
  db.prepare('DELETE FROM items WHERE id = ?').run(id);
}

function history(id) {
  return db.prepare('SELECT * FROM events WHERE item_id = ? ORDER BY created_at DESC, id DESC').all(id);
}

function recentActivity(limit = 30) {
  return db.prepare(`SELECT e.*, i.tag, i.name FROM events e JOIN items i ON i.id = e.item_id
                     WHERE e.type <> 'edited' ORDER BY e.created_at DESC, e.id DESC LIMIT ?`).all(limit);
}

function stats() {
  const byStatus = Object.fromEntries(Object.keys(STATUSES).map((s) => [s, 0]));
  for (const r of db.prepare('SELECT status, COUNT(*) n FROM items GROUP BY status').all()) byStatus[r.status] = r.n;
  const byCategory = db.prepare(`SELECT category, COUNT(*) total,
      SUM(status = 'available') available, SUM(status = 'checked_out') out
      FROM items WHERE status <> 'retired' GROUP BY category`).all();
  const out = db.prepare(`SELECT * FROM items WHERE status = 'checked_out'
      ORDER BY (due_date = ''), due_date, holder COLLATE NOCASE`).all();
  const attention = db.prepare(`SELECT * FROM items WHERE status IN ('broken', 'repair', 'missing') ORDER BY status, name`).all();
  return { byStatus, byCategory, out, attention };
}

// TCS's own gear list lives in gear/tcs-starter.json. An empty database gets the whole list on first start.
// A database that already had an earlier version of the list gets only the newer additions ("batch"),
// plus the category changes below, so labels already printed keep their tags.
const ASSIGNED = 'Production laptop';
// Checks items out to the people listed under "holders" in the gear list, if they're still sitting in the studio.
function applyHolders(list) {
  for (const { qty = 1, name, holders = {} } of list) {
    for (const [i, person] of Object.entries(holders)) {
      const it = db.prepare('SELECT * FROM items WHERE name = ?').get(qty > 1 ? `${name} #${i}` : name);
      if (it && it.status === 'available') checkOut(it.id, { person, project: ASSIGNED, note: 'Assigned for production' });
    }
  }
}
// Corrects a misspelt name everywhere it appears: who has an item now, and the history.
function renamePeople(map) {
  for (const [from, to] of Object.entries(map)) {
    db.prepare('UPDATE items SET holder = ? WHERE holder = ?').run(to, from);
    db.prepare('UPDATE events SET person = ? WHERE person = ?').run(to, from);
  }
}
const UPGRADES = {
  4: (list) => applyHolders(list),
  5: (list) => applyHolders(list),
  6: () => renamePeople({ Roderick: 'Rodrick', Kobe: 'Kobby' }),
  2: () => {
    db.exec(`UPDATE items SET category = 'Video & Streaming' WHERE category = 'Monitors & Video Transmission';
             UPDATE items SET category = 'Computers' WHERE category = 'Computers & Accessories';
             UPDATE items SET category = 'Accessories' WHERE name IN ('Teleprompter', 'Fog / smoke machine');`);
  },
};
const setting = (k) => db.prepare('SELECT value FROM settings WHERE key = ?').get(k)?.value;
const setSetting = (k, v) => db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(k, String(v));

function addFromList(entries) {
  let n = 0;
  for (const { qty = 1, name, broken = [], holders = {}, batch, ...rest } of entries) {
    for (let i = 1; i <= qty; i++) {
      const it = createItem({ ...rest, name: qty > 1 ? `${name} #${i}` : name });
      if (broken.includes(i)) setStatus(it.id, { status: 'broken', note: 'Not working' });
      if (holders[i]) checkOut(it.id, { person: holders[i], project: ASSIGNED, note: 'Assigned for production' });
      n++;
    }
  }
  return n;
}

function loadStarterList() {
  const list = JSON.parse(fs.readFileSync(path.join(__dirname, 'gear', 'tcs-starter.json'), 'utf8'));
  const latest = Math.max(...list.map((e) => e.batch || 1), ...Object.keys(UPGRADES).map(Number));
  const started = setting('starter_loaded');
  const count = db.prepare('SELECT COUNT(*) n FROM items').get().n;
  let n = 0;
  db.exec('BEGIN');
  try {
    if (!started && count === 0) {
      n = addFromList(list);
      setSetting('starter_loaded', new Date().toISOString());
    } else if (started) {
      for (let b = Number(setting('starter_batch') || 1) + 1; b <= latest; b++) {
        if (UPGRADES[b]) UPGRADES[b](list);
        n += addFromList(list.filter((e) => e.batch === b));
      }
    }
    if (started || n) setSetting('starter_batch', latest);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return n;
}

function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

module.exports = {
  db, DB_PATH, EPHEMERAL, CATEGORIES, STATUSES, lookup, listItems, getItem, createItem, updateItem, checkOut, checkIn,
  setStatus, moveItem, deleteItem, history, recentActivity, stats, httpError, loadStarterList, setPhoto, getPhoto, removePhoto,
};
