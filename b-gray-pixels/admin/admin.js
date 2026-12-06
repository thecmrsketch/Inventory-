// Portfolio admin: upload, arrange, hide and delete the photos and reels on the site. Changes save as a
// draft automatically and go live when the owner presses Publish. Site-specific words live in config.json.
import { upload as blobUpload } from './blob-client.js';

const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\.[a-z0-9]{2,5}$/, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'photo';
const thumb = x => x.src + '-720.jpg';
const TABS = ['photos', 'reels'];

let CFG = { categories: [], homeSkip: [], homeCount: 4, altDefault: {}, reelKinds: [], wallSkip: [] };
let CATS = [];
let mode = 'none', data = null, published = null, seed = null, rev = 0, tab = 'photos', filter = 'All', canUndo = false;
const fresh = new Set(); // uploaded in this visit, tagged "New"
let selecting = null; const selected = new Set();

// ---------------- server ----------------
async function api(path, opts = {}) {
  const r = await fetch(path, { credentials: 'same-origin', headers: opts.body ? { 'Content-Type': 'application/json' } : {}, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
  let j = {}; try { j = await r.json(); } catch { }
  if (r.status === 401 && path !== '/api/login') { showLogin(); throw new Error(j.error || 'Please log in again.'); }
  if (!r.ok) { const e = new Error(j.error || `Something went wrong (${r.status}).`); e.status = r.status; throw e; }
  return j;
}

// ---------------- login ----------------
function showLogin(msg) { $('#app').hidden = true; $('#login').hidden = false; const e = $('#loginerr'); e.hidden = !msg; e.textContent = msg || ''; setTimeout(() => $('#pw').focus(), 50); }
$('#loginform').addEventListener('submit', async e => {
  e.preventDefault(); const b = $('#loginbtn'); b.disabled = true; b.textContent = 'Checking…'; $('#loginerr').hidden = true;
  try { await api('/api/login', { method: 'POST', body: { password: $('#pw').value } }); $('#pw').value = ''; await load(); }
  catch (err) { showLogin(err.message); }
  finally { b.disabled = false; b.textContent = 'Log in'; }
});

async function boot() {
  CFG = await fetch('/admin/config.json', { cache: 'no-store' }).then(r => r.json()).catch(() => CFG);
  CATS = CFG.categories;
  $('#ph-cat').innerHTML = CATS.map(c => `<option>${esc(c)}</option>`).join('');
  $('#ap-cat').innerHTML = CATS.map(c => `<option>${esc(c)}</option>`).join('');
  $('#sel-move').insertAdjacentHTML('beforeend', CATS.map(c => `<option>${esc(c)}</option>`).join(''));
  $('#rl-kinds').innerHTML = (CFG.reelKinds || []).map(k => `<option value="${esc(k)}">`).join('');
  let s; try { s = await api('/api/login'); } catch { s = { ready: false }; }
  mode = s.mode;
  if (!s.ready) { showLogin(); $('#loginform').hidden = true; $('#notready').hidden = false; return; }
  if (!s.authed) return showLogin();
  await load();
}

async function load() {
  const r = await api('/api/draft');
  published = r.published || null; canUndo = !!r.canUndo;
  seed = pick(await fetch('/seed.json', { cache: 'no-store' }).then(x => x.json()));
  if (r.draft) { data = pick(r.draft); rev = r.draft.rev || 0; }
  else if (published) { data = pick(clone(published)); rev = 0; }
  else { data = clone(seed); rev = 0; }
  $('#login').hidden = true; $('#app').hidden = false;
  const h = location.hash.slice(1); if (TABS.includes(h)) tab = h;
  render(); status();
}
const pick = d => ({ photos: d.photos || [], reels: d.reels || [] });
const clone = d => JSON.parse(JSON.stringify(d));

// ---------------- saving ----------------
let saveTimer = 0, saving = false, again = false, saveErr = '', dirty = false;
function changed() { dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(save, 1200); render(); }
async function save() {
  if (saving) { again = true; return; }
  clearTimeout(saveTimer); saveTimer = 0; saving = true; dirty = false; status();
  try { const r = await api('/api/draft', { method: 'PUT', body: { data, rev } }); rev = r.rev; saveErr = ''; }
  catch (e) {
    saveErr = e.message; dirty = true;
    if (e.status === 409) banner('These photos were also changed on another device or tab. <button class="btn line sm" id="reloadbtn">Load the latest</button>');
    else if (!e.status || e.status >= 500) { clearTimeout(saveTimer); saveTimer = setTimeout(save, 3000); } // a dropped connection: try again
  }
  saving = false;
  if (again) { again = false; return save(); }
  status();
}
addEventListener('beforeunload', e => { if (saving || dirty || pendingUploads) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('click', e => { if (e.target.id === 'reloadbtn') { dirty = false; location.reload(); } });

// What the site would show now, compared with what is live (or the built site, before the first publish).
const canon = d => JSON.stringify(TABS.map(k => (d?.[k] || []).filter(x => !x.hidden).map(x => {
  const o = {}; Object.keys(x).filter(k => x[k] !== undefined && x[k] !== '' && x[k] !== false && k !== 'hidden').sort().forEach(k => o[k] = x[k]); return o;
})));
const base = () => published || seed;
const unpublished = () => canon(data) !== canon(base());

function status() {
  const el = $('#status');
  let dot = 'live', txt = 'Everything is live';
  if (saveErr) { dot = 'bad'; txt = 'Not saved: ' + saveErr; }
  else if (saving || dirty) { dot = 'draft'; txt = 'Saving…'; }
  else if (unpublished()) { dot = 'draft'; txt = 'Saved · not published yet'; }
  el.innerHTML = `<span class="dot ${dot}"></span>${esc(txt)}`;
  $('#publishbtn').disabled = saving || dirty || !!saveErr || pendingUploads > 0 || !unpublished();
  $('#n-photos').textContent = data.photos.length; $('#n-reels').textContent = data.reels.length;
}
function banner(html) { const b = $('#banner'); b.innerHTML = html; b.hidden = !html; }

// ---------------- tabs ----------------
document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; history.replaceState(null, '', '#' + tab); render(); }));
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (data && TABS.includes(h)) { tab = h; render(); } });

function render() {
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  TABS.forEach(t => $('#tab-' + t).hidden = t !== tab);
  if (selecting && selecting !== tab) endSelect();
  if (tab === 'photos') renderPhotos(); else renderReels();
  markSelection();
  status();
}

// ---------------- photos ----------------
const visiblePhotos = () => filter === 'All' ? data.photos : data.photos.filter(p => p.cat === filter);
// The home page spread takes the first few shown photos outside homeSkip (weddings have their own section).
const homeIds = () => new Set(data.photos.filter(p => !p.hidden && !CFG.homeSkip.includes(p.cat)).slice(0, CFG.homeCount).map(p => p.id));
function renderPhotos() {
  const n = c => c === 'All' ? data.photos.length : data.photos.filter(p => p.cat === c).length;
  $('#cats').innerHTML = ['All', ...CATS].map(c => `<button type="button" data-f="${esc(c)}" aria-pressed="${c === filter}">${esc(c)} <b>${n(c)}</b></button>`).join('');
  const list = visiblePhotos(), home = homeIds();
  const skip = CFG.homeSkip.length ? ` (${CFG.homeSkip.join(' and ').toLowerCase()} don’t count: they have their own section)` : '';
  $('#photohint').innerHTML = filter === 'All'
    ? `<b>${list.length} photos.</b> Drag to change the order (on a phone or iPad, press and hold, then drag). The first ${CFG.homeCount} marked <b>Home</b> fill the big spread on the home page${esc(skip)}; the gallery page shows every photo in this order. Tap a photo to edit it.`
    : `<b>${list.length} ${esc(filter)}.</b> Dragging here only swaps their places among themselves.` +
      (filter === 'Weddings' ? ' Wedding photos also fill “More from Making Memories” on the weddings page, in this order (except the ones already used higher up that page).' : '');
  $('#photogrid').innerHTML = list.length ? list.map((p, i) => `<div class="tile${home.has(p.id) ? ' lead' : ''}${p.hidden ? ' is-hidden' : ''}" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="Edit photo ${i + 1}: ${esc(p.alt)}">
    <img src="${esc(thumb(p))}" alt="" loading="lazy" decoding="async">
    <span class="n">${i + 1}</span>${p.hidden ? '<span class="tag off">Hidden</span>' : fresh.has(p.id) ? '<span class="tag new">New</span>' : home.has(p.id) ? '<span class="tag home">Home</span>' : ''}
    <span class="c">${filter === 'All' ? `<small>${esc(p.cat)}</small>` : ''}${esc(p.alt)}</span></div>`).join('')
    : '<div class="empty">No photos here yet. Use “Add photos”, or drop them onto this page.</div>';
}
$('#cats').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { filter = b.dataset.f; renderPhotos(); } });

function commitPhotos(ids) {
  const byId = new Map(data.photos.map(p => [p.id, p]));
  if (filter === 'All') { data.photos = ids.map(id => byId.get(id)); return; }
  const inCat = ids.map(id => byId.get(id)); let k = 0;
  data.photos = data.photos.map(p => p.cat === filter ? inCat[k++] : p);
}

// photo editor
let editing = null;
const dp = $('#dlg-photo');
function openPhoto(id) {
  editing = data.photos.find(p => p.id === id); if (!editing) return;
  $('#ph-img').src = editing.src + '-1440.jpg'; $('#ph-img').alt = editing.alt;
  $('#ph-cat').value = editing.cat; $('#ph-alt').value = editing.alt; $('#ph-hidden').checked = !!editing.hidden;
  dp.showModal();
}
function applyPhoto() {
  if (!editing) return;
  editing.cat = $('#ph-cat').value; editing.alt = $('#ph-alt').value.trim() || editing.alt; editing.hidden = $('#ph-hidden').checked || undefined;
}
$('#ph-save').addEventListener('click', () => { applyPhoto(); dp.close(); changed(); });
dp.addEventListener('close', () => { if (dp.returnValue === 'cancel') editing = null; });
$('#ph-top').addEventListener('click', () => { applyPhoto(); data.photos = [editing, ...data.photos.filter(p => p !== editing)]; dp.close(); changed(); });
$('#ph-end').addEventListener('click', () => { applyPhoto(); data.photos = [...data.photos.filter(p => p !== editing), editing]; dp.close(); changed(); });
$('#ph-del').addEventListener('click', async () => {
  const p = editing; dp.close();
  if (await confirmBox('Delete this photo?', deleteNote('It'), 'Delete')) { data.photos = data.photos.filter(x => x !== p); changed(); }
});

// adding photos
let pickedFiles = [];
$('#photofiles').addEventListener('change', e => { askAddPhotos([...e.target.files]); e.target.value = ''; });
function askAddPhotos(files) {
  files = files.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif|avif|tiff?)$/i.test(f.name));
  if (!files.length) return;
  pickedFiles = files;
  $('#ap-title').textContent = `Add ${files.length} photo${files.length > 1 ? 's' : ''}`;
  $('#ap-cat').value = filter !== 'All' ? filter : CATS[0];
  $('#dlg-addphotos').showModal();
}
$('#dlg-addphotos').addEventListener('close', () => {
  if ($('#dlg-addphotos').returnValue !== 'ok') return;
  const cat = $('#ap-cat').value, atStart = document.querySelector('[name=ap-where]:checked').value === 'start';
  tab = 'photos'; if (filter !== 'All' && filter !== cat) filter = cat;
  let at = 0;
  pickedFiles.forEach(file => queueJob(file.name, async prog => {
    const r = await sendPhoto(file, prog);
    const p = { id: 'p-' + rid(), src: r.src, w: r.w, h: r.h, cat, alt: CFG.altDefault[cat] || CFG.site };
    fresh.add(p.id);
    if (atStart) data.photos.splice(at++, 0, p); else data.photos.push(p);
    changed();
  }));
  render();
});

// drag & drop files onto the page
let dragDepth = 0;
addEventListener('dragenter', e => { if (![...e.dataTransfer.types].includes('Files') || $('#app').hidden) return; dragDepth++; $('#drop').hidden = false; });
addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#drop').hidden = true; } });
addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
addEventListener('drop', e => { e.preventDefault(); dragDepth = 0; $('#drop').hidden = true; if (!$('#app').hidden) { tab = 'photos'; render(); askAddPhotos([...e.dataTransfer.files]); } });

// ---------------- uploads ----------------
let pendingUploads = 0, running = 0; const waiting = [];
function queueJob(name, fn) {
  const li = document.createElement('li');
  li.innerHTML = `<div class="nm"><span>${esc(name)}</span><span class="st">Waiting</span></div><div class="pb"><i></i></div>`;
  $('#q-list').prepend(li); $('#queue').hidden = false; pendingUploads++; qTitle();
  const prog = (pct, label) => { li.querySelector('.pb i').style.width = Math.round(pct) + '%'; li.querySelector('.st').textContent = label || Math.round(pct) + '%'; };
  waiting.push(async () => {
    try { prog(0, 'Preparing…'); await fn(prog); li.classList.add('ok'); prog(100, 'Done'); }
    catch (e) { li.classList.add('bad'); prog(100, e.message.length > 60 ? 'Failed' : e.message); li.title = e.message; }
    finally { pendingUploads--; qTitle(); status(); }
  });
  pump();
}
function pump() { while (running < 3 && waiting.length) { running++; waiting.shift()().finally(() => { running--; pump(); }); } }
function qTitle() { $('#q-title').textContent = pendingUploads ? `Uploading ${pendingUploads}…` : 'Uploads finished'; status(); }
$('#q-close').addEventListener('click', () => { $('#queue').hidden = true; if (!pendingUploads) $('#q-list').innerHTML = ''; });

// Big camera files are shrunk in the browser first (the site never shows more than 1440 px wide), so uploads
// are quick on mobile data. Files the browser can't open (some HEIC) go up as they are.
async function shrink(file) {
  if (file.size < 1.5e6) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 2560 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.type === 'image/jpeg') { bmp.close(); return file; }
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92));
    return b && b.size < file.size ? new File([b], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}
async function sendPhoto(file, prog) {
  const f = await shrink(file);
  const ext = (f.name.match(/\.([a-z0-9]{2,5})$/i)?.[1] || 'jpg').toLowerCase().replace('jpeg', 'jpg');
  const up = await putFile(f, `uploads/${rid()}/${slugify(f.name)}.${ext}`, prog);
  prog(100, 'Making web sizes…');
  return api('/api/process', { method: 'POST', body: { url: up.url } });
}
async function putFile(file, pathname, prog) {
  if (mode === 'local') {
    return new Promise((ok, no) => {
      const x = new XMLHttpRequest(); x.open('PUT', '/api/upload?path=' + encodeURIComponent(pathname));
      x.upload.onprogress = e => e.lengthComputable && prog(e.loaded / e.total * 100, 'Uploading ' + Math.round(e.loaded / e.total * 100) + '%');
      x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch { } x.status < 300 ? ok(j) : no(new Error(j.error || 'Upload failed')); };
      x.onerror = () => no(new Error('Upload failed. Check the connection.')); x.send(file);
    });
  }
  const r = await blobUpload(pathname, file, {
    access: 'public', handleUploadUrl: '/api/upload', multipart: file.size > 25e6, contentType: file.type || undefined,
    onUploadProgress: e => prog(e.percentage, 'Uploading ' + Math.round(e.percentage) + '%'),
  });
  return { url: r.url };
}

// ---------------- reels ----------------
function renderReels() {
  $('#reelgrid').innerHTML = data.reels.length ? data.reels.map((r, i) => `<div class="tile${r.hidden ? ' is-hidden' : ''}" data-id="${esc(r.id)}" tabindex="0" role="button" aria-label="Edit reel: ${esc(r.title)}">
    <img src="${esc(thumb(r))}" alt="" loading="lazy">
    <span class="n">${i + 1}</span>${r.hidden ? '<span class="tag off">Hidden</span>' : fresh.has(r.id) ? '<span class="tag new">New</span>' : ''}
    <span class="c"><small>${esc(r.kind)}</small>${esc(r.title)}</span></div>`).join('')
    : '<div class="empty">No reels yet.</div>';
}
let reelEdit = null, coverURL = '';
function openReel(id) {
  reelEdit = id ? data.reels.find(r => r.id === id) : null; const r = reelEdit || {};
  $('#rl-title').textContent = reelEdit ? 'Edit reel' : 'Add a reel';
  $('#rl-cover').value = ''; $('#rl-name').value = r.title || ''; $('#rl-kind').value = r.kind || ''; $('#rl-ig').value = r.link || '';
  $('#rl-hidden').checked = !!r.hidden; $('#rl-del').hidden = !reelEdit; $('#rl-err').hidden = true;
  if (coverURL) { URL.revokeObjectURL(coverURL); coverURL = ''; }
  const img = $('#rl-coverimg');
  if (reelEdit) { img.src = thumb(r); img.hidden = false; $('#rl-empty').hidden = true; } else { img.hidden = true; img.removeAttribute('src'); $('#rl-empty').hidden = false; }
  $('#dlg-reel').showModal();
}
$('#addreel').addEventListener('click', () => openReel(null));
$('#rl-cover').addEventListener('change', () => {
  const f = $('#rl-cover').files[0]; if (!f) return;
  if (coverURL) URL.revokeObjectURL(coverURL);
  coverURL = URL.createObjectURL(f); $('#rl-coverimg').src = coverURL; $('#rl-coverimg').hidden = false; $('#rl-empty').hidden = true;
});
$('#rl-ok').addEventListener('click', () => {
  const err = m => { $('#rl-err').textContent = m; $('#rl-err').hidden = false; };
  const cover = $('#rl-cover').files[0], title = $('#rl-name').value.trim(), link = $('#rl-ig').value.trim();
  if (!reelEdit && !cover) return err('Choose a cover picture.');
  if (!title) return err('Give the reel a title.');
  if (link && !/^https:\/\/(www\.)?(instagram\.com|tiktok\.com|youtube\.com|youtu\.be)\//.test(link)) return err('Paste the full Instagram, TikTok or YouTube link, starting with https://');
  const r = reelEdit || { id: 'r-' + rid() };
  Object.assign(r, { title, kind: $('#rl-kind').value.trim(), link: link || undefined, alt: 'Reel cover: ' + title, hidden: $('#rl-hidden').checked || undefined });
  $('#dlg-reel').close();
  if (!cover) return changed();
  queueJob((reelEdit ? 'New cover · ' : 'Reel · ') + title, async prog => {
    const c = await sendPhoto(cover, prog);
    Object.assign(r, { src: c.src, w: c.w, h: c.h });
    if (!reelEdit) { data.reels.unshift(r); fresh.add(r.id); }
    changed();
  });
});
$('#rl-del').addEventListener('click', async () => {
  const r = reelEdit; $('#dlg-reel').close();
  if (await confirmBox('Delete this reel?', deleteNote('It'), 'Delete')) { data.reels = data.reels.filter(x => x !== r); changed(); }
});

// ---------------- drag to reorder (mouse, pen and touch) ----------------
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Neighbours glide to their new places instead of jumping.
function flip(grid, change) {
  if (calm()) return change();
  const kids = [...grid.children].filter(k => !k.classList.contains('dragging')), before = new Map(kids.map(k => [k, k.getBoundingClientRect()]));
  change();
  for (const k of kids) {
    const a = before.get(k), b = k.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (dx || dy) { k.getAnimations().forEach(x => x.cancel()); k.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 220, easing: EASE }); }
  }
}
// On release the picture flies into its slot.
function settle(g, t) {
  const done = () => { g.remove(); t.classList.remove('dragging'); };
  if (calm()) return done();
  const b = t.getBoundingClientRect(), from = getComputedStyle(g).transform;
  g.animate([{ transform: from }, { transform: `translate3d(${b.left}px,${b.top}px,0) scale(1)`, boxShadow: '0 0 0 rgba(0,0,0,0)' }], { duration: 220, easing: EASE, fill: 'forwards' }).finished.then(done, done);
}
function sortable(grid, commit) {
  let drag = null, justDragged = false;
  const tiles = () => [...grid.children].filter(k => k.classList.contains('tile'));
  grid.addEventListener('pointerdown', e => {
    const t = e.target.closest('.tile'); if (!t || e.button > 0 || selecting) return;
    if (e.pointerType === 'mouse') e.preventDefault();
    const r = t.getBoundingClientRect();
    drag = { t, id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, w: r.width, h: r.height, started: false, touch: e.pointerType !== 'mouse', timer: 0 };
    if (drag.touch) drag.timer = setTimeout(() => start(), 220); // press and hold, so normal scrolling still works
  });
  function start() {
    if (!drag || drag.started) return; drag.started = true;
    getSelection().removeAllRanges(); document.documentElement.classList.add('is-dragging');
    // Slots are measured once, in page coordinates, so the order can't flip back and forth under the pointer.
    drag.slots = tiles().map(k => { const r = k.getBoundingClientRect(); return { l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY }; });
    const g = document.createElement('div'); g.className = 'ghost'; g.style.width = drag.w + 'px'; g.style.height = drag.h + 'px';
    g.innerHTML = `<img src="${esc(drag.t.querySelector('img').src)}" alt="">`; document.body.appendChild(g); drag.g = g;
    drag.t.classList.add('dragging'); if (navigator.vibrate) navigator.vibrate(8);
    drag.t0 = performance.now(); frame();
  }
  function frame() {
    if (!drag || !drag.started) return;
    const k = calm() ? 1 : Math.min(1, (performance.now() - drag.t0) / 160), ease = 1 - Math.pow(1 - k, 3);
    drag.g.style.transform = `translate3d(${drag.x - drag.dx}px,${drag.y - drag.dy}px,0) scale(${1 + .04 * ease})`;
    const edge = 90, top = 120;
    let v = 0; if (drag.y < top) v = -Math.min(1, (top - drag.y) / edge); else if (drag.y > innerHeight - edge) v = Math.min(1, (drag.y - innerHeight + edge) / edge);
    if (v) scrollBy(0, Math.round(v * v * Math.sign(v) * 22));
    place(); drag.raf = requestAnimationFrame(frame);
  }
  function place() {
    const px = drag.x + scrollX, py = drag.y + scrollY, i = drag.slots.findIndex(s => px >= s.l && px <= s.r && py >= s.t && py <= s.b);
    if (i < 0) return;
    const list = tiles(), from = list.indexOf(drag.t); if (i === from) return;
    flip(grid, () => { const ref = list[i]; grid.insertBefore(drag.t, i > from ? ref.nextSibling : ref); });
  }
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.x = e.clientX; drag.y = e.clientY;
    const far = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0);
    if (!drag.started) { if (drag.touch) { if (far > 10) { clearTimeout(drag.timer); drag = null; } return; } if (far > 6) start(); else return; }
    e.preventDefault();
  }, { passive: false });
  addEventListener('touchmove', e => { if (drag && drag.started) e.preventDefault(); }, { passive: false });
  const end = e => {
    if (!drag || (e && e.pointerId !== drag.id)) return; clearTimeout(drag.timer); cancelAnimationFrame(drag.raf);
    document.documentElement.classList.remove('is-dragging');
    if (drag.started) { settle(drag.g, drag.t); justDragged = true; setTimeout(() => justDragged = false, 50); commit(tiles().map(t => t.dataset.id)); changed(); }
    drag = null;
  };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  grid.addEventListener('contextmenu', e => { if (e.target.closest('.tile')) e.preventDefault(); });
  grid.addEventListener('dragstart', e => e.preventDefault());
  return () => justDragged;
}
const reorder = key => ids => { const m = new Map(data[key].map(x => [x.id, x])); data[key] = ids.map(id => m.get(id)); };
const dragged = { photos: sortable($('#photogrid'), commitPhotos), reels: sortable($('#reelgrid'), reorder('reels')) };
const opener = { photos: openPhoto, reels: openReel };
for (const k of TABS) {
  const g = $(`#${k.slice(0, -1)}grid`);
  g.addEventListener('click', e => { const t = e.target.closest('.tile'); if (!t || dragged[k]()) return; if (selecting) toggleSel(t.dataset.id); else opener[k](t.dataset.id); });
  g.addEventListener('keydown', e => { const t = e.target.closest('.tile'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selecting ? toggleSel(t.dataset.id) : opener[k](t.dataset.id); } });
}

// ---------------- select several: hide, show, move, delete ----------------
const NAMES = { photos: ['photo', 'photos'], reels: ['reel', 'reels'] };
function startSelect(k) { selecting = k; selected.clear(); $('#selbar').hidden = false; $('#sel-movewrap').hidden = k !== 'photos'; document.body.classList.add('selecting'); render(); }
function endSelect() { selecting = null; selected.clear(); $('#selbar').hidden = true; document.body.classList.remove('selecting'); document.querySelectorAll('.tile.sel').forEach(t => t.classList.remove('sel')); }
function toggleSel(id) { selected.has(id) ? selected.delete(id) : selected.add(id); markSelection(); }
function markSelection() {
  document.querySelectorAll('.selbtn').forEach(b => { b.textContent = selecting === b.dataset.sel ? 'Cancel' : 'Select'; });
  if (!selecting) return;
  document.querySelectorAll(`#tab-${selecting} .tile`).forEach(t => { const on = selected.has(t.dataset.id); t.classList.toggle('sel', on); t.setAttribute('aria-pressed', String(on)); });
  const n = selected.size, [one, many] = NAMES[selecting];
  $('#selcount').textContent = n ? `${n} ${n === 1 ? one : many} selected` : `Tap ${many} to select them`;
  ['#sel-hide', '#sel-show', '#sel-del', '#sel-move'].forEach(s => $(s).disabled = !n);
}
const selItems = () => data[selecting].filter(x => selected.has(x.id));
document.querySelectorAll('.selbtn').forEach(b => b.addEventListener('click', () => selecting === b.dataset.sel ? (endSelect(), render()) : startSelect(b.dataset.sel)));
$('#sel-done').addEventListener('click', () => { endSelect(); render(); });
$('#sel-all').addEventListener('click', () => { const vis = selecting === 'photos' ? visiblePhotos() : data[selecting]; const all = vis.every(x => selected.has(x.id)); vis.forEach(x => all ? selected.delete(x.id) : selected.add(x.id)); markSelection(); });
$('#sel-hide').addEventListener('click', () => { selItems().forEach(x => x.hidden = true); changed(); });
$('#sel-show').addEventListener('click', () => { selItems().forEach(x => x.hidden = undefined); changed(); });
$('#sel-move').addEventListener('change', e => { const c = e.target.value; if (!c) return; selItems().forEach(x => x.cat = c); e.target.value = ''; changed(); toast(`Moved to ${c}.`); });
$('#sel-del').addEventListener('click', async () => {
  const k = selecting, items = selItems(), n = items.length, [one, many] = NAMES[k];
  if (!(await confirmBox(`Delete ${n} ${n === 1 ? one : many}?`, deleteNote(n === 1 ? 'It' : 'They'), `Delete ${n}`))) return;
  data[k] = data[k].filter(x => !selected.has(x.id)); selected.clear(); changed(); toast(`${n} deleted. Publish to take ${n === 1 ? 'it' : 'them'} off the website.`);
});
function deleteNote(it) {
  return `<p>${it} come${it === 'It' ? 's' : ''} off the website when you next publish, and uploaded files are then removed from storage for good.</p><p>Until you publish, “Discard unpublished changes” in the ⋯ menu brings ${it === 'It' ? 'it' : 'them'} back. To keep something but take it off the site, use Hide instead.</p>`;
}

// ---------------- publish, undo, discard ----------------
function confirmBox(title, html, ok = 'OK') {
  return new Promise(res => {
    const d = $('#dlg-confirm'); $('#cf-title').textContent = title; $('#cf-body').innerHTML = html; $('#cf-ok').textContent = ok;
    d.returnValue = ''; d.showModal(); d.addEventListener('close', () => res(d.returnValue === 'ok'), { once: true });
  });
}
function summary() {
  const was = base(), line = [];
  for (const k of TABS) {
    const now = data[k].filter(x => !x.hidden), before = (was[k] || []).filter(x => !x.hidden);
    const ids0 = new Set(before.map(x => x.id)), ids1 = new Set(now.map(x => x.id));
    const add = now.filter(x => !ids0.has(x.id)).length, rem = before.filter(x => !ids1.has(x.id)).length;
    const bits = []; if (add) bits.push(`${add} added`); if (rem) bits.push(`${rem} taken off`);
    if (canon({ [k]: now }) !== canon({ [k]: before }) && !bits.length) bits.push('order or details changed');
    line.push(`<li><b>${now.length} ${k}</b>${bits.length ? ' · ' + bits.join(', ') : ' · no change'}</li>`);
  }
  return `<ul>${line.join('')}</ul><p class="gap">The website shows the changes within about a minute.</p>`;
}
$('#publishbtn').addEventListener('click', async () => {
  if (dirty && !saving) await save();
  if (!(await confirmBox('Publish to the website?', summary(), 'Publish'))) return;
  const b = $('#publishbtn'); b.disabled = true; b.textContent = 'Publishing…';
  try {
    const pr = await api('/api/publish', { method: 'POST', body: { rev } });
    published = clone({ photos: data.photos.filter(x => !x.hidden), reels: data.reels.filter(x => !x.hidden) }); canUndo = true;
    fresh.clear(); banner(''); render();
    toast('Published. The site updates within a minute.' + (pr.removed ? ` ${pr.removed} unused photo${pr.removed === 1 ? '' : 's'} removed from storage.` : ''));
  } catch (e) { toast(e.message, true); }
  finally { b.textContent = 'Publish'; status(); }
});
const menu = $('#moremenu');
$('#morebtn').addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; $('#morebtn').setAttribute('aria-expanded', String(!menu.hidden)); $('#undobtn').disabled = !canUndo; });
document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) { menu.hidden = true; $('#morebtn').setAttribute('aria-expanded', 'false'); } });
$('#undobtn').addEventListener('click', async () => {
  menu.hidden = true;
  if (!canUndo) return toast('There is no earlier version to go back to.');
  if (!(await confirmBox('Go back to the previous live version?', '<p>The website returns to how it was before your last Publish. Your changes here stay as they are.</p>', 'Go back'))) return;
  try { await api('/api/publish', { method: 'POST', body: { undo: true } }); const r = await api('/api/draft'); published = r.published; canUndo = !!r.canUndo; render(); toast('The previous version is live again.'); }
  catch (e) { toast(e.message, true); }
});
$('#discardbtn').addEventListener('click', async () => {
  menu.hidden = true;
  if (!unpublished()) return toast('There are no unpublished changes.');
  if (!(await confirmBox('Discard unpublished changes?', '<p>Everything here goes back to what is live on the website now. Photos uploaded since then are let go.</p>', 'Discard'))) return;
  data = pick(clone(base())); fresh.clear(); changed();
});
$('#logoutbtn').addEventListener('click', async () => { menu.hidden = true; await api('/api/login', { method: 'DELETE' }).catch(() => { }); showLogin(); });

let toastT = 0;
function toast(msg, bad) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.className = bad ? 'bad' : ''; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.classList.add('out'); setTimeout(() => { if (t.classList.contains('out')) t.hidden = true; }, 200); }, 4200);
}

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (!menu.hidden) { menu.hidden = true; $('#morebtn').setAttribute('aria-expanded', 'false'); $('#morebtn').focus(); return; }
  if (selecting) { endSelect(); render(); }
});

boot();
