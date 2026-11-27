/* TCS Inventory: single-page front end (no build step). */
const $view = document.getElementById('view');
const $modal = document.getElementById('modal');
const $modalForm = document.getElementById('modal-form');
let META = { categories: [], statuses: {} };
let scanner = null;
let scanCart = []; // items collected in batch scan mode
let selectMode = false;

// ---------- helpers ----------
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d = '') { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.signin) { location.href = '/login?next=' + encodeURIComponent('/' + location.hash); }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function toast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.innerHTML = `${icon(isError ? 'warn' : 'check')}<span>${h(msg)}</span>`;
  t.className = 'show' + (isError ? ' error' : '');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.className = ''), 2600);
}

// ---------- icons (SF Symbols-style line icons) ----------
const ICONS = {
  camera: '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.2-1.8a1.5 1.5 0 0 1 1.3-.7h4.4a1.5 1.5 0 0 1 1.3.7L16.7 6h1.8A2.5 2.5 0 0 1 21 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z"/><circle cx="12" cy="12.5" r="3.5"/>',
  lens: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  light: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
  tripod: '<rect x="8" y="3" width="8" height="4" rx="1.5"/><path d="M12 7v4M12 11l-6 10M12 11l6 10M12 11v10"/>',
  sparkles: '<path d="M11 3l1.8 4.7 4.7 1.8-4.7 1.8L11 16l-1.8-4.7L4.5 9.5l4.7-1.8z"/><path d="M18 14l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  video: '<rect x="3" y="5" width="18" height="12" rx="2.5"/><path d="M8 21h8M12 17v4M10.5 8.8v4.4l3.8-2.2z"/>',
  battery: '<rect x="3" y="7" width="16" height="10" rx="2.5"/><path d="M21.5 10.5v3M6.5 10v4M9.5 10v4M12.5 10v4"/>',
  card: '<path d="M7 3h7.5L19 7.5V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M9 3v4M12 3v4M15 4v3"/>',
  cable: '<path d="M9 3v4M15 3v4M7 7h10v3a5 5 0 0 1-10 0zM12 15v6"/>',
  laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>',
  case: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 13h18"/>',
  dots: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3.2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  out: '<path d="M7 17L17 7M9 7h8v8"/>',
  in: '<path d="M17 7L7 17M15 17H7V9"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  warn: '<path d="M10.3 4.2L2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 17h.01"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.4M12 17h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 19h1M19 14h1"/>',
  pencil: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 12h10"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  x: '<path d="M7 7l10 10M17 7L7 17"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 15.5l-5-5-8.5 8.5"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS.dots}</svg>`;
const CAT_LOOK = {
  Cameras: ['camera', 'blue'], Lenses: ['lens', 'indigo'], Audio: ['mic', 'pink'], Lighting: ['light', 'yellow'],
  'Stands, Support & Grip': ['tripod', 'grey'], Accessories: ['sparkles', 'purple'], 'Video & Streaming': ['video', 'teal'],
  'Power & Batteries': ['battery', 'green'], 'Media & Storage': ['card', 'orange'], 'Cables & Adapters': ['cable', 'brown'],
  Computers: ['laptop', 'blue'], 'Cases & Bags': ['case', 'brown'], Other: ['dots', 'grey'],
};
const catLook = (c) => CAT_LOOK[c] || ['dots', 'grey'];
const tileIcon = (name, color, extra = '') => `<span class="tile-ic ${extra}" style="background-color:var(--${color})">${icon(name)}</span>`;
const catTile = (c, extra) => { const [i, col] = catLook(c); return tileIcon(i, col, extra); };
function photoUrl(it) { return `/photos/${it.id}.jpg?v=${encodeURIComponent(it.photo_v)}`; }
const thumb = (it) => (it.photo_v ? `<img class="thumb" src="${photoUrl(it)}" alt="" loading="lazy">` : catTile(it.category, 'thumb'));

const pill = (s) => `<span class="pill s-${h(s)}">${h(META.statuses[s] || s)}</span>`;
const today = () => new Date().toISOString().slice(0, 10);
const isOverdue = (it) => it.status === 'checked_out' && it.due_date && it.due_date < today();
const sqlDate = (sql) => new Date(String(sql).replace(' ', 'T') + 'Z');
function fmtDate(sql) {
  const d = sqlDate(sql);
  return isNaN(d) ? sql : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
function relTime(sql) {
  const d = sqlDate(sql);
  if (isNaN(d)) return '';
  const s = (Date.now() - d) / 1000;
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 6 * 86400) return d.toLocaleDateString(undefined, { weekday: 'short' });
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function fmtDay(day) {
  if (!day) return '';
  const d = new Date(day + 'T12:00:00');
  return isNaN(d) ? day : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
function whereText(it) {
  if (it.status === 'checked_out') return [`With ${h(it.holder)}`, it.project && h(it.project), it.location && h(it.location)].filter(Boolean).join(' · ');
  return h(it.location || it.home_location || 'Location not set');
}
const chev = () => `<svg class="i chev" viewBox="0 0 24 24" aria-hidden="true">${ICONS.chev}</svg>`;

function itemRow(it, { select = false } = {}) {
  const due = it.status === 'checked_out' && it.due_date
    ? ` · <span class="${isOverdue(it) ? 'overdue' : ''}">${isOverdue(it) ? 'overdue since' : 'due'} ${h(fmtDay(it.due_date))}</span>` : '';
  const body = `${thumb(it)}<span class="txt"><span class="title" style="display:block">${h(it.name)}</span>
      <span class="subt" style="display:block">${it.status === 'checked_out'
        ? `<span class="who">With ${h(it.holder)}</span> · <span class="mono">${h(it.tag)}</span>${it.project ? ` · ${h(it.project)}` : ''}`
        : `<span class="mono">${h(it.tag)}</span> · ${whereText(it)}`}${due}</span></span>
      ${it.status !== 'available' ? pill(it.status) : ''}`;
  if (select) {
    return `<li><label class="row item-row sel"><input type="checkbox" class="check" data-id="${it.id}">${body}</label></li>`;
  }
  return `<li><a class="row item-row" href="#/item/${it.id}">${body}${chev()}</a></li>`;
}
const pageHead = (title, sub = '', actions = '') => `<div class="page-head"><div class="t"><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${actions ? `<div class="head-actions">${actions}</div>` : ''}</div>`;
const sectionHead = (title, link = '') => `<div class="section-h"><h2>${title}</h2>${link}</div>`;

// ---------- bottom-sheet forms ----------
function openForm({ title, fields = [], submit = 'Save', danger = false, intro = '' }) {
  return new Promise((resolve) => {
    $modalForm.innerHTML = `<div class="grabber"></div>
      <div class="sheet-head"><button class="textbtn" value="cancel" formnovalidate>Cancel</button>
        <h2>${h(title)}</h2><button class="textbtn ${danger ? 'red' : ''}" value="ok">${h(submit)}</button></div>
      ${intro ? `<div class="sheet-intro">${intro}</div>` : ''}
      ${fields.length ? `<div class="form-group">${fields.map(fieldHtml).join('')}</div>` : ''}`;
    const onClose = () => {
      $modal.removeEventListener('close', onClose);
      if ($modal.returnValue !== 'ok') return resolve(null);
      resolve(Object.fromEntries(new FormData($modalForm)));
    };
    $modal.addEventListener('close', onClose);
    $modal.returnValue = '';
    $modal.showModal();
    const first = $modalForm.querySelector('.form-group input, .form-group select, .form-group textarea');
    if (first && !matchMedia('(pointer: coarse)').matches) first.focus();
    else $modalForm.querySelector('.sheet-head h2').focus?.();
  });
}
function fieldHtml(f) {
  const id = `f_${f.name}`;
  const req = f.required ? 'required' : '';
  let input;
  if (f.type === 'select') {
    input = `<select id="${id}" name="${f.name}" ${req}>${f.options.map((o) => {
      const [v, l] = Array.isArray(o) ? o : [o, o];
      return `<option value="${h(v)}" ${String(f.value ?? '') === String(v) ? 'selected' : ''}>${h(l)}</option>`;
    }).join('')}</select>`;
  } else if (f.type === 'textarea') {
    input = `<textarea id="${id}" name="${f.name}" placeholder="${h(f.placeholder || '')}" ${req}>${h(f.value || '')}</textarea>`;
  } else {
    input = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${h(f.value ?? '')}"
      placeholder="${h(f.placeholder || '')}" ${req} ${f.attrs || ''}>`;
  }
  return `<div class="frow"><label for="${id}">${h(f.label)}${f.hint ? ` <span class="hint">· ${h(f.hint)}</span>` : ''}</label>${input}</div>`;
}
function rememberName(v) { if (v && v.person) store.set('tcs.name', v.person.trim()); }

const checkoutFields = (n = 1) => [
  { name: 'person', label: 'Who’s taking it', required: true, value: store.get('tcs.name'), placeholder: 'Name' },
  { name: 'project', label: 'Shoot or project', placeholder: 'e.g. Brand shoot, Podcast ep 12' },
  { name: 'location', label: 'Where it’s going', placeholder: 'e.g. On location – Lekki, Studio B' },
  { name: 'due_date', label: 'Back by', type: 'date', attrs: `min="${today()}"` },
  { name: 'note', label: 'Note', type: 'textarea', placeholder: n > 1 ? 'Optional, applies to every item' : 'Optional' },
];
const checkinFields = (it) => [
  { name: 'person', label: 'Returned by', value: store.get('tcs.name'), placeholder: 'Name' },
  { name: 'location', label: 'Put back where', value: it?.home_location || '', placeholder: 'Leave blank for each item’s home' },
  { name: 'note', label: 'Condition', type: 'textarea', placeholder: 'Anything damaged or missing?' },
];

async function doCheckout(ids, label) {
  const v = await openForm({ title: `Check Out ${label}`, fields: checkoutFields(ids.length), submit: 'Done' });
  if (!v) return false;
  rememberName(v);
  try {
    await api('/api/batch/checkout', { method: 'POST', body: { ...v, ids } });
    toast(`Checked out to ${v.person}`);
    return true;
  } catch (e) { toast(e.message, true); return false; }
}
async function doCheckin(ids, label, sample) {
  const v = await openForm({ title: `Check In ${label}`, fields: checkinFields(ids.length === 1 ? sample : null), submit: 'Done' });
  if (!v) return false;
  rememberName(v);
  try {
    await api('/api/batch/checkin', { method: 'POST', body: { ...v, ids } });
    toast(`${label} checked in`);
    return true;
  } catch (e) { toast(e.message, true); return false; }
}

// ---------- photos ----------
function pickPhoto() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => resolve(input.files[0] || null);
    input.click();
  });
}
async function shrinkPhoto(file, max = 1200) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82));
  } finally { URL.revokeObjectURL(url); }
}
async function uploadPhoto(id, blob) {
  const res = await fetch(`/api/items/${id}/photo`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.signin) { location.href = '/login?next=' + encodeURIComponent('/' + location.hash); }
  if (!res.ok) throw new Error(data.error || 'Photo upload failed');
  return data;
}

async function askImageLink() {
  const v = await openForm({ title: 'Image From a Link', submit: 'Use Image',
    intro: 'Find the product on B&amp;H or the maker’s website, press and hold (or right-click) the picture, choose <b>Copy Image Address</b>, then paste it here.',
    fields: [{ name: 'url', label: 'Image address', type: 'url', required: true, placeholder: 'https://…' }] });
  return v && v.url.trim();
}
async function photoFromLink(id, url) {
  return api(`/api/items/${id}/photo-url`, { method: 'POST', body: { url } });
}

// ---------- views ----------
const EVENT_LOOK = {
  added: ['Added', 'plus', 'grey'], checked_out: ['Checked out', 'out', 'blue'], checked_in: ['Checked in', 'in', 'green'],
  moved: ['Moved', 'pin', 'teal'], broken: ['Reported broken', 'warn', 'red'], repair: ['Sent to repair', 'wrench', 'orange'],
  missing: ['Marked missing', 'question', 'red'], retired: ['Retired', 'archive', 'grey'], available: ['Marked available', 'check', 'green'],
  edited: ['Edited', 'pencil', 'grey'],
};

async function viewHome() {
  const [s, act] = await Promise.all([api('/api/stats'), api('/api/activity?limit=12')]);
  const total = Object.entries(s.byStatus).filter(([k]) => k !== 'retired').reduce((a, [, n]) => a + n, 0);
  const overdue = s.out.filter(isOverdue).length;
  const catMap = Object.fromEntries(s.byCategory.map((c) => [c.category, c]));
  const hr = new Date().getHours();
  const greet = hr < 5 ? 'Working late' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const first = store.get('tcs.name').split(' ')[0];
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const fixing = s.byStatus.broken + s.byStatus.repair;
  const pct = total ? Math.round((s.byStatus.available / total) * 100) : 0;
  const segs = [['available', s.byStatus.available, 'green', 'Available', '#/items?status=available'],
    ['checked_out', s.byStatus.checked_out, 'blue', overdue ? `Out · <span class="od">${overdue} late</span>` : 'Out', '#/items?status=checked_out'],
    ['fixing', fixing, 'yellow', 'Broken', '#/items?status=broken,repair'],
    ['missing', s.byStatus.missing, 'red', 'Missing', '#/items?status=missing']];
  $view.innerHTML = `
    <div class="page-head greet"><div class="t"><div class="eyebrow">${h(today)}</div>
      <h1>${greet}${first ? `, ${h(first)}` : ''}</h1></div>
      <div class="head-actions"><a class="btn fill sm" href="#/scan">${icon('scan')} Scan</a></div></div>
    <section class="kit">
      <div class="kit-top">
        <div><div class="kit-n">${pct}<span>%</span></div><div class="kit-l">of the kit is in the studio</div></div>
        <a class="kit-total" href="#/items">${plural(total, 'item')} ${chev()}</a>
      </div>
      <div class="meter" role="img" aria-label="${s.byStatus.available} available, ${s.byStatus.checked_out} checked out, ${fixing} broken, ${s.byStatus.missing} missing">
        ${segs.filter(([, n]) => n).map(([k, n, c]) => `<i style="flex-grow:${n};background-color:var(--${c})"></i>`).join('')}
      </div>
      <div class="kstats">${segs.map(([k, n, c, label, href]) => `<a class="kstat" href="${href}"><span class="kn"><i style="background-color:var(--${c})"></i>${n}</span><span class="kl">${label}</span></a>`).join('')}</div>
    </section>
    <div class="cols two">
      <div class="stack">
        <section>${sectionHead('Out right now', s.out.length ? '<a href="#/items?status=checked_out">See all</a>' : '')}
          <div class="group">${s.out.length ? `<ul class="has-thumb">${s.out.map((it) => itemRow(it)).join('')}</ul>`
            : `<div class="empty"><div class="big">${icon('check')}</div><b>Everything’s in the studio</b>Nothing is checked out right now.</div>`}</div>
        </section>
        ${s.attention.length ? `<section>${sectionHead('Needs attention')}
          <div class="group"><ul class="has-thumb">${s.attention.map((it) => itemRow(it)).join('')}</ul></div></section>` : ''}
        <section>${sectionHead('Categories')}
          <div class="group"><ul class="has-icon">${META.categories.map((c) => {
            const x = catMap[c];
            return `<li><a class="row" href="#/items?category=${encodeURIComponent(c)}">${catTile(c)}
              <span class="txt"><span class="title" style="display:block">${h(c)}</span>
              ${x && (x.out || x.total - x.available - x.out) ? `<span class="subt" style="display:block">${[x.out && `${x.out} out`, x.total - x.available - x.out && `${x.total - x.available - x.out} unavailable`].filter(Boolean).join(' · ')}</span>` : ''}</span>
              <span class="val">${x ? x.total : 0}</span>${chev()}</a></li>`;
          }).join('')}</ul></div>
        </section>
      </div>
      <section>${sectionHead('Recent activity')}
        <div class="group act">${act.length ? `<ul class="has-icon">${act.map((e) => activityLine(e)).join('')}</ul>`
          : `<div class="empty"><b>No activity yet</b><a class="btn fill sm" href="#/add" style="margin-top:12px">Add your first item</a></div>`}</div>
      </section>
    </div>
    ${META.signin ? `<div class="signout">${first ? `Signed in as ${h(store.get('tcs.name'))} · ` : ''}<a href="/logout">Sign out</a></div>` : ''}`;
}

function activityLine(e, withItem = true) {
  const [label, ic, color] = EVENT_LOOK[e.type] || [e.type, 'dots', 'grey'];
  const who = e.person ? (e.type === 'checked_out' ? ` to ${h(e.person)}` : ` by ${h(e.person)}`) : '';
  const bits = [withItem && `${h(e.name)} <span class="mono">${h(e.tag)}</span>`, e.project && h(e.project), e.location && h(e.location), e.note && e.note !== 'Added to inventory' && h(e.note)].filter(Boolean);
  const inner = `${tileIcon(ic, color, 'round')}<span class="txt"><span class="title" style="display:block"><b>${h(label)}</b>${who}</span>
      ${bits.length ? `<span class="subt" style="display:block">${bits.join(' · ')}</span>` : ''}</span>
      <span class="when" title="${h(fmtDate(e.created_at))}">${h(withItem ? relTime(e.created_at) : fmtDate(e.created_at))}</span>`;
  return withItem ? `<li><a class="row" href="#/item/${e.item_id}">${inner}</a></li>` : `<li><div class="row">${inner}</div></li>`;
}

async function viewItems(params) {
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const status = params.get('status') || '';
  const items = await api(`/api/items?${new URLSearchParams({ q, category, status })}`);
  const selected = new Set();
  const qs = (patch) => '#/items?' + new URLSearchParams(Object.entries({ q, category, status, ...patch }).filter(([, v]) => v));
  const statusTitle = status && status.split(',').map((x, i) => { const l = META.statuses[x] || x; return i ? l.toLowerCase() : l; }).join(' or ');

  const groups = {};
  for (const it of items) (groups[it.category] ||= []).push(it);

  $view.innerHTML = `
    ${pageHead(h(category || statusTitle || 'All Gear'), plural(items.length, 'item'),
      `${items.length ? `<button class="btn sm grey" id="selecttoggle">${selectMode ? 'Done' : 'Select'}</button>` : ''}
       <a class="btn sm" href="#/add${category ? '?category=' + encodeURIComponent(category) : ''}">${icon('plus')} Add</a>`)}
    <div class="search">${icon('search')}<input id="search" type="search" placeholder="Search name, tag, serial, person…" value="${h(q)}" aria-label="Search gear"></div>
    <div class="chips">
      <a class="chip ${!status ? 'on' : ''}" href="${qs({ status: '' })}">All</a>
      ${Object.entries(META.statuses).map(([k, l]) => `<a class="chip ${k === status ? 'on' : ''}" href="${qs({ status: k })}">${h(l)}</a>`).join('')}
    </div>
    <div class="chips">
      <a class="chip ${!category ? 'on' : ''}" href="${qs({ category: '' })}">All categories</a>
      ${META.categories.map((c) => `<a class="chip ${c === category ? 'on' : ''}" href="${qs({ category: c })}">${h(c)}</a>`).join('')}
    </div>
    ${items.length ? Object.entries(groups).map(([cat, list]) => `
        ${category ? '' : `<div class="group-label">${h(cat)}</div>`}
        <div class="group"><ul class="has-thumb ${selectMode ? 'selecting' : ''}">${list.map((it) => itemRow(it, { select: selectMode })).join('')}</ul></div>`).join('')
      : `<div class="group"><div class="empty"><div class="big">${icon('search')}</div><b>${q || category || status ? 'No matches' : 'No gear yet'}</b>${q ? 'Try a different search.' : ''}</div></div>`}
    <div class="foot"><a href="/api/export.csv">${icon('share')} Export as spreadsheet (CSV)</a></div>
    <div id="selbar"></div>`;

  const search = document.getElementById('search');
  let t;
  search.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => { history.replaceState(null, '', qs({ q: search.value.trim() })); route(); }, 300);
  });
  if (q) { search.focus(); search.setSelectionRange(q.length, q.length); }
  const toggle = document.getElementById('selecttoggle');
  if (toggle) toggle.onclick = () => { selectMode = !selectMode; route(); };

  const renderSel = () => {
    const bar = document.getElementById('selbar');
    if (!selected.size) { bar.innerHTML = ''; return; }
    const ids = [...selected];
    bar.innerHTML = `<div class="selbar"><b>${ids.length} selected</b>
      <button class="btn sm fill" data-act="out">Check Out</button>
      <button class="btn sm" data-act="in">Check In</button>
      <a class="btn sm grey" href="/labels?ids=${ids.join(',')}" target="_blank">Labels</a></div>`;
    bar.querySelector('[data-act=out]').onclick = async () => { if (await doCheckout(ids, plural(ids.length, 'Item'))) { selectMode = false; route(); } };
    bar.querySelector('[data-act=in]').onclick = async () => { if (await doCheckin(ids, plural(ids.length, 'Item'))) { selectMode = false; route(); } };
  };
  $view.querySelectorAll('input.check[data-id]').forEach((cb) => cb.addEventListener('change', () => {
    cb.checked ? selected.add(Number(cb.dataset.id)) : selected.delete(Number(cb.dataset.id));
    renderSel();
  }));
}

async function viewItem(id) {
  const it = await api(`/api/items/${id}`);
  const facts = [['Category', it.category], ['Brand', it.brand], ['Model', it.model], ['Serial number', it.serial],
    ['Home', it.home_location], ['Value', it.value != null ? Number(it.value).toLocaleString() : ''],
    ['Purchased', it.purchase_date && fmtDay(it.purchase_date)], ['Notes', it.notes]].filter(([, v]) => v);
  const out = it.status === 'checked_out';
  const broken = it.status === 'broken' || it.status === 'repair';
  const retired = it.status === 'retired';
  const qa = (act, ic, label, cls = '') => `<button class="qa ${cls}" data-act="${act}">${icon(ic)}${h(label)}</button>`;
  $view.innerHTML = `
    <div class="page-head" style="padding-bottom:0"><a class="textbtn" href="#/items" style="display:inline-flex;align-items:center;gap:2px;margin-left:-6px">${icon('back')} All Gear</a>
      <a class="textbtn" href="#/edit/${it.id}">Edit</a></div>
    <div class="cols two">
      <div class="stack">
        <div>
          <div class="hero">
            ${it.photo_v ? `<img class="hero-photo" src="${photoUrl(it)}" alt="Photo of ${h(it.name)}">` : catTile(it.category)}
            <h1>${h(it.name)}</h1>
            <div class="tag"><span class="mono">${h(it.tag)}</span> · ${h(it.category)}</div>
            <div style="margin-top:6px">${pill(it.status)}</div>
            ${it.photo_v ? '' : `<div style="display:flex;gap:6px;margin-top:4px"><button class="btn sm" data-act="photo">${icon('camera')} Add Photo</button>
              <button class="btn sm grey" data-act="photolink">${icon('share')} Image Link</button></div>`}
          </div>
          <div class="quick">
            ${out ? qa('in', 'in', 'Check In', 'green') : broken ? qa('fixed', 'check', 'Fixed', 'green') : retired ? qa('status', 'archive', 'Status') : qa('out', 'out', 'Check Out')}
            ${broken || retired ? qa('status', 'dots', 'Status') : qa('broken', 'warn', 'Broken', 'red')}
            ${qa('move', 'pin', 'Move')}
            <a class="qa" href="/labels?ids=${it.id}" target="_blank">${icon('qr')}Label</a>
          </div>
          <div class="group where-card">
            <div class="k">${out ? 'Checked out' : broken ? META.statuses[it.status] : 'Location'}</div>
            <div class="v">${out ? `With ${h(it.holder)}` : h(it.location || it.home_location || 'Not set')}</div>
            ${out ? `<div class="m">${[it.project && h(it.project), it.location && h(it.location)].filter(Boolean).join(' · ')}</div>` : ''}
            ${out && it.due_date ? `<div class="m ${isOverdue(it) ? 'overdue' : ''}">${isOverdue(it) ? 'Overdue · was due' : 'Due back'} ${h(fmtDay(it.due_date))}</div>` : ''}
          </div>
        </div>
        ${facts.length ? `<section>${sectionHead('Details')}<div class="group kv"><ul>${facts.map(([k, v]) =>
          `<li><div class="row"><span class="k">${h(k)}</span><span class="v">${h(v)}</span></div></li>`).join('')}</ul></div></section>` : ''}
        <section>${sectionHead('Label')}<div class="group"><a class="row qr-row" href="/labels?ids=${it.id}" target="_blank">
          <img class="qr" src="/qr/${encodeURIComponent(it.tag)}.svg" alt="QR label for ${h(it.tag)}">
          <span class="txt"><span class="title mono" style="display:block">${h(it.tag)}</span><span class="subt" style="display:block">Print label</span></span>${chev()}</a></div></section>
      </div>
      <div class="stack">
        <section>${sectionHead('History')}<div class="group act"><ul class="has-icon">${it.history.map((e) => activityLine(e, false)).join('')}</ul></div></section>
        <section><div class="group"><ul>
          <li><button class="row" data-act="status"><span class="txt"><span class="title" style="display:block;color:var(--accent)">Change status…</span></span></button></li>
          ${it.photo_v ? `<li><button class="row" data-act="photo"><span class="txt"><span class="title" style="display:block;color:var(--accent)">Replace photo</span></span></button></li>
          <li><button class="row" data-act="photolink"><span class="txt"><span class="title" style="display:block;color:var(--accent)">Use image from a link</span></span></button></li>
          <li><button class="row" data-act="photodel"><span class="txt"><span class="title" style="display:block;color:var(--accent)">Remove photo</span></span></button></li>` : ''}
          <li><button class="row" data-act="delete"><span class="txt"><span class="title" style="display:block;color:var(--red)">Delete item</span></span></button></li>
        </ul></div></section>
      </div>
    </div>`;

  const on = (act, fn) => $view.querySelectorAll(`[data-act=${act}]`).forEach((b) => (b.onclick = fn));
  const setStatus = async (body, msg) => {
    try { await api(`/api/items/${it.id}/status`, { method: 'POST', body }); toast(msg); route(); }
    catch (e) { toast(e.message, true); }
  };
  on('out', async () => { if (await doCheckout([it.id], it.tag)) route(); });
  on('in', async () => { if (await doCheckin([it.id], it.tag, it)) route(); });
  on('photo', async () => {
    const file = await pickPhoto();
    if (!file) return;
    try { await uploadPhoto(it.id, await shrinkPhoto(file)); toast('Photo saved'); route(); }
    catch (e) { toast(e.message, true); }
  });
  on('photolink', async () => {
    const url = await askImageLink();
    if (!url) return;
    toast('Downloading image…');
    try { await photoFromLink(it.id, url); toast('Photo saved'); route(); }
    catch (e) { toast(e.message, true); }
  });
  on('photodel', async () => {
    try { await api(`/api/items/${it.id}/photo`, { method: 'DELETE' }); toast('Photo removed'); route(); }
    catch (e) { toast(e.message, true); }
  });
  on('move', async () => {
    const v = await openForm({ title: 'Update Location', submit: 'Done', fields: [
      { name: 'location', label: 'Where is it now', required: true, value: it.location, placeholder: 'e.g. Studio A, Cage shelf 3, Van' },
      { name: 'person', label: 'Your name', value: store.get('tcs.name') },
      { name: 'note', label: 'Note', type: 'textarea' }] });
    if (!v) return;
    rememberName(v);
    try { await api(`/api/items/${it.id}/move`, { method: 'POST', body: v }); toast('Location updated'); route(); }
    catch (e) { toast(e.message, true); }
  });
  on('broken', async () => {
    const v = await openForm({ title: 'Report Broken', submit: 'Report', danger: true,
      intro: `${h(it.name)} can’t be checked out until someone marks it fixed.`, fields: [
      { name: 'note', label: 'What’s wrong', type: 'textarea', required: true, placeholder: 'e.g. No signal, connector loose' },
      { name: 'location', label: 'Where it is now', value: out ? '' : it.location, placeholder: 'e.g. Repair box in the gear room' },
      { name: 'person', label: 'Your name', value: store.get('tcs.name') }] });
    if (!v) return;
    rememberName(v);
    setStatus({ ...v, status: 'broken' }, `${it.tag} marked broken`);
  });
  on('fixed', async () => {
    const v = await openForm({ title: 'Mark as Fixed', submit: 'Done', fields: [
      { name: 'location', label: 'Put back where', value: it.home_location, placeholder: 'Where it lives now' },
      { name: 'note', label: 'What was done', type: 'textarea', placeholder: 'e.g. Replaced cable end' },
      { name: 'person', label: 'Your name', value: store.get('tcs.name') }] });
    if (!v) return;
    rememberName(v);
    setStatus({ ...v, status: 'available', note: v.note || 'Fixed' }, `${it.tag} is available again`);
  });
  on('status', async () => {
    const opts = Object.entries(META.statuses).filter(([k]) => k !== 'checked_out' && k !== it.status);
    const v = await openForm({ title: 'Change Status', submit: 'Done',
      intro: '<b>In repair</b> means it’s with a repair shop. <b>Retired</b> is for sold or written-off gear; it leaves the main list but keeps its history.', fields: [
      { name: 'status', label: 'New status', type: 'select', options: opts },
      { name: 'location', label: 'Where is it', placeholder: 'e.g. Nikon service centre' },
      { name: 'person', label: 'Your name', value: store.get('tcs.name') },
      { name: 'note', label: 'Note', type: 'textarea', placeholder: 'What happened?' }] });
    if (!v) return;
    rememberName(v);
    setStatus(v, 'Status updated');
  });
  on('delete', async () => {
    const v = await openForm({ title: 'Delete Item?', submit: 'Delete', danger: true,
      intro: `This permanently removes <b>${h(it.name)}</b> (${h(it.tag)}) and its history. To keep the history, change its status to Retired instead.` });
    if (!v) return;
    try { await api(`/api/items/${it.id}`, { method: 'DELETE' }); toast(`${it.tag} deleted`); location.hash = '#/items'; }
    catch (e) { toast(e.message, true); }
  });
}

async function viewEdit(id, params) {
  const it = id ? await api(`/api/items/${id}`) : {
    category: params.get('category') || store.get('tcs.lastCategory', META.categories[0]),
    serial: params.get('serial') || '', home_location: store.get('tcs.lastHome'),
  };
  let newPhoto = null;
  let newPhotoUrl = '';
  const row = (fid, label, input, hint = '') => `<div class="frow"><label for="${fid}">${label}${hint ? ` <span class="hint">· ${hint}</span>` : ''}</label>${input}</div>`;
  $view.innerHTML = `
    ${pageHead(id ? 'Edit Item' : 'New Item', id ? `<span class="mono">${h(it.tag)}</span>` : 'It gets a TCS tag when you save.')}
    <form id="itemform" autocomplete="off">
      <div class="form-group"><div class="frow" style="display:flex;align-items:center;gap:14px">
        <span id="photoprev">${it.photo_v ? `<img class="thumb big" src="${photoUrl(it)}" alt="">` : `<span class="thumb big ph">${icon('photo')}</span>`}</span>
        <span style="flex:1;min-width:0"><span class="lab">Photo</span>
          <span style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px"><button type="button" class="btn sm" id="photobtn">${icon('camera')} ${it.photo_v ? 'Change' : 'Photo'}</button>
          <button type="button" class="btn sm grey" id="photolinkbtn">${icon('share')} Image Link</button></span></span>
      </div></div>
      <div class="form-split">
        <div class="form-group">
          ${row('name', 'Name', `<input id="name" name="name" required value="${h(it.name || '')}" placeholder="e.g. Nikon Z6III #4">`)}
          ${row('category', 'Category', `<select id="category" name="category">${META.categories.map((c) => `<option ${c === it.category ? 'selected' : ''}>${h(c)}</option>`).join('')}</select>`)}
          ${row('home_location', 'Home', `<input id="home_location" name="home_location" value="${h(it.home_location || '')}" placeholder="e.g. Gear room – Shelf B">`, 'where it lives')}
        </div>
        <div class="form-group">
          ${row('brand', 'Brand', `<input id="brand" name="brand" value="${h(it.brand || '')}" placeholder="e.g. Nikon">`)}
          ${row('model', 'Model', `<input id="model" name="model" value="${h(it.model || '')}" placeholder="e.g. Z6III">`)}
          ${row('serial', 'Serial number', `<div class="inline"><input id="serial" name="serial" class="mono" value="${h(it.serial || '')}" placeholder="Type or scan">
            <button type="button" class="btn sm" id="scanserial">${icon('scan')} Scan</button></div><div id="serialreader" style="margin-top:8px"></div>`)}
        </div>
        <div class="form-group">
          ${row('value', 'Value', `<input id="value" name="value" type="number" inputmode="decimal" step="0.01" min="0" value="${h(it.value ?? '')}" placeholder="0.00">`, 'for insurance')}
          ${row('purchase_date', 'Purchase date', `<input id="purchase_date" name="purchase_date" type="date" value="${h(it.purchase_date || '')}">`)}
          ${id ? row('tag', 'Asset tag', `<input id="tag" name="tag" class="mono" value="${h(it.tag)}">`, 'change only to match a printed label') : ''}
        </div>
        <div class="form-group">
          ${row('notes', 'Notes', `<textarea id="notes" name="notes" placeholder="Accessories included, quirks…">${h(it.notes || '')}</textarea>`)}
        </div>
      </div>
      <div class="form-actions">
        <a class="btn grey" href="${id ? `#/item/${id}` : '#/items'}">Cancel</a>
        ${id ? '' : '<button class="btn" name="again" value="1">Save &amp; Add Another</button>'}
        <button class="btn fill">${id ? 'Save' : 'Save Item'}</button>
      </div>
    </form>`;
  if (!matchMedia('(pointer: coarse)').matches) document.getElementById('name').focus();
  document.getElementById('photobtn').onclick = async () => {
    const file = await pickPhoto();
    if (!file) return;
    try {
      newPhoto = await shrinkPhoto(file);
      document.getElementById('photoprev').innerHTML = `<img class="thumb big" src="${URL.createObjectURL(newPhoto)}" alt="">`;
      newPhotoUrl = '';
    } catch { toast('That file isn’t an image we can read', true); }
  };
  document.getElementById('photolinkbtn').onclick = async () => {
    const url = await askImageLink();
    if (!url) return;
    newPhotoUrl = url;
    newPhoto = null;
    document.getElementById('photoprev').innerHTML = `<img class="thumb big" src="${h(url)}" alt="" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'thumb big ph',textContent:'Link'}))">`;
    toast('Image will be saved with the item');
  };
  document.getElementById('scanserial').onclick = () => startScanner('serialreader', (code) => {
    document.getElementById('serial').value = code;
    stopScanner();
    document.getElementById('serialreader').innerHTML = '';
    toast('Serial captured');
  }, { formats: 'all' });

  document.getElementById('itemform').addEventListener('submit', async (e) => {
    e.preventDefault();
    const again = e.submitter?.name === 'again';
    const data = Object.fromEntries(new FormData(e.target));
    delete data.again;
    try {
      const saved = id ? await api(`/api/items/${id}`, { method: 'PUT', body: data })
        : await api('/api/items', { method: 'POST', body: data });
      try {
        if (newPhoto) await uploadPhoto(saved.id, newPhoto);
        else if (newPhotoUrl) await photoFromLink(saved.id, newPhotoUrl);
      } catch (err) { toast(`Saved, but the photo didn’t save: ${err.message}`, true); await new Promise((r) => setTimeout(r, 1800)); }
      store.set('tcs.lastCategory', data.category);
      store.set('tcs.lastHome', data.home_location);
      toast(`${saved.tag} saved`);
      if (again) { route(); return; }
      location.hash = `#/item/${saved.id}`;
    } catch (err) { toast(err.message, true); }
  });
}

// ---------- scanning ----------
function startScanner(elId, onCode, { formats = 'all' } = {}) {
  if (!window.Html5Qrcode) { toast('Scanner failed to load', true); return; }
  stopScanner();
  const F = window.Html5QrcodeSupportedFormats;
  const qrOnly = formats === 'qr';
  scanner = new Html5Qrcode(elId, {
    verbose: false,
    formatsToSupport: qrOnly ? [F.QR_CODE] : [F.QR_CODE, F.CODE_128, F.CODE_39, F.CODE_93, F.EAN_13, F.EAN_8,
      F.UPC_A, F.UPC_E, F.DATA_MATRIX, F.ITF, F.CODABAR],
    useBarCodeDetectorIfSupported: true,
  });
  let last = '', lastAt = 0;
  scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: (w, hgt) => {
    const s = Math.floor(Math.min(w, hgt) * 0.75);
    return { width: Math.max(s, 160), height: Math.max(Math.floor(s * 0.75), 120) };
  } }, (text) => {
    const now = Date.now();
    if (text === last && now - lastAt < 2500) return; // ignore the same code held in view
    last = text; lastAt = now;
    if (navigator.vibrate) navigator.vibrate(60);
    onCode(text.trim());
  }, () => {}).catch((err) => {
    document.getElementById(elId).innerHTML = `<div class="empty"><div class="big">${icon('camera')}</div><b>Camera unavailable</b>
      Allow camera access in your browser settings, or type a code below.<br><span class="small">${h(err?.message || err)}</span></div>`;
    scanner = null;
  });
}
function stopScanner() {
  if (!scanner) return;
  const s = scanner;
  scanner = null;
  s.stop().then(() => s.clear()).catch(() => {});
}

async function viewScan(params) {
  const mode = params.get('mode') || 'find';
  if (mode === 'find') scanCart = [];
  $view.innerHTML = `
    ${pageHead('Scan', 'Point at a TCS label or the barcode on the gear.')}
    <div class="segmented" role="tablist">
      <a href="#/scan" class="${mode === 'find' ? 'on' : ''}">Find</a>
      <a href="#/scan?mode=out" class="${mode === 'out' ? 'on' : ''}">Check Out</a>
      <a href="#/scan?mode=in" class="${mode === 'in' ? 'on' : ''}">Check In</a>
    </div>
    <div class="cols two">
      <div>
        <div id="reader"></div>
        <form id="manual" class="manual">
          <div class="search">${icon('qr')}<input id="code" placeholder="Type a tag or serial" autocomplete="off" aria-label="Tag or serial"></div>
          <button class="btn fill sm" style="min-height:38px">Go</button>
        </form>
      </div>
      <div id="scanpanel"></div>
    </div>`;

  const panel = document.getElementById('scanpanel');
  const renderCart = () => {
    if (mode === 'find') return;
    const verb = mode === 'out' ? 'Check Out' : 'Check In';
    panel.innerHTML = `<section>${sectionHead(`${verb} list`, scanCart.length ? `<button class="textbtn" id="clearcart" style="font-size:15px">Clear</button>` : '')}
      <div class="group">${scanCart.length ? `<ul class="has-thumb">${scanCart.map((it) => `<li><div class="row item-row">${thumb(it)}
          <span class="txt"><span class="title" style="display:block">${h(it.name)}</span><span class="subt" style="display:block"><span class="mono">${h(it.tag)}</span> · ${whereText(it)}</span></span>
          ${it.status !== 'available' ? pill(it.status) : ''}<button class="icon-btn" style="margin:0;width:28px;height:28px;font-size:15px;background:var(--fill);color:var(--label-2)" data-rm="${it.id}" aria-label="Remove">${icon('x')}</button></div></li>`).join('')}</ul>`
        : `<div class="empty"><div class="big">${icon('scan')}</div><b>Scan each item</b>Everything going ${mode === 'out' ? 'out' : 'back in'} collects here. Confirm once at the end.</div>`}</div>
      ${scanCart.length ? `<button class="btn fill block" id="go" style="margin-top:14px">${verb} ${plural(scanCart.length, 'Item')}</button>` : ''}
    </section>`;
    panel.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => {
      scanCart = scanCart.filter((x) => x.id !== Number(b.dataset.rm)); renderCart();
    }));
    const go = document.getElementById('go');
    if (go) go.onclick = async () => {
      const ids = scanCart.map((x) => x.id);
      const label = plural(ids.length, 'Item');
      const ok = mode === 'out' ? await doCheckout(ids, label) : await doCheckin(ids, label, scanCart[0]);
      if (ok) { scanCart = []; renderCart(); }
    };
    const clr = document.getElementById('clearcart');
    if (clr) clr.onclick = () => { scanCart = []; renderCart(); };
  };

  const handle = async (code) => {
    let matches;
    try { matches = await api(`/api/lookup?code=${encodeURIComponent(code)}`); }
    catch (e) { toast(e.message, true); return; }
    if (!matches.length) {
      const serial = /\/i\//.test(code) ? '' : code;
      if (mode === 'find') {
        panel.innerHTML = `<section>${sectionHead('Not in the inventory')}<div class="group"><div class="empty">
          <div class="big">${icon('question')}</div><b class="mono" style="overflow-wrap:anywhere">${h(code)}</b>
          <a class="btn fill sm" style="margin-top:12px" href="#/add${serial ? '?serial=' + encodeURIComponent(serial) : ''}">${icon('plus')} Add as New Item</a></div></div></section>`;
      } else toast(`${code} isn’t in the inventory`, true);
      return;
    }
    if (mode === 'find') {
      if (matches.length === 1) { location.hash = `#/item/${matches[0].id}`; return; }
      panel.innerHTML = `<section>${sectionHead(`${matches.length} items share that serial`)}
        <div class="group"><ul class="has-thumb">${matches.map((it) => itemRow(it)).join('')}</ul></div></section>`;
      return;
    }
    const it = matches[0];
    if (scanCart.some((x) => x.id === it.id)) { toast(`${it.tag} is already on the list`); return; }
    if (mode === 'out' && (it.status === 'broken' || it.status === 'repair')) { toast(`${it.tag} is marked ${META.statuses[it.status].toLowerCase()}`, true); return; }
    if (mode === 'out' && it.status === 'checked_out') toast(`${it.tag} is already out with ${it.holder}`, true);
    else if (mode === 'in' && it.status !== 'checked_out') toast(`${it.tag} wasn’t checked out, added anyway`);
    else toast(`${it.tag} added`);
    scanCart.push(it);
    renderCart();
  };

  renderCart();
  document.getElementById('manual').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('code');
    if (input.value.trim()) handle(input.value.trim());
    input.value = '';
  });
  startScanner('reader', handle);
  const pre = params.get('code');
  if (pre) handle(pre);
}

// ---------- router ----------
async function route() {
  stopScanner();
  if ($modal.open) $modal.close();
  const [path, query = ''] = (location.hash.slice(1) || '/').split('?');
  const params = new URLSearchParams(query);
  const parts = path.split('/').filter(Boolean);
  const section = parts[0] || 'home';
  if (section !== 'items') selectMode = false;
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active',
    a.dataset.nav === section || ((section === 'item' || section === 'edit') && a.dataset.nav === 'items')));
  const skel = setTimeout(() => {
    $view.innerHTML = `<div class="skeleton" aria-hidden="true"><div class="sk sk-title"></div><div class="sk sk-sub"></div>
      <div class="sk sk-card"></div><div class="sk sk-card short"></div></div>`;
  }, 150);
  try {
    if (section === 'home') await viewHome();
    else if (section === 'items') await viewItems(params);
    else if (section === 'item') await viewItem(Number(parts[1]));
    else if (section === 'add') await viewEdit(null, params);
    else if (section === 'edit') await viewEdit(Number(parts[1]), params);
    else if (section === 'scan') await viewScan(params);
    else location.hash = '#/';
  } catch (e) {
    $view.innerHTML = `${pageHead('Something went wrong')}<div class="group"><div class="empty"><b>${h(e.message)}</b>
      <a class="btn sm" style="margin-top:12px" href="#/">Back to Overview</a></div></div>`;
  }
  clearTimeout(skel);
  if (section !== 'items') window.scrollTo(0, 0);
}

(async () => {
  try { META = await api('/api/meta'); } catch (e) { toast(e.message, true); }
  if (META.ephemeral) {
    document.querySelector('.nav').insertAdjacentHTML('afterend', `<div class="banner">
      <b>Data isn’t being saved permanently.</b> Attach a Railway volume to this service before adding real gear, or everything is wiped on the next deploy.</div>`);
  }
  window.addEventListener('hashchange', route);
  route();
})();
