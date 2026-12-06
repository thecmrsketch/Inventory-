// POST {rev}: make the saved draft live (what was live becomes "previous"), then delete uploaded files
// that nothing uses any more.  POST {undo: true}: put the previous version back.
const { route, send, readJSON } = require('./_lib/http');
const { requireAuth } = require('./_lib/auth');
const store = require('./_lib/store');
const { live, files } = require('./_lib/content');

module.exports = route(['POST'], async (req, res) => {
  requireAuth(req);
  const body = await readJSON(req, 10000);
  if (body.undo) {
    const prev = await store.getJSON('content/previous.json');
    if (!prev) return send(res, 400, { error: 'There is no earlier version to go back to.' });
    await store.putJSON('content/live.json', { ...prev, publishedAt: new Date().toISOString(), restored: true });
    await store.del([store.publicBase() + 'content/previous.json']);
    return send(res, 200, { ok: true });
  }
  const draft = await store.getJSON('content/draft.json');
  if (!draft) return send(res, 400, { error: 'There is nothing saved to publish yet.' });
  if (Number(body.rev) !== (draft.rev || 0)) return send(res, 409, { error: 'This was changed on another device or tab. Reload, then publish.' });
  const cur = await store.getJSON('content/live.json');
  if (cur) await store.putJSON('content/previous.json', cur);
  await store.putJSON('content/live.json', { ...live(draft), publishedAt: new Date().toISOString(), rev: draft.rev });
  // Tidy storage: keep every file the draft, the live site or the previous version still uses.
  let removed = 0;
  try {
    const keep = new Set([...files(draft), ...files(cur)]);
    const media = await store.list('media/');
    const unused = media.filter(b => !keep.has(b.url.replace(/-(720|1440)\.(jpg|avif)$/, '')));
    const stale = (await store.list('uploads/')).filter(b => Date.now() - new Date(b.uploadedAt).getTime() > 864e5);
    await store.del([...unused, ...stale].map(b => b.url));
    removed = new Set(unused.map(b => b.url.replace(/-(720|1440)\.(jpg|avif)$/, ''))).size;
  } catch (e) { console.error('cleanup', e); }
  send(res, 200, { ok: true, removed });
});
