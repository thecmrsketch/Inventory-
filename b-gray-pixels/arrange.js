// Arranger. Reads /arrange-data.json:
//   { site, sections: [ { id, title, hint, top, topLabel, items: [ { id, img, label } ] } ] }
// The owner drags photos into a new order per section, then copies the result as text.
// That text is what tools/apply_order.py (or Claude) turns into content/order.json.
{
  const $ = id => document.getElementById(id);
  const grid = $('grid'), legend = $('legend'), tabsEl = $('tabs'), fEl = $('filters'), changedEl = $('changed');
  let site = 'Site', sections = [], orig = {}, cur = {}, sec = null, filter = 'All';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const byId = (s, id) => s.items.find(x => x.id === id);
  const changed = id => JSON.stringify(cur[id]) !== JSON.stringify(orig[id]);

  function renderTabs() {
    tabsEl.innerHTML = sections.map(s => `<button type="button" role="tab" aria-selected="${s.id === sec.id}" data-s="${s.id}">${esc(s.title)}${changed(s.id) ? '<span class="dot" title="Changed"></span>' : ''}</button>`).join('');
    const n = sections.filter(s => changed(s.id)).length;
    changedEl.textContent = n ? n + (n === 1 ? ' section changed' : ' sections changed') : '';
  }
  function renderFilters() {
    const cats = [...new Set(sec.items.map(x => x.label).filter(Boolean))];
    fEl.innerHTML = cats.length > 1 && cats.length < sec.items.length
      ? ['All', ...cats].map(c => `<button type="button" aria-pressed="${c === filter}" data-f="${esc(c)}">${esc(c)}</button>`).join('') : '';
  }
  function render() {
    const ids = cur[sec.id], list = filter === 'All' ? ids : ids.filter(id => byId(sec, id).label === filter);
    const o = orig[sec.id];
    legend.innerHTML = `<b>${esc(sec.title)} · ${list.length} ${filter === 'All' ? 'photos' : esc(filter)}.</b> ${esc(sec.hint || '')}` +
      (sec.top ? ` The first ${sec.top} (outlined) are ${esc(sec.topLabel || 'shown first')}.` : '') +
      (filter !== 'All' ? ' Moving photos here only swaps their places among themselves.' : '');
    grid.innerHTML = list.map((id, i) => {
      const it = byId(sec, id), pos = ids.indexOf(id);
      return `<div class="tile${filter === 'All' && i < sec.top ? ' top' : ''}${pos !== o.indexOf(id) ? ' moved' : ''}" data-s="${esc(id)}"><img src="${esc(it.img)}" alt="" loading="lazy"><span class="n">${pos + 1}</span>${i ? '<button type="button" class="first" aria-label="Move to the front" title="Move to the front">↑</button>' : ''}<span class="c">${esc(it.label || '')}</span></div>`;
    }).join('');
    renderTabs();
  }
  function open(id) { sec = sections.find(s => s.id === id) || sections[0]; filter = 'All'; renderFilters(); render(); history.replaceState(null, '', '#' + sec.id); scrollTo(0, 0); }
  tabsEl.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) open(b.dataset.s); });
  fEl.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; renderFilters(); render(); });

  // Put the visible (maybe filtered) order back into the section's full list.
  function commit(visible) {
    if (filter === 'All') { cur[sec.id] = visible; return; }
    let k = 0; cur[sec.id] = cur[sec.id].map(id => byId(sec, id).label === filter ? visible[k++] : id);
  }
  const visible = () => [...grid.children].map(t => t.dataset.s);
  grid.addEventListener('click', e => { const b = e.target.closest('.first'); if (!b) return; const s = b.parentElement.dataset.s; const v = visible().filter(x => x !== s); v.unshift(s); commit(v); render(); });

  // Pointer dragging for mouse, pen and touch. On touch a short hold starts the drag so scrolling still works.
  let drag = null;
  grid.addEventListener('pointerdown', e => {
    const t = e.target.closest('.tile'); if (!t || e.target.closest('.first') || e.button > 0) return;
    const r = t.getBoundingClientRect();
    drag = { t, id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, started: false, x0: e.clientX, y0: e.clientY, w: r.width, h: r.height, timer: null, touch: e.pointerType === 'touch' };
    if (drag.touch) drag.timer = setTimeout(() => start(e.clientX, e.clientY), 180);
  });
  function start(x, y) {
    if (!drag || drag.started) return; drag.started = true;
    const g = document.createElement('div'); g.className = 'ghost'; g.style.width = drag.w + 'px'; g.style.height = drag.h + 'px';
    g.innerHTML = '<img src="' + drag.t.querySelector('img').src + '" alt="">'; document.body.appendChild(g); drag.g = g; drag.t.classList.add('dragging'); move(x, y);
  }
  function move(x, y) {
    drag.g.style.left = (x - drag.dx) + 'px'; drag.g.style.top = (y - drag.dy) + 'px';
    const over = document.elementFromPoint(x, y), tgt = over && over.closest('.tile');
    if (tgt && tgt !== drag.t) { const kids = [...grid.children], a = kids.indexOf(drag.t), b = kids.indexOf(tgt); grid.insertBefore(drag.t, a < b ? tgt.nextSibling : tgt); }
    if (y < 130) scrollBy(0, -14); else if (y > innerHeight - 60) scrollBy(0, 14);
  }
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.started) {
      const d = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0);
      if (drag.touch) { if (d > 10) { clearTimeout(drag.timer); drag = null; } return; }
      if (d > 6) start(e.clientX, e.clientY); else return;
    }
    e.preventDefault(); move(e.clientX, e.clientY);
  }, { passive: false });
  addEventListener('touchmove', e => { if (drag && drag.started) e.preventDefault(); }, { passive: false });
  function end(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return; clearTimeout(drag.timer);
    if (drag.started) { drag.g.remove(); drag.t.classList.remove('dragging'); commit(visible()); render(); }
    drag = null;
  }
  addEventListener('pointerup', end); addEventListener('pointercancel', end);

  $('reset').addEventListener('click', () => { if (confirm('Put this section back the way it is on the site?')) { cur[sec.id] = orig[sec.id].slice(); render(); } });
  const dlg = $('dlg'), out = $('out'), msg = $('msg');
  function text() {
    const ch = sections.filter(s => changed(s.id)), use = ch.length ? ch : [sec];
    return `ARRANGE ORDER · ${site}\n` + use.map(s => `\n[${s.id}] ${s.title} (${cur[s.id].length})\n` + cur[s.id].map((id, i) => `${i + 1}. ${id}`).join('\n')).join('\n') + '\n';
  }
  async function copy() {
    out.select();
    try { await navigator.clipboard.writeText(out.value); msg.textContent = 'Copied. Now paste it to Claude.'; }
    catch (_) { try { document.execCommand('copy'); msg.textContent = 'Copied. Now paste it to Claude.'; } catch (__) { msg.textContent = 'Select the text and copy it by hand.'; } }
  }
  $('done').addEventListener('click', () => { out.value = text(); msg.textContent = ''; dlg.showModal(); copy(); });
  $('copy').addEventListener('click', copy);
  $('close').addEventListener('click', () => dlg.close());
  addEventListener('beforeunload', e => { if (sections.some(s => changed(s.id))) { e.preventDefault(); e.returnValue = ''; } });

  fetch('/arrange-data.json', { cache: 'no-store' }).then(r => r.json()).then(d => {
    site = d.site || site; sections = d.sections || [];
    document.title = 'Arrange · ' + site; $('title').textContent = 'Arrange · ' + site;
    sections.forEach(s => { orig[s.id] = s.items.map(x => x.id); cur[s.id] = orig[s.id].slice(); });
    open(decodeURIComponent(location.hash.slice(1)));
  }).catch(() => { legend.textContent = 'Could not load the photos. Refresh the page to try again.'; });
}
