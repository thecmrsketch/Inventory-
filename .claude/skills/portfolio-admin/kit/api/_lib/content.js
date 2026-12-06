// Checks and cleans the content the admin sends, so only known fields and our own image files get stored.
const { CFG } = require('./render');
const store = require('./store');
const bad = m => Object.assign(new Error(m), { status: 400 });
const str = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const int = v => { const n = Math.round(Number(v)); if (!(n > 0 && n < 20000)) throw bad('A photo is missing its size.'); return n; };
const src = v => { v = String(v || ''); if (/^\/img\/[a-z0-9._-]+$/i.test(v) || store.isOurs(v, 'media/')) return v; throw bad('A photo points at a file that is not in this site’s storage.'); };
const id = v => { v = String(v || ''); if (!/^[A-Za-z0-9._-]{1,60}$/.test(v)) throw bad('A photo has a bad id.'); return v; };
const link = v => { v = str(v, 300); return /^https:\/\/(www\.)?(instagram\.com|tiktok\.com|youtube\.com|youtu\.be)\//.test(v) ? v : ''; };

function clean(d) {
  if (!d || !Array.isArray(d.photos) || !Array.isArray(d.reels)) throw bad('Bad data.');
  if (d.photos.length > 3000 || d.reels.length > 300) throw bad('That is more than this site can hold.');
  const seen = new Set(); const once = x => { if (seen.has(x)) throw bad('The same item appears twice.'); seen.add(x); return x; };
  const photos = d.photos.map(p => {
    const cat = CFG.categories.includes(p.cat) ? p.cat : CFG.categories[0];
    const o = { id: once(id(p.id)), src: src(p.src), w: int(p.w), h: int(p.h), cat, alt: str(p.alt, 300) || CFG.altDefault[cat] || CFG.site };
    if (p.hidden) o.hidden = true; return o;
  });
  const reels = d.reels.map(r => {
    const o = { id: once(id(r.id)), src: src(r.src), w: int(r.w), h: int(r.h), title: str(r.title, 140) || 'Reel', kind: str(r.kind, 40), alt: str(r.alt, 300) || str(r.title, 140) || 'Reel cover' };
    const l = link(r.link); if (l) o.link = l; if (r.hidden) o.hidden = true; return o;
  });
  return { photos, reels };
}
const live = d => ({ photos: d.photos.filter(x => !x.hidden), reels: d.reels.filter(x => !x.hidden) });
const files = d => [...(d?.photos || []), ...(d?.reels || [])].map(x => x.src);
module.exports = { clean, live, files };
