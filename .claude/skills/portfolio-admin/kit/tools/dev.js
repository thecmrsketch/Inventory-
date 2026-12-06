// Local test server for the site and its admin, with storage in a local folder (no Vercel needed).
//   ADMIN_PASSWORD=test node tools/dev.js [port]      then open http://localhost:4400/admin
// Needs @vercel/blob and sharp installed (npm install in the site folder, or NODE_PATH pointing at them).
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
process.env.LOCAL_SITE = ROOT + path.sep;
process.env.LOCAL_STORE = process.env.LOCAL_STORE || path.join(ROOT, '.local-store');
delete process.env.BLOB_READ_WRITE_TOKEN;
process.env.CONTENT_CACHE_MS = '0';   // show a publish at once when testing
const port = Number(process.argv[2] || 4400);
const TYPES = { jpg: 'image/jpeg', avif: 'image/avif', png: 'image/png', json: 'application/json', webp: 'image/webp' };
const fn = name => require(path.join(ROOT, 'api', name + '.js'));

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  req.query = Object.fromEntries(u.searchParams);
  try {
    if (u.pathname.startsWith('/local-store/')) {
      const f = path.join(process.env.LOCAL_STORE, decodeURIComponent(u.pathname.slice(13)));
      if (!f.startsWith(process.env.LOCAL_STORE) || !fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
      res.setHeader('Content-Type', TYPES[f.split('.').pop()] || 'application/octet-stream'); return res.end(fs.readFileSync(f));
    }
    const m = u.pathname.match(/^\/api\/([a-z]+)$/);
    if (m && fs.existsSync(path.join(ROOT, 'api', m[1] + '.js'))) return await fn(m[1])(req, res);
    if (u.pathname.startsWith('/img/')) {   // on Vercel these come from jsDelivr
      const f = path.join(ROOT, u.pathname); if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
      res.setHeader('Content-Type', TYPES[f.split('.').pop()]); return res.end(fs.readFileSync(f));
    }
    req.query.p = u.pathname.slice(1);
    return await fn('site')(req, res);
  } catch (e) { console.error(e); res.statusCode = 500; res.end('error'); }
}).listen(port, () => console.log(`http://localhost:${port}  (admin: /admin, storage: ${process.env.LOCAL_STORE})`));
