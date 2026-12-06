// Small helpers shared by the admin API functions (plain Node req/res, so they run on Vercel and in tools/dev.js).
async function readRaw(req) {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  const chunks = []; for await (const c of req) chunks.push(c); return Buffer.concat(chunks);
}
async function readJSON(req, limit = 4e6) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  const raw = typeof req.body === 'string' ? Buffer.from(req.body) : await readRaw(req);
  if (raw.length > limit) throw Object.assign(new Error('That is too much data.'), { status: 413 });
  try { return raw.length ? JSON.parse(raw.toString('utf8')) : {}; } catch { throw Object.assign(new Error('Bad request.'), { status: 400 }); }
}
function send(res, status, obj, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(obj));
}
// Requests that change something must come from this site's own pages.
function sameOrigin(req) {
  const o = req.headers.origin; if (!o) return true;
  try { return new URL(o).host === req.headers['x-forwarded-host'] || new URL(o).host === req.headers.host; } catch { return false; }
}
// Wraps a handler: method check, same-origin check for writes, and errors as JSON.
function route(methods, fn) {
  return async (req, res) => {
    try {
      if (!methods.includes(req.method)) return send(res, 405, { error: 'Not allowed.' }, { Allow: methods.join(', ') });
      if (req.method !== 'GET' && !sameOrigin(req)) return send(res, 403, { error: 'Not allowed from another site.' });
      await fn(req, res);
    } catch (e) {
      console.error(e);
      if (!res.headersSent) send(res, e.status || 500, { error: e.status ? e.message : 'Something went wrong on the server. Try again in a moment.' });
    }
  };
}
module.exports = { readRaw, readJSON, send, route };
