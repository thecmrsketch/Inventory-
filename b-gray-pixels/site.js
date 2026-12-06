// B Gray Pixels. Everything here is an enhancement: pages read, link and book without it.
{
  const doc = document.documentElement;
  doc.classList.remove('no-js');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const yr = document.querySelector('[data-year]'); if (yr) yr.textContent = new Date().getFullYear();

  // ---- Mobile menu
  const mb = document.querySelector('.menubtn'), mp = document.getElementById('menupanel');
  if (mb && mp) {
    const setMenu = o => { mb.classList.toggle('open', o); mp.classList.toggle('open', o); mb.setAttribute('aria-expanded', String(o)); mp.setAttribute('aria-hidden', String(!o)); doc.style.overflow = o ? 'hidden' : ''; };
    mb.addEventListener('click', () => setMenu(!mp.classList.contains('open')));
    mp.addEventListener('click', e => { if (e.target.closest('[data-close], a')) setMenu(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
    addEventListener('resize', () => { if (innerWidth > 900) setMenu(false); });
  }

  // ---- "Styled, lit and directed": the window opens over the photo, eased so trackpad steps glide
  const zs = document.querySelector('.zs');
  if (zs && !still) {
    const win = zs.querySelector('.zs-win'), shade = zs.querySelector('.zs-shade'), copy = zs.querySelector('.zs-copy');
    let cur = 0, target = 0, raf = 0;
    const clamp = v => Math.max(0, Math.min(1, v));
    const measure = () => { const r = zs.getBoundingClientRect(); const span = r.height - innerHeight; target = clamp(-r.top / (span > 0 ? span : 1)); };
    const paint = () => {
      cur += (target - cur) * 0.14; if (Math.abs(target - cur) < 0.0005) cur = target;
      const p = clamp(cur / 0.6), e = 1 - Math.pow(1 - p, 3);
      win.style.transform = 'scale(' + (0.62 + 0.38 * e).toFixed(4) + ')';
      win.style.borderRadius = (44 * (1 - e)).toFixed(1) + 'px';
      const t = clamp((cur - 0.45) / 0.3);
      shade.style.opacity = t.toFixed(3);
      copy.style.opacity = t.toFixed(3);
      copy.style.transform = 'translate3d(0,' + (24 * (1 - t)).toFixed(1) + 'px,0)';
      raf = cur !== target ? requestAnimationFrame(paint) : 0;
    };
    const kick = () => { measure(); if (!raf) raf = requestAnimationFrame(paint); };
    addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); kick();
  }


  // ---- Four names: the frame follows the row you point at, and steps on by itself otherwise
  const nrows = [...document.querySelectorAll('.nm-row')], frames = [...document.querySelectorAll('.nm-frame')];
  if (nrows.length && frames.length) {
    const num = document.querySelector('.nm-count b'); let cur = 0, timer = 0, paused = false;
    const set = i => { cur = i; nrows.forEach((r, k) => r.classList.toggle('on', k === i)); frames.forEach((f, k) => f.classList.toggle('on', k === i)); if (num) num.textContent = String(i + 1).padStart(2, '0'); };
    const tick = () => { if (!paused && !document.hidden) set((cur + 1) % nrows.length); };
    nrows.forEach((r, i) => { r.addEventListener('mouseenter', () => { paused = true; set(i); }); r.addEventListener('focus', () => { paused = true; set(i); }); });
    document.querySelector('.nm-list').addEventListener('mouseleave', () => { paused = false; });
    if (!still && matchMedia('(min-width: 901px)').matches) timer = setInterval(tick, 4200);
  }


  // ---- Trendy Reels: covers advance like stories; tap a side or a name to jump
  const rlS = [...document.querySelectorAll('.rl-s')];
  if (rlS.length) {
    const bars = [...document.querySelectorAll('.rl-bars span')], items = [...document.querySelectorAll('.rl-it')], barsBox = document.querySelector('.rl-bars');
    const DUR = 4500; let cur = 0, t = 0, hold = false;
    const go = i => {
      cur = (i + rlS.length) % rlS.length;
      rlS.forEach((x, k) => x.classList.toggle('on', k === cur));
      items.forEach((x, k) => x.classList.toggle('on', k === cur));
      bars.forEach((b, k) => { b.classList.remove('run'); b.classList.toggle('done', k < cur); });
      void barsBox.offsetWidth; bars[cur].classList.add('run');
      clearTimeout(t); if (!still) t = setTimeout(next, DUR);
    };
    const next = () => { if (hold || document.hidden) { t = setTimeout(next, 600); return; } go(cur + 1); };
    document.querySelector('.rl-prev').addEventListener('click', () => go(cur - 1));
    document.querySelector('.rl-next').addEventListener('click', () => go(cur + 1));
    items.forEach((it, i) => it.addEventListener('mouseenter', () => go(i)));
    const phone = document.querySelector('.rl-phone');
    phone.addEventListener('mouseenter', () => { hold = true; barsBox.classList.add('paused'); });
    phone.addEventListener('mouseleave', () => { hold = false; barsBox.classList.remove('paused'); });
    barsBox.style.setProperty('--rl-dur', DUR + 'ms');
    go(0);
  }


  // ---- Weddings hero: slow crossfade between frames
  const whs = [...document.querySelectorAll('.wh-s')];
  if (whs.length > 1 && !still) {
    let wi = 0;
    setInterval(() => { if (document.hidden) return; whs[wi].classList.remove('on'); wi = (wi + 1) % whs.length; whs[wi].classList.add('on'); }, 5500);
  }

  // ---- Photo viewer (works on every photo link; without JS a tap opens the large file)
  const lb = document.getElementById('lb');
  let list = [], at = 0, back = null;
  const img = document.getElementById('lbimg'), alt = document.getElementById('lbalt'), count = document.getElementById('lbcount');
  const big = a => { const t = a.querySelector('img'); return /\.avif$/.test(t.currentSrc || '') ? a.dataset.avif : a.href; };
  const show = i => {
    at = (i + list.length) % list.length;
    const a = list[at], t = a.querySelector('img'), k = at, url = big(a);
    img.src = t.currentSrc || t.src; img.alt = t.alt; alt.textContent = t.alt;
    count.textContent = String(at + 1).padStart(2, '0') + ' / ' + String(list.length).padStart(2, '0');
    const L = new Image(); L.onload = () => { if (k === at) img.src = url; }; L.src = url;
    new Image().src = big(list[(at + 1) % list.length]);
  };
  const close = () => { lb.hidden = true; doc.style.overflow = ''; img.removeAttribute('src'); if (back) back.focus(); };
  document.addEventListener('click', e => {
    const a = e.target.closest('a.ph');
    if (!a || !lb || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const scope = a.closest('#gallery, .g-wall, .hs-photos, .bk-band, .w-feat, .w-steps, .w-spot, .bw-photos') || document;
    list = [...scope.querySelectorAll('a.ph')].filter(x => !x.closest('[hidden]'));
    back = a; show(list.indexOf(a)); lb.hidden = false; doc.style.overflow = 'hidden';
    document.getElementById('lbclose').focus();
  });
  if (lb) {
    document.getElementById('lbclose').onclick = close;
    document.getElementById('lbprev').onclick = () => show(at - 1);
    document.getElementById('lbnext').onclick = () => show(at + 1);
    lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('lb-stage')) close(); });
    addEventListener('keydown', e => {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(at + 1);
      if (e.key === 'ArrowLeft') show(at - 1);
      if (e.key === 'Tab') { const f = [...lb.querySelectorAll('button')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    });
    let sx = null;
    lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1)); });
  }

  // ---- Home portfolio: filters re-fill the spread (one big, three small, gallery tile)
  const data = document.getElementById('photos'), grid = document.getElementById('gallery');
  if (data && grid) {
    const P = JSON.parse(data.textContent);
    const q = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');   // p.s is the photo's address without the size suffix
    const pic = (p, sizes) => `<picture><source type="image/avif" srcset="${q(p.s)}-720.avif ${p.sw}w, ${q(p.s)}-1440.avif ${p.w}w" sizes="${sizes}"><img src="${q(p.s)}-720.jpg" srcset="${q(p.s)}-720.jpg ${p.sw}w, ${q(p.s)}-1440.jpg ${p.w}w" sizes="${sizes}" width="${p.w}" height="${p.h}" alt="${q(p.a)}" decoding="async"></picture>`;
    const more = grid.querySelector('.more').outerHTML;
    document.querySelectorAll('#filters .ftab').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#filters .ftab').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      const f = b.dataset.f, own = f === 'All' ? P : P.filter(p => p.c === f), pick = own.concat(P.filter(p => !own.includes(p))).slice(0, 4);   // never leave a gap
      grid.innerHTML = pick.map((p, i) => `<figure class="pf${i === 0 ? ' big' : ''}"><a class="ph zoom" href="${q(p.s)}-1440.jpg" data-avif="${q(p.s)}-1440.avif" data-cat="${q(p.c)}">${pic(p, i === 0 ? '(min-width: 900px) 50vw, 100vw' : '(min-width: 900px) 25vw, 50vw')}</a></figure>`).join('') + more.replace('href="/gallery"', 'href="/gallery#' + f.toLowerCase() + '"');
    }));
  }

  // ---- Gallery page filters (hash survives reloads: /gallery#fashion)
  const gtabs = [...document.querySelectorAll('.gf')];
  if (gtabs.length) {
    const apply = f => {
      gtabs.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.f === f)));
      document.querySelectorAll('.g-item').forEach(it => { it.hidden = !(f === 'All' || it.querySelector('a.ph').dataset.cat === f); });
    };
    gtabs.forEach(b => b.addEventListener('click', () => { apply(b.dataset.f); history.replaceState(null, '', b.dataset.f === 'All' ? location.pathname : '#' + b.dataset.f.toLowerCase()); }));
    const h = decodeURIComponent(location.hash.slice(1)); const m = gtabs.find(x => x.dataset.f.toLowerCase() === h);
    if (m) apply(m.dataset.f);
  }

  // ---- Reels shelf arrows
  const track = document.querySelector('.track');
  document.querySelectorAll('.shelf-b').forEach(b => b.addEventListener('click', () => {
    track && track.scrollBy({ left: Number(b.dataset.dir) * track.clientWidth * 0.8, behavior: still ? 'auto' : 'smooth' });
  }));

  // ---- Booking: service links preselect, dates become chips, the request opens in WhatsApp
  const form = document.getElementById('bookform');
  const pickService = v => { if (!form) return; const r = [...form.querySelectorAll('input[name="service"]')].find(x => x.value.toLowerCase() === String(v).toLowerCase()); if (r) r.checked = true; };
  document.addEventListener('click', e => { const a = e.target.closest('[data-service]'); if (a) pickService(a.dataset.service); });
  if (form) {
    const q = new URLSearchParams(location.search).get('service'); if (q) pickService(q);
    // Calendar: tap days to add or take them away; past days are off
    const box = document.getElementById('datebox'), hint = document.getElementById('datehint'), count = document.getElementById('cal-count'), clr = document.querySelector('.cal-clear');
    const grid = document.querySelector('.cal-grid'), mLabel = document.querySelector('.cal-m');
    const dates = [];
    const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const fmt = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let view = new Date(today.getFullYear(), today.getMonth(), 1);
    const toggle = d => { const k = dates.indexOf(d); if (k > -1) dates.splice(k, 1); else { dates.push(d); dates.sort(); } draw(); };
    const render = () => {
      mLabel.textContent = view.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
      const first = (view.getDay() + 6) % 7, days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      let h = '';
      for (let i = 0; i < first; i++) h += '<span></span>';
      for (let d = 1; d <= days; d++) {
        const dt = new Date(view.getFullYear(), view.getMonth(), d), k = iso(dt), past = dt < today, on = dates.includes(k);
        h += `<button type="button" class="cal-d${on ? ' on' : ''}${+dt === +today ? ' today' : ''}" data-k="${k}" aria-pressed="${on}" aria-label="${fmt(k)}"${past ? ' disabled' : ''}>${d}</button>`;
      }
      grid.innerHTML = h;
      document.querySelector('.cal-nav[data-d="-1"]').disabled = view <= new Date(today.getFullYear(), today.getMonth(), 1);
    };
    const draw = () => {
      box.querySelectorAll('.chip').forEach(c => c.remove());
      hint.hidden = dates.length > 0; clr.hidden = !dates.length;
      count.textContent = dates.length ? dates.length + (dates.length === 1 ? ' date picked' : ' dates picked') : 'No dates yet';
      dates.forEach(d => {
        const c = document.createElement('span'); c.className = 'chip'; c.textContent = fmt(d);
        const x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Remove ' + fmt(d)); x.textContent = '×';
        x.onclick = () => toggle(d); c.appendChild(x); box.appendChild(c);
      });
      render();
    };
    grid.addEventListener('click', e => {
      const b = e.target.closest('.cal-d');
      if (b && !b.disabled) { const k = b.dataset.k; toggle(k); const n = grid.querySelector(`[data-k="${k}"]`); if (n) n.focus(); }
    });
    document.querySelectorAll('.cal-nav').forEach(n => n.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + Number(n.dataset.d), 1); render(); }));
    clr.addEventListener('click', () => { dates.length = 0; draw(); });
    draw();
    form.addEventListener('submit', e => {
      e.preventDefault();
      const s = form.querySelector('input[name="service"]:checked');
      const lines = ['Hi Brian, I would like to book a session.', '', 'Service: ' + (s ? s.value : ''), 'Name: ' + form.n.value];
      if (dates.length === 1) lines.push('Date: ' + fmt(dates[0]));
      if (dates.length > 1) lines.push('Dates to check (' + dates.length + '):', ...dates.map(d => '- ' + fmt(d)));
      lines.push('', form.text.value);
      window.open(form.action + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
      form.hidden = true; document.getElementById('sent').hidden = false;
    });
    document.getElementById('resetbtn').addEventListener('click', () => { form.reset(); dates.length = 0; draw(); form.hidden = false; document.getElementById('sent').hidden = true; });
  }
}
