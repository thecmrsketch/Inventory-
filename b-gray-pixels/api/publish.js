// POST {rev}: make saved draft number rev live, then delete uploaded files nothing uses any more.
// POST {undo: true}: take the newest publish away, so the one before it is live again.
const { route, send, readJSON } = require('./_lib/http');
const { requireAuth } = require('./_lib/auth');
const store = require('./_lib/store');
const { live, files } = require('./_lib/content');
const { versions, num, draftPath } = require('./_lib/versions');
const base = u => u.replace(/-(720|1440)\.(jpg|avif)$/, '');

module.exports = route(['POST'], async (req, res) => {
  requireAuth(req);
  const body = await readJSON(req, 10000);
  const { drafts, pubs } = await versions();
  if (body.undo) {
    if (pubs.length < 2) return send(res, 400, { error: 'There is no earlier version to go back to.' });
    const prev = await store.readJSON(pubs[1].url);
    await store.putJSON('content/live.json', prev);
    await store.del([pubs[0].url]);
    return send(res, 200, { ok: true });
  }
  if (!drafts.length) return send(res, 400, { error: 'There is nothing saved to publish yet.' });
  if (Number(body.rev) !== num(drafts[0])) return send(res, 409, { error: 'This was changed on another device or tab. Reload, then publish.' });
  const draft = await store.readJSON(drafts[0].url);
  const out = { ...live(draft), publishedAt: new Date().toISOString(), rev: num(drafts[0]) };
  const stamp = String(Date.now()).padStart(14, '0');
  await store.put(`content/published/${stamp}.json`, JSON.stringify(out), 'application/json');
  await store.putJSON('content/live.json', out);
  // Keep the new publish and the one before it (for "go back"); tidy files nothing uses any more.
  let removed = 0;
  try {
    const keepPubs = pubs.slice(0, 1), old = pubs.slice(1);
    const kept = await Promise.all(keepPubs.map(p => store.readJSON(p.url)));
    const keep = new Set([...files(draft), ...kept.flatMap(files)]);
    const media = await store.list('media/');
    const unused = media.filter(b => !keep.has(base(b.url)));
    const stale = (await store.list('uploads/')).filter(b => Date.now() - new Date(b.uploadedAt).getTime() > 864e5);
    await store.del([...unused, ...stale, ...old].map(b => b.url));
    removed = new Set(unused.map(b => base(b.url))).size;
  } catch (e) { console.error('cleanup', e); }
  send(res, 200, { ok: true, removed });
});
