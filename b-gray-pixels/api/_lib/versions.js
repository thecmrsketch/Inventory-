// Numbered drafts and timestamped publishes, never overwritten, found by listing the folder
// (listing is always current, unlike reading an overwritten public file through the CDN).
const store = require('./store');
const num = b => Number(b.pathname.split('/').pop().replace('.json', ''));
async function versions() {
  const all = await store.list('content/');
  const drafts = all.filter(b => b.pathname.startsWith('content/drafts/')).sort((a, b) => num(b) - num(a));
  const pubs = all.filter(b => b.pathname.startsWith('content/published/')).sort((a, b) => num(b) - num(a));
  return { drafts, pubs };
}
const draftPath = n => `content/drafts/${String(n).padStart(8, '0')}.json`;
module.exports = { versions, num, draftPath };
