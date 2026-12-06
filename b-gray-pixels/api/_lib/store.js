// Storage for the admin: Vercel Blob when BLOB_READ_WRITE_TOKEN is set, otherwise a local folder
// (for testing with tools/dev.js). Same pathnames either way:
//   content/drafts/<n>.json         what the admin is editing, one numbered file per save (the last 2 kept)
//   content/published/<time>.json   each Publish (the last 2 kept: the newest is live, the one before is "go back")
//   content/live.json               copy of the newest publish, which the site reads (may lag a publish by a minute)
//   uploads/...             originals straight from the browser, deleted once processed
//   media/<id>-720.jpg ...  web sizes made by /api/process
const fs = require('fs'), path = require('path');
const TOKEN = process.env.BLOB_READ_WRITE_TOKEN || '';
const mode = TOKEN ? 'blob' : 'local';
const LOCAL = process.env.LOCAL_STORE || path.join(process.cwd(), '.local-store');
const storeId = () => (TOKEN.match(/^vercel_blob_rw_([^_]+)_/) || [])[1] || '';
const publicBase = () => mode === 'blob' ? `https://${storeId().toLowerCase()}.public.blob.vercel-storage.com/` : '/local-store/';
let blob; const B = () => blob || (blob = require('@vercel/blob'));

// overwrite: false makes the write fail with status 409 if the file already exists (used to spot two tabs saving at once).
async function put(pathname, body, contentType, { cache = 31536000, overwrite = true } = {}) {
  const taken = () => Object.assign(new Error('This was changed on another device or tab.'), { status: 409 });
  if (mode === 'local') {
    const f = path.join(LOCAL, pathname); fs.mkdirSync(path.dirname(f), { recursive: true });
    if (!overwrite && fs.existsSync(f)) throw taken();
    fs.writeFileSync(f, body);
    return { url: publicBase() + pathname, pathname };
  }
  try {
    const r = await B().put(pathname, body, { access: 'public', contentType, addRandomSuffix: false, allowOverwrite: overwrite, cacheControlMaxAge: cache });
    return { url: r.url, pathname: r.pathname };
  } catch (e) { if (!overwrite && /exist/i.test(e.message)) throw taken(); throw e; }
}
// Reads a JSON file by its URL. Only for files that are never overwritten (numbered versions), because
// public blob reads come through a CDN that can serve an overwritten file's old copy for up to a minute.
async function readJSON(url) {
  if (mode === 'local') return JSON.parse(fs.readFileSync(path.join(LOCAL, url.replace(publicBase(), '')), 'utf8'));
  const r = await fetch(url); if (!r.ok) throw new Error('Could not read ' + url);
  return r.json();
}
async function getJSON(pathname) {
  if (mode === 'local') { const f = path.join(LOCAL, pathname); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; }
  let r; try { r = await B().get(pathname, { access: 'public', useCache: false }); } catch (e) { if (e instanceof B().BlobNotFoundError) return null; throw e; }
  if (!r || r.statusCode !== 200) return null;
  return JSON.parse(Buffer.from(await new Response(r.stream).arrayBuffer()).toString('utf8'));
}
const putJSON = (pathname, obj) => put(pathname, JSON.stringify(obj), 'application/json', { cache: 60 });
async function list(prefix) {
  if (mode === 'local') {
    const root = path.join(LOCAL, prefix), out = [];
    const walk = d => { if (!fs.existsSync(d)) return; for (const n of fs.readdirSync(d)) { const f = path.join(d, n), s = fs.statSync(f); if (s.isDirectory()) walk(f); else { const p = path.relative(LOCAL, f).split(path.sep).join('/'); out.push({ pathname: p, url: publicBase() + p, uploadedAt: s.mtime, size: s.size }); } } };
    walk(fs.existsSync(root) && fs.statSync(root).isDirectory() ? root : path.dirname(root));
    return out.filter(x => x.pathname.startsWith(prefix));
  }
  const out = []; let cursor;
  do { const r = await B().list({ prefix, cursor, limit: 1000 }); out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  return out;
}
async function del(urls) {
  urls = [...new Set(urls)]; if (!urls.length) return;
  if (mode === 'local') { for (const u of urls) { const f = path.join(LOCAL, u.replace(publicBase(), '')); if (f.startsWith(LOCAL) && fs.existsSync(f)) fs.unlinkSync(f); } return; }
  for (let i = 0; i < urls.length; i += 500) await B().del(urls.slice(i, i + 500));
}
// Only files this store holds may be processed (stops the server fetching anything else).
const isOurs = (url, prefix = '') => typeof url === 'string' && url.startsWith(publicBase() + prefix) && !url.includes('..');
async function readFile(url) {
  if (mode === 'local') return fs.readFileSync(path.join(LOCAL, url.replace(publicBase(), '')));
  const r = await fetch(url); if (!r.ok) throw Object.assign(new Error('The upload could not be read. Try again.'), { status: 400 });
  return Buffer.from(await r.arrayBuffer());
}
module.exports = { mode, put, getJSON, putJSON, readJSON, list, del, isOurs, readFile, publicBase, LOCAL };
