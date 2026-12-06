// Serves the site's pages from this repository at a pinned commit, through the jsDelivr CDN, with the
// right content types. Pages then get the photos and reels the owner published in the admin
// (content/live.json in storage) swapped into their marked blocks; with nothing published they are
// served exactly as built. /any-page?preview=1 shows the unpublished draft, to a logged-in admin only.
// With LOCAL_SITE set (tools/dev.js) files are read from disk instead of jsDelivr.
const fs = require('fs'), path = require('path');
const SHA = '__COMMIT_SHA__';   // the commit whose static files are served (update on every deploy)
const BASE = 'https://cdn.jsdelivr.net/gh/__OWNER__/__REPO__@' + SHA + '/__SITE_DIR__/';
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'application/javascript; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', avif: 'image/avif', xml: 'application/xml; charset=utf-8', txt: 'text/plain; charset=utf-8', woff2: 'font/woff2', json: 'application/json; charset=utf-8' };
const { inject } = require('./_lib/render');
const store = require('./_lib/store');
const { authed } = require('./_lib/auth');
const { versions } = require('./_lib/versions');

let cache = { at: 0, data: null };
async function published() {   // read at most every 15 s per server instance
  if (Date.now() - cache.at < Number(process.env.CONTENT_CACHE_MS ?? 15000)) return cache.data;
  try { cache = { at: Date.now(), data: await store.getJSON('content/live.json') }; } catch (e) { console.error(e); cache.at = Date.now(); }
  return cache.data;
}
async function latestDraft() { const { drafts } = await versions(); return drafts[0] ? store.readJSON(drafts[0].url) : null; }
async function getFile(p) {
  if (process.env.LOCAL_SITE) { const f = path.join(process.env.LOCAL_SITE, p); return f.startsWith(process.env.LOCAL_SITE) && fs.existsSync(f) ? { ok: true, body: fs.readFileSync(f) } : { ok: false }; }
  const r = await fetch(BASE + p); return r.ok ? { ok: true, body: Buffer.from(await r.arrayBuffer()) } : { ok: false };
}

module.exports = async (req, res) => {
  const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  let p = String(q.p || '').replace(/^\/+/, '');
  if (p.includes('..') || p.startsWith('api/') || p.startsWith('.')) p = '__none__';
  if (/\.html$/.test(p)) {                       // clean URLs: /about.html -> /about
    res.statusCode = 308; res.setHeader('Location', '/' + p.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '')); return res.end();
  }
  if (p === '') p = 'index.html';
  else if (p === 'admin' || p === 'admin/') p = 'admin.html';
  else if (!/\.[a-z0-9]+$/i.test(p)) p += '.html';
  const ext = p.split('.').pop().toLowerCase();
  if (p === 'admin/config.json') { res.setHeader('Content-Type', TYPES.json); res.setHeader('Cache-Control', 'no-store'); return res.end(JSON.stringify(require('./_lib/config.json'))); }
  let r = TYPES[ext] ? await getFile(p) : { ok: false };
  let status = 200;
  if (!r.ok) { status = 404; r = await getFile('404.html'); }
  let body = r.body;
  const preview = ext === 'html' && 'preview' in q && authed(req);
  if (status === 200 && ext === 'html' && body.includes('<!--d:')) {
    const content = preview ? await latestDraft().catch(() => null) : await published();
    if (content) body = Buffer.from(inject(body.toString('utf8'), content));
    if (preview) body = Buffer.from(body.toString('utf8').replace('<body>', '<body><div style="position:fixed;z-index:99;left:50%;bottom:16px;transform:translateX(-50%);background:#f2f2ef;color:#111;font:500 13px/1 system-ui,sans-serif;padding:10px 16px;border-radius:99px;box-shadow:0 6px 24px rgba(0,0,0,.4)">Preview: not published yet</div>'));
  }
  res.statusCode = status;
  res.setHeader('Content-Type', status === 404 ? TYPES.html : TYPES[ext]);
  if (preview || p === 'admin.html' || ext === 'json') { res.setHeader('Cache-Control', 'no-store'); res.setHeader('CDN-Cache-Control', 'no-store'); }
  else if (ext === 'html') { res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate'); res.setHeader('CDN-Cache-Control', 'public, s-maxage=45, stale-while-revalidate=86400'); }
  else { res.setHeader('Cache-Control', ext === 'woff2' ? 'public, max-age=31536000, immutable' : 'public, max-age=300'); res.setHeader('CDN-Cache-Control', 'public, s-maxage=31536000, stale-while-revalidate=604800'); }
  res.end(body);
};
