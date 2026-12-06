// GET: the saved draft and what is live.  PUT {data, rev}: save the draft (409 if another tab saved first).
const { route, send, readJSON } = require('./_lib/http');
const { requireAuth } = require('./_lib/auth');
const store = require('./_lib/store');
const { clean } = require('./_lib/content');

module.exports = route(['GET', 'PUT'], async (req, res) => {
  requireAuth(req);
  if (req.method === 'GET') {
    const [draft, published, previous] = await Promise.all([store.getJSON('content/draft.json'), store.getJSON('content/live.json'), store.getJSON('content/previous.json')]);
    return send(res, 200, { draft, published, canUndo: !!previous });
  }
  const { data, rev } = await readJSON(req);
  const cur = await store.getJSON('content/draft.json'), curRev = cur ? cur.rev || 0 : 0;
  if (Number(rev || 0) !== curRev) return send(res, 409, { error: 'This was changed on another device or tab.', rev: curRev });
  const next = { ...clean(data), rev: curRev + 1, savedAt: new Date().toISOString() };
  await store.putJSON('content/draft.json', next);
  send(res, 200, { rev: next.rev });
});
