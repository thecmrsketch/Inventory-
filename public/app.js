/* TCS Inventory: single-page front end (no build step). */
const $view = document.getElementById('view');
const $modal = document.getElementById('modal');
const $modalForm = document.getElementById('modal-form');
let META = { categories: [], statuses: {} };
let scanner = null;
let scanCart = []; // items collected in batch scan mode

// ---------- helpers ----------
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d = '') { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function toast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'show' + (isError ? ' error' : '');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.className = ''), 2600);
}

const badge = (s) => `<span class="badge s-${h(s)}">${h(META.statuses[s] || s)}</span>`;
const today = () => new Date().toISOString().slice(0, 10);
const isOverdue = (it) => it.status === 'checked_out' && it.due_date && it.due_date < today();
function fmtDate(sql) {
  if (!sql) return '';
  const d = new Date(sql.replace(' ', 'T') + 'Z');
  return isNaN(d) ? sql : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
function fmtDay(day) {
  if (!day) return '';
  const d = new Date(day + 'T12:00:00');
  return isNaN(d) ? day : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
function whereText(it) {
  if (it.status === 'checked_out') {
    return `With <b>${h(it.holder)}</b>${it.project ? ` · ${h(it.project)}` : ''}${it.location ? ` · ${h(it.location)}` : ''}`;
  }
  return h(it.location || it.home_location || 'Location not set');
}
function itemRow(it, { check = false, checked = false } = {}) {
  const due = it.status === 'checked_out' && it.due_date
    ? ` · <span class="${isOverdue(it) ? 'overdue' : ''}">due ${h(fmtDay(it.due_date))}</span>` : '';
  return `<li><label class="row" ${check ? '' : 'style="cursor:pointer"'}>
    ${check ? `<input type="checkbox" data-id="${it.id}" ${checked ? 'checked' : ''}>` : ''}
    <a class="main" href="#/item/${it.id}" style="text-decoration:none">
      <div class="title">${h(it.name)}</div>
      <div class="sub"><span class="mono">${h(it.tag)}</span> · ${whereText(it)}${due}</div>
    </a>${badge(it.status)}</label></li>`;
}

// ---------- modal forms ----------
function openForm({ title, fields, submit = 'Save', danger = false, intro = '' }) {
  return new Promise((resolve) => {
    $modalForm.innerHTML = `<h2>${h(title)}</h2>${intro}
      ${fields.map(fieldHtml).join('')}
      <div class="actions" style="justify-content:flex-end;margin-top:8px">
        <button class="btn" value="cancel" formnovalidate>Cancel</button>
        <button class="btn ${danger ? 'dark' : 'primary'}" value="ok">${h(submit)}</button>
      </div>`;
    const onClose = () => {
      $modal.removeEventListener('close', onClose);
      if ($modal.returnValue !== 'ok') return resolve(null);
      resolve(Object.fromEntries(new FormData($modalForm)));
    };
    $modal.addEventListener('close', onClose);
    $modal.returnValue = '';
    $modal.showModal();
    const first = $modalForm.querySelector('input:not([type=hidden]), select, textarea');
    if (first && !matchMedia('(pointer: coarse)').matches) first.focus();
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
    input = `<textarea id="${id}" name="${f.name}" placeholder="${h(f.placeholder || '')}">${h(f.value || '')}</textarea>`;
  } else {
    input = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${h(f.value ?? '')}"
      placeholder="${h(f.placeholder || '')}" ${f.list ? `list="${f.list}"` : ''} ${req} ${f.attrs || ''}>`;
  }
  return `<div class="field"><label for="${id}">${h(f.label)} ${f.hint ? `<span class="hint">${h(f.hint)}</span>` : ''}</label>${input}</div>`;
}
function rememberName(v) { if (v && v.person) store.set('tcs.name', v.person.trim()); }

const checkoutFields = (n = 1) => [
  { name: 'person', label: 'Who is taking it?', required: true, value: store.get('tcs.name'), placeholder: 'Name' },
  { name: 'project', label: 'Shoot / project', placeholder: 'e.g. Nike BTS, Studio A podcast' },
  { name: 'location', label: 'Where is it going?', placeholder: 'e.g. On location – Lekki, Studio B' },
  { name: 'due_date', label: 'Expected back', type: 'date', attrs: `min="${today()}"` },
  { name: 'note', label: 'Note', type: 'textarea', placeholder: n > 1 ? 'Optional, applies to all items' : 'Optional' },
];
const checkinFields = (it) => [
  { name: 'person', label: 'Returned by', value: store.get('tcs.name'), placeholder: 'Name' },
  { name: 'location', label: 'Put back where?', value: it?.home_location || '', placeholder: 'Leave blank to use each item’s home location' },
  { name: 'note', label: 'Condition / notes', type: 'textarea', placeholder: 'Anything damaged or missing?' },
];

async function doCheckout(ids, label) {
  const v = await openForm({ title: `Check out ${label}`, fields: checkoutFields(ids.length), submit: 'Check out' });
  if (!v) return false;
  rememberName(v);
  try {
    await api('/api/batch/checkout', { method: 'POST', body: { ...v, ids } });
    toast(`Checked out ${label} to ${v.person}`);
    return true;
  } catch (e) { toast(e.message, true); return false; }
}
async function doCheckin(ids, label, sample) {
  const v = await openForm({ title: `Check in ${label}`, fields: checkinFields(ids.length === 1 ? sample : null), submit: 'Check in' });
  if (!v) return false;
  rememberName(v);
  try {
    await api('/api/batch/checkin', { method: 'POST', body: { ...v, ids } });
    toast(`Checked in ${label}`);
    return true;
  } catch (e) { toast(e.message, true); return false; }
}

// ---------- views ----------
async function viewHome() {
  const [s, act] = await Promise.all([api('/api/stats'), api('/api/activity?limit=12')]);
  const total = Object.entries(s.byStatus).filter(([k]) => k !== 'retired').reduce((a, [, n]) => a + n, 0);
  const overdue = s.out.filter(isOverdue).length;
  const catMap = Object.fromEntries(s.byCategory.map((c) => [c.category, c]));
  $view.innerHTML = `
    <div class="page-head"><div><h1>Where everything is</h1>
      <div class="muted">${total} item${total === 1 ? '' : 's'} in the TCS kit</div></div>
      <div class="actions"><a class="btn primary" href="#/scan">Scan gear</a></div></div>
    <div class="tiles">
      <a class="tile" href="#/items?status=available"><div class="n">${s.byStatus.available}</div><div class="l">Available</div></a>
      <a class="tile" href="#/items?status=checked_out"><div class="n">${s.byStatus.checked_out}</div><div class="l">Checked out${overdue ? ` · <span class="overdue">${overdue} overdue</span>` : ''}</div></a>
      <a class="tile ${s.byStatus.broken + s.byStatus.repair ? 'warn' : ''}" href="#/items?status=broken,repair"><div class="n">${s.byStatus.broken + s.byStatus.repair}</div><div class="l">Broken or in repair</div></a>
      <a class="tile ${s.byStatus.missing ? 'warn' : ''}" href="#/items?status=missing"><div class="n">${s.byStatus.missing}</div><div class="l">Missing</div></a>
    </div>
    <div class="grid two">
      <div class="stack">
        <section class="panel"><h2>Out right now</h2>
          ${s.out.length ? `<ul class="list">${s.out.map((it) => itemRow(it)).join('')}</ul>`
            : '<div class="empty">Everything is in the studio.</div>'}
        </section>
        ${s.attention.length ? `<section class="panel"><h2>Broken, in repair or missing</h2><ul class="list">${s.attention.map((it) => itemRow(it)).join('')}</ul></section>` : ''}
        <section class="panel"><h2>Categories</h2><div class="cats">
          ${META.categories.map((c) => {
            const x = catMap[c];
            return `<a class="cat" href="#/items?category=${encodeURIComponent(c)}"><b>${h(c)}</b>
              <span>${x ? `${x.total} item${x.total === 1 ? '' : 's'} · ${x.available} available${x.out ? ` · ${x.out} out` : ''}` : 'None yet'}</span></a>`;
          }).join('')}
        </div></section>
      </div>
      <section class="panel"><h2>Recent activity</h2>
        ${act.length ? `<ul class="timeline">${act.map((e) => activityLine(e)).join('')}</ul>`
          : `<div class="empty">No activity yet.<br><br><a class="btn primary" href="#/add">Add your first item</a></div>`}
      </section>
    </div>`;
}

const EVENT_LABEL = { added: 'Added', checked_out: 'Checked out', checked_in: 'Checked in', moved: 'Moved',
  broken: 'Reported broken', repair: 'Sent to repair', missing: 'Marked missing', retired: 'Retired', available: 'Marked available', edited: 'Edited' };
function activityLine(e, withItem = true) {
  const who = e.person ? ` by ${h(e.person)}` : '';
  const to = e.type === 'checked_out' && e.person ? ` to ${h(e.person)}` : who;
  const bits = [e.project, e.location].filter(Boolean).map(h).join(' · ');
  return `<li><div><b>${h(EVENT_LABEL[e.type] || e.type)}</b>${e.type === 'checked_out' ? to : who}
    ${withItem ? ` · <a href="#/item/${e.item_id}">${h(e.name)}</a> <span class="mono muted small">${h(e.tag)}</span>` : ''}</div>
    ${bits ? `<div class="small">${bits}</div>` : ''}
    ${e.note ? `<div class="small muted">${h(e.note)}</div>` : ''}
    <div class="small muted">${h(fmtDate(e.created_at))}</div></li>`;
}

async function viewItems(params) {
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const status = params.get('status') || '';
  const items = await api(`/api/items?${new URLSearchParams({ q, category, status })}`);
  const selected = new Set();
  const qs = (patch) => '#/items?' + new URLSearchParams(Object.entries({ q, category, status, ...patch }).filter(([, v]) => v));

  const groups = {};
  for (const it of items) (groups[it.category] ||= []).push(it);

  $view.innerHTML = `
    <div class="page-head"><div><h1>${h(category || (status ? status.split(',').map((x, i) => { const l = META.statuses[x] || x; return i ? l.toLowerCase() : l; }).join(' or ') : 'All gear'))}</h1>
      <div class="muted">${items.length} item${items.length === 1 ? '' : 's'}</div></div>
      <div class="actions"><a class="btn" href="/api/export.csv">Export CSV</a><a class="btn primary" href="#/add${category ? '?category=' + encodeURIComponent(category) : ''}">+ Add item</a></div></div>
    <div class="filters">
      <input id="search" type="search" placeholder="Search name, tag, serial, person, project…" value="${h(q)}">
      <div class="chips">
        <a class="chip ${!category ? 'on' : ''}" href="${qs({ category: '' })}">All categories</a>
        ${META.categories.map((c) => `<a class="chip ${c === category ? 'on' : ''}" href="${qs({ category: c })}">${h(c)}</a>`).join('')}
      </div>
      <div class="chips">
        <a class="chip ${!status ? 'on' : ''}" href="${qs({ status: '' })}">Active</a>
        ${Object.entries(META.statuses).map(([k, l]) => `<a class="chip ${k === status ? 'on' : ''}" href="${qs({ status: k })}">${h(l)}</a>`).join('')}
      </div>
    </div>
    <div id="selbar"></div>
    <div class="panel">${items.length ? Object.entries(groups).map(([cat, list]) => `
        ${category ? '' : `<div class="group-title">${h(cat)} · ${list.length}</div>`}
        <ul class="list">${list.map((it) => itemRow(it, { check: true })).join('')}</ul>`).join('')
      : `<div class="empty">${q || category || status ? 'Nothing matches.' : 'No gear yet.'}</div>`}
    </div>`;

  const search = document.getElementById('search');
  let t;
  search.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => { history.replaceState(null, '', qs({ q: search.value.trim() })); route(); }, 300);
  });
  if (q) { search.focus(); search.setSelectionRange(q.length, q.length); }

  const renderSel = () => {
    const bar = document.getElementById('selbar');
    if (!selected.size) { bar.innerHTML = ''; return; }
    const ids = [...selected];
    bar.innerHTML = `<div class="selbar"><b>${ids.length} selected</b>
      <button class="btn small" data-act="out">Check out</button>
      <button class="btn small" data-act="in">Check in</button>
      <a class="btn small" href="/labels?ids=${ids.join(',')}" target="_blank">Print labels</a>
      <button class="btn small" data-act="clear">Clear</button></div>`;
    bar.querySelector('[data-act=out]').onclick = async () => { if (await doCheckout(ids, `${ids.length} items`)) route(); };
    bar.querySelector('[data-act=in]').onclick = async () => { if (await doCheckin(ids, `${ids.length} items`)) route(); };
    bar.querySelector('[data-act=clear]').onclick = () => {
      selected.clear();
      $view.querySelectorAll('input[type=checkbox]').forEach((c) => (c.checked = false));
      renderSel();
    };
  };
  $view.querySelectorAll('input[type=checkbox][data-id]').forEach((cb) => cb.addEventListener('change', () => {
    cb.checked ? selected.add(Number(cb.dataset.id)) : selected.delete(Number(cb.dataset.id));
    renderSel();
  }));
}

async function viewItem(id) {
  const it = await api(`/api/items/${id}`);
  const facts = [['Category', it.category], ['Brand', it.brand], ['Model', it.model], ['Serial no.', it.serial],
    ['Home location', it.home_location], ['Value', it.value != null ? Number(it.value).toLocaleString() : ''],
    ['Purchased', it.purchase_date], ['Notes', it.notes]].filter(([, v]) => v);
  const out = it.status === 'checked_out';
  const broken = it.status === 'broken' || it.status === 'repair';
  $view.innerHTML = `
    <div class="grid two">
      <section class="panel">
        <div class="detail-head">
          <img class="qr" src="/qr/${encodeURIComponent(it.tag)}.svg" alt="QR label for ${h(it.tag)}">
          <div style="min-width:0">
            <div class="mono muted">${h(it.tag)}</div>
            <h1>${h(it.name)}</h1>
            ${badge(it.status)}
          </div>
        </div>
        <div class="where"><span class="lbl">${out ? 'Checked out' : 'Location'}</span>${whereText(it)}
          ${out && it.due_date ? `<div class="small ${isOverdue(it) ? 'overdue' : 'muted'}">Due back ${h(fmtDay(it.due_date))}${isOverdue(it) ? ' · overdue' : ''}</div>` : ''}</div>
        <div class="actions" style="margin-bottom:16px">
          ${out ? '<button class="btn primary" data-act="in">Check in</button>'
            : broken ? '<button class="btn primary" data-act="fixed">Mark as fixed</button>'
            : it.status !== 'retired' ? '<button class="btn primary" data-act="out">Check out</button>' : ''}
          ${!broken && it.status !== 'retired' ? '<button class="btn danger" data-act="broken">Report broken</button>' : ''}
          <button class="btn" data-act="move">Update location</button>
          <a class="btn" href="/labels?ids=${it.id}" target="_blank">Print label</a>
          <a class="btn" href="#/edit/${it.id}">Edit</a>
          <button class="btn" data-act="status">More…</button>
        </div>
        ${facts.length ? `<dl class="facts">${facts.map(([k, v]) => `<dt>${h(k)}</dt><dd>${h(v)}</dd>`).join('')}</dl>` : ''}
      </section>
      <section class="panel"><h2>History</h2>
        <ul class="timeline">${it.history.map((e) => activityLine(e, false)).join('')}</ul>
      </section>
    </div>`;

  const on = (act, fn) => { const b = $view.querySelector(`[data-act=${act}]`); if (b) b.onclick = fn; };
  on('out', async () => { if (await doCheckout([it.id], it.tag)) route(); });
  on('in', async () => { if (await doCheckin([it.id], it.tag, it)) route(); });
  on('move', async () => {
    const v = await openForm({ title: `Where is ${it.tag} now?`, submit: 'Update', fields: [
      { name: 'location', label: 'Location', required: true, value: it.location, placeholder: 'e.g. Studio A, Cage shelf 3, Van' },
      { name: 'person', label: 'Your name', value: store.get('tcs.name') },
      { name: 'note', label: 'Note', type: 'textarea' }] });
    if (!v) return;
    rememberName(v);
    try { await api(`/api/items/${it.id}/move`, { method: 'POST', body: v }); toast('Location updated'); route(); }
    catch (e) { toast(e.message, true); }
  });
  on('broken', async () => {
    const v = await openForm({ title: `Report ${it.tag} as broken`, submit: 'Report broken', danger: true, fields: [
      { name: 'note', label: 'What’s wrong with it?', type: 'textarea', required: true, placeholder: 'e.g. No signal, connector loose' },
      { name: 'location', label: 'Where is it now?', value: out ? '' : it.location, placeholder: 'e.g. Repair box in the gear room' },
      { name: 'person', label: 'Your name', value: store.get('tcs.name') }] });
    if (!v) return;
    rememberName(v);
    try { await api(`/api/items/${it.id}/status`, { method: 'POST', body: { ...v, status: 'broken' } }); toast(`${it.tag} marked broken`); route(); }
    catch (e) { toast(e.message, true); }
  });
  on('fixed', async () => {
    const v = await openForm({ title: `Mark ${it.tag} as fixed`, submit: 'Mark as fixed', fields: [
      { name: 'location', label: 'Put back where?', value: it.home_location, placeholder: 'Where it lives now' },
      { name: 'note', label: 'What was done?', type: 'textarea', placeholder: 'e.g. Replaced cable end' },
      { name: 'person', label: 'Your name', value: store.get('tcs.name') }] });
    if (!v) return;
    rememberName(v);
    try { await api(`/api/items/${it.id}/status`, { method: 'POST', body: { ...v, status: 'available', note: v.note || 'Fixed' } }); toast(`${it.tag} is available again`); route(); }
    catch (e) { toast(e.message, true); }
  });
  on('status', async () => {
    const opts = Object.entries(META.statuses).filter(([k]) => k !== 'checked_out' && k !== it.status);
    const pending = openForm({ title: `Change status of ${it.tag}`, submit: 'Change status', fields: [
      { name: 'status', label: 'New status', type: 'select', options: opts },
      { name: 'location', label: 'Where is it?', placeholder: 'e.g. Sent to Canon service centre' },
      { name: 'person', label: 'Your name', value: store.get('tcs.name') },
      { name: 'note', label: 'Note', type: 'textarea', placeholder: 'What happened?' }],
      intro: `<p class="small muted">Use <b>Retired</b> for sold or written-off gear. It drops out of the main list but keeps its history.
        <button type="button" class="btn small danger" id="del" style="margin-top:6px">Delete permanently instead</button></p>` });
    document.getElementById('del').onclick = async () => {
      if (!confirm(`Delete ${it.tag} (${it.name}) and all its history? This can't be undone.`)) return;
      $modal.close();
      try { await api(`/api/items/${it.id}`, { method: 'DELETE' }); toast(`${it.tag} deleted`); location.hash = '#/items'; }
      catch (e) { toast(e.message, true); }
    };
    const v = await pending;
    if (!v) return;
    rememberName(v);
    try { await api(`/api/items/${it.id}/status`, { method: 'POST', body: v }); toast('Status updated'); route(); }
    catch (e) { toast(e.message, true); }
  });
}

async function viewEdit(id, params) {
  const it = id ? await api(`/api/items/${id}`) : {
    category: params.get('category') || store.get('tcs.lastCategory', META.categories[0]),
    serial: params.get('serial') || '', home_location: store.get('tcs.lastHome'),
  };
  $view.innerHTML = `
    <div class="page-head"><div><h1>${id ? `Edit ${h(it.tag)}` : 'Add an item'}</h1>
      <div class="muted">${id ? h(it.name) : 'It gets a TCS tag automatically. Print the label after saving.'}</div></div></div>
    <form class="panel" id="itemform" autocomplete="off">
      <div class="field"><label for="name">Name</label>
        <input id="name" name="name" required value="${h(it.name || '')}" placeholder="e.g. Sony FX3 body, Rode NTG3, C-stand 40&quot;"></div>
      <div class="cols">
        <div class="field"><label for="category">Category</label>
          <select id="category" name="category">${META.categories.map((c) => `<option ${c === it.category ? 'selected' : ''}>${h(c)}</option>`).join('')}</select></div>
        <div class="field"><label for="home_location">Home location <span class="hint">where it lives when not in use</span></label>
          <input id="home_location" name="home_location" value="${h(it.home_location || '')}" placeholder="e.g. Gear room – Shelf B"></div>
        <div class="field"><label for="brand">Brand</label><input id="brand" name="brand" value="${h(it.brand || '')}"></div>
        <div class="field"><label for="model">Model</label><input id="model" name="model" value="${h(it.model || '')}"></div>
      </div>
      <div class="field"><label for="serial">Serial number <span class="hint">type it or scan the barcode on the gear</span></label>
        <div class="inline"><input id="serial" name="serial" class="mono" value="${h(it.serial || '')}">
          <button type="button" class="btn" id="scanserial">Scan</button></div>
        <div id="serialreader" style="margin-top:8px"></div></div>
      <div class="cols">
        <div class="field"><label for="value">Value <span class="hint">for insurance</span></label><input id="value" name="value" type="number" step="0.01" min="0" value="${h(it.value ?? '')}"></div>
        <div class="field"><label for="purchase_date">Purchase date</label><input id="purchase_date" name="purchase_date" type="date" value="${h(it.purchase_date || '')}"></div>
      </div>
      ${id ? `<div class="field"><label for="tag">Asset tag <span class="hint">only change this to match a label you already printed</span></label>
        <input id="tag" name="tag" class="mono" value="${h(it.tag)}"></div>` : ''}
      <div class="field"><label for="notes">Notes</label><textarea id="notes" name="notes" placeholder="Accessories included, quirks, etc.">${h(it.notes || '')}</textarea></div>
      <div class="actions" style="justify-content:flex-end">
        <a class="btn" href="${id ? `#/item/${id}` : '#/items'}">Cancel</a>
        ${id ? '' : '<button class="btn" name="again" value="1">Save &amp; add another</button>'}
        <button class="btn primary">${id ? 'Save changes' : 'Save item'}</button>
      </div>
    </form>`;
  document.getElementById('name').focus();
  document.getElementById('scanserial').onclick = () => startScanner('serialreader', (code) => {
    document.getElementById('serial').value = code;
    stopScanner();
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
    document.getElementById(elId).innerHTML = `<div class="empty">Couldn't open the camera.<br><span class="small">${h(err?.message || err)}</span><br>
      <span class="small">Camera needs HTTPS (or localhost) and permission in your browser settings. You can still type a code below.</span></div>`;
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
    <div class="page-head"><div><h1>Scan</h1><div class="muted">Point at a TCS label, or the serial barcode on the gear.</div></div></div>
    <div class="modes">
      <a href="#/scan" class="${mode === 'find' ? 'on' : ''}">Find</a>
      <a href="#/scan?mode=out" class="${mode === 'out' ? 'on' : ''}">Check out</a>
      <a href="#/scan?mode=in" class="${mode === 'in' ? 'on' : ''}">Check in</a>
    </div>
    <div class="grid two">
      <div>
        <div id="reader"></div>
        <form id="manual" class="inline" style="margin-top:10px">
          <input id="code" placeholder="Or type a tag / serial (USB scanners work here too)" autocomplete="off" class="mono">
          <button class="btn dark">Go</button>
        </form>
      </div>
      <div id="scanpanel"></div>
    </div>`;

  const panel = document.getElementById('scanpanel');
  const renderCart = () => {
    if (mode === 'find') return;
    const verb = mode === 'out' ? 'Check out' : 'Check in';
    panel.innerHTML = `<section class="panel"><h2>${verb} list · ${scanCart.length}</h2>
      ${scanCart.length ? `<ul class="list">${scanCart.map((it) => `<li><div class="row"><div class="main">
          <div class="title">${h(it.name)}</div><div class="sub"><span class="mono">${h(it.tag)}</span> · ${whereText(it)}</div></div>
          ${badge(it.status)}<button class="btn small" data-rm="${it.id}" aria-label="Remove">✕</button></div></li>`).join('')}</ul>
        <div class="actions" style="margin-top:12px"><button class="btn primary" id="go">${verb} ${scanCart.length} item${scanCart.length === 1 ? '' : 's'}</button>
          <button class="btn" id="clearcart">Clear</button></div>`
        : `<div class="empty">Scan each item going ${mode === 'out' ? 'out' : 'back in'}. They’ll collect here, then confirm once.</div>`}
    </section>`;
    panel.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => {
      scanCart = scanCart.filter((x) => x.id !== Number(b.dataset.rm)); renderCart();
    }));
    const go = document.getElementById('go');
    if (go) go.onclick = async () => {
      const ids = scanCart.map((x) => x.id);
      const ok = mode === 'out' ? await doCheckout(ids, `${ids.length} item${ids.length === 1 ? '' : 's'}`)
        : await doCheckin(ids, `${ids.length} item${ids.length === 1 ? '' : 's'}`, scanCart[0]);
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
      const unknown = `<section class="panel scan-result"><h2>Not in the inventory</h2>
        <p class="mono" style="overflow-wrap:anywhere">${h(code)}</p>
        <a class="btn primary" href="#/add${serial ? '?serial=' + encodeURIComponent(serial) : ''}">Add as new item</a></section>`;
      if (mode === 'find') panel.innerHTML = unknown;
      else { toast(`${code} isn’t in the inventory`, true); }
      return;
    }
    if (mode === 'find') {
      if (matches.length === 1) { location.hash = `#/item/${matches[0].id}`; return; }
      panel.innerHTML = `<section class="panel"><h2>${matches.length} items share that serial</h2>
        <ul class="list">${matches.map((it) => itemRow(it)).join('')}</ul></section>`;
      return;
    }
    const it = matches[0];
    if (scanCart.some((x) => x.id === it.id)) { toast(`${it.tag} already on the list`); return; }
    if (mode === 'out' && it.status === 'checked_out') toast(`${it.tag} is already out with ${it.holder}`, true);
    if (mode === 'in' && it.status !== 'checked_out') toast(`${it.tag} wasn’t checked out, adding anyway`);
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
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active',
    a.dataset.nav === section || (section === 'item' && a.dataset.nav === 'items') || (section === 'edit' && a.dataset.nav === 'items')));
  try {
    if (section === 'home') await viewHome();
    else if (section === 'items') await viewItems(params);
    else if (section === 'item') await viewItem(Number(parts[1]));
    else if (section === 'add') await viewEdit(null, params);
    else if (section === 'edit') await viewEdit(Number(parts[1]), params);
    else if (section === 'scan') await viewScan(params);
    else location.hash = '#/';
  } catch (e) {
    $view.innerHTML = `<div class="panel empty">${h(e.message)}<br><br><a class="btn" href="#/">Back to overview</a></div>`;
  }
  if (section !== 'items') window.scrollTo(0, 0);
}

(async () => {
  try { META = await api('/api/meta'); } catch (e) { toast(e.message, true); }
  if (META.ephemeral) {
    document.querySelector('.top').insertAdjacentHTML('afterend', `<div style="background:var(--red);color:#fff;padding:10px 16px;font-size:14px">
      <b>Data isn't being saved permanently.</b> Attach a Railway volume to this service before adding real gear, or everything is wiped on the next deploy.</div>`);
  }
  window.addEventListener('hashchange', route);
  route();
})();
