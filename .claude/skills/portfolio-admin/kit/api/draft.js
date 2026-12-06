// GET: the latest saved draft and what is live.  PUT {data, rev}: save the draft as number rev + 1;
// if that number is already taken, another tab or device saved first (409).
const { route, send, readJSON } = require('./_lib/http');
const { requireAuth } = require('./_lib/auth');
const store = require('./_lib/store');
const { clean } = require('./_lib/content');
const { versions, num, draftPath } = require('./_lib/versions');

module.exports = route(['GET', 'PUT'], async (req, res) => {
  requireAuth(req);
  if (req.method === 'GET') {
    const { drafts, pubs } = await versions();
    const [draft, published] = await Promise.all([drafts[0] && store.readJSON(drafts[0].url), pubs[0] && store.readJSON(pubs[0].url)]);
    if (draft) draft.rev = num(drafts[0]);
    return send(res, 200, { draft: draft || null, published: published || null, canUndo: pubs.length > 1 });
  }
  const { data, rev } = await readJSON(req);
  const next = Math.max(0, Math.floor(Number(rev) || 0)) + 1;
  await store.put(draftPath(next), JSON.stringify({ ...clean(data), savedAt: new Date().toISOString() }), 'application/json', { overwrite: false });
  if (next > 2) await store.del([store.publicBase() + draftPath(next - 2)]).catch(() => {});
  send(res, 200, { rev: next });
});
