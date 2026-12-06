// Serves the site's pages from this repository at a pinned commit, through the
// jsDelivr CDN, with the right content types. Vercel's CDN caches each response.
// Used only while the Vercel project is not connected to the repo through Git;
// once it is, delete this file and the catch-all rewrite in vercel.json.
const SHA = '046f53d4f631d64d7746f8e7903cfb95a3d57148';
const BASE = 'https://cdn.jsdelivr.net/gh/thecmrsketch/Inventory-@' + SHA + '/b-gray-pixels/';
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'application/javascript; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', avif: 'image/avif', xml: 'application/xml; charset=utf-8', txt: 'text/plain; charset=utf-8', woff2: 'font/woff2', json: 'application/json; charset=utf-8' };

module.exports = async (req, res) => {
  let p = String((req.query && req.query.p) || '').replace(/^\/+/, '');
  if (p.includes('..') || p.startsWith('api/') || p.startsWith('.')) p = '__none__';
  if (/\.html$/.test(p)) {                       // clean URLs: /about.html -> /about
    res.statusCode = 308; res.setHeader('Location', '/' + p.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '')); return res.end();
  }
  if (p === '') p = 'index.html';
  else if (!/\.[a-z0-9]+$/i.test(p)) p += '.html';
  const ext = p.split('.').pop().toLowerCase();
  let r = TYPES[ext] ? await fetch(BASE + p) : { ok: false };
  let status = 200;
  if (!r.ok) { status = 404; r = await fetch(BASE + '404.html'); }
  const body = Buffer.from(await r.arrayBuffer());
  res.statusCode = status;
  res.setHeader('Content-Type', status === 404 ? TYPES.html : TYPES[ext]);
  res.setHeader('Cache-Control', ext === 'woff2' ? 'public, max-age=31536000, immutable' : ext === 'json' ? 'no-store' : 'public, max-age=300');
  res.setHeader('CDN-Cache-Control', 'public, s-maxage=31536000, stale-while-revalidate=604800');
  res.end(body);
};
