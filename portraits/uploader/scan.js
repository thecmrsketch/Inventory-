const fs = require('node:fs/promises');
const path = require('node:path');

const STABLE_MS = 1500;
const JPEG_EXT = /\.jpe?g$/i;

async function endsWithEoi(file, size) {
  if (size < 4) return false;
  const fh = await fs.open(file, 'r');
  try {
    const b = Buffer.alloc(2);
    await fh.read(b, 0, 2, size - 2);
    return b[0] === 0xff && b[1] === 0xd9;
  } finally { await fh.close(); }
}

// A file is ready when it was seen in the previous snapshot with the same size
// and mtime at least STABLE_MS ago, and it ends with the JPEG EOI marker.
// Snapshot entries keep the time the current size/mtime was first seen.
async function scanReady(dir, prevSnapshot = new Map(), { now = Date.now } = {}) {
  const t = now();
  const snapshot = new Map();
  const ready = [];
  let names;
  try { names = await fs.readdir(dir); } catch { return { ready, snapshot }; }
  for (const name of names.sort()) {
    if (name.startsWith('.') || !JPEG_EXT.test(name)) continue;
    const full = path.join(dir, name);
    let st;
    try { st = await fs.stat(full); } catch { continue; }
    if (!st.isFile()) continue;
    const prev = prevSnapshot.get(name);
    const same = prev && prev.size === st.size && prev.mtimeMs === st.mtimeMs;
    const since = same ? prev.since : t;
    snapshot.set(name, { size: st.size, mtimeMs: st.mtimeMs, since });
    if (same && t - since >= STABLE_MS) {
      try { if (await endsWithEoi(full, st.size)) ready.push({ name, mtimeMs: st.mtimeMs }); } catch { /* vanished */ }
    }
  }
  ready.sort((a, b) => a.mtimeMs - b.mtimeMs || (a.name < b.name ? -1 : 1)); // arrival order
  return { ready: ready.map((r) => r.name), snapshot };
}

module.exports = { scanReady, STABLE_MS };
