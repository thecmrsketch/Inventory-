// Uploads go straight from the browser to storage. On Vercel this hands the browser a short-lived
// upload token (only when logged in); locally the file is PUT here instead.
const { route, send, readJSON, readRaw } = require('./_lib/http');
const { requireAuth, authed } = require('./_lib/auth');
const store = require('./_lib/store');
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/avif', 'image/tiff'];

module.exports = route(['POST', 'PUT'], async (req, res) => {
  if (store.mode === 'local') {
    requireAuth(req);
    const p = String(req.query?.path || new URL(req.url, 'http://x').searchParams.get('path') || '');
    if (!/^uploads\/[A-Za-z0-9._\/-]+$/.test(p) || p.includes('..')) return send(res, 400, { error: 'Bad file name.' });
    const body = await readRaw(req);
    if (body.length > 60 * 1024 * 1024) return send(res, 413, { error: 'That file is over 60 MB.' });
    return send(res, 200, await store.put(p, body, req.headers['content-type'] || 'application/octet-stream'));
  }
  const { handleUpload } = require('@vercel/blob/client');
  const body = await readJSON(req);
  if (body.type === 'blob.generate-client-token' && !authed(req)) return send(res, 401, { error: 'Please log in again.' });
  const out = await handleUpload({
    body, request: req,
    onBeforeGenerateToken: async pathname => {
      if (!pathname.startsWith('uploads/')) throw Object.assign(new Error('Bad file name.'), { status: 400 });
      return { allowedContentTypes: TYPES, maximumSizeInBytes: 60 * 1024 * 1024, addRandomSuffix: true };
    },
  });
  send(res, 200, out);
});
