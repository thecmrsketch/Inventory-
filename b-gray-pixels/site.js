// B Gray Pixels. Enhancements only: every page reads, links and books without this file.
{
  const doc = document.documentElement;
  doc.classList.remove('no-js');
  const yr = document.querySelector('[data-year]'); if (yr) yr.textContent = new Date().getFullYear();

  // Mobile menu closes after a choice or Escape.
  const mnav = document.querySelector('.mnav');
  if (mnav) {
    mnav.addEventListener('toggle', () => { doc.style.overflow = mnav.open ? 'hidden' : ''; });
    mnav.addEventListener('click', e => { if (e.target.closest('a')) mnav.open = false; });
    addEventListener('keydown', e => { if (e.key === 'Escape') mnav.open = false; });
    addEventListener('resize', () => { if (innerWidth > 980) mnav.open = false; });
  }

  // Shoot index follows the shoot in view.
  const ixLinks = [...document.querySelectorAll('.ix a[data-k]')];
  if (ixLinks.length && 'IntersectionObserver' in window) {
    const seen = new Map();
    const io = new IntersectionObserver(es => {
      es.forEach(en => seen.set(en.target.dataset.k, en.isIntersecting ? en.intersectionRatio : 0));
      let best = null, r = 0; seen.forEach((v, k) => { if (v > r) { r = v; best = k; } });
      if (best) ixLinks.forEach(a => a.classList.toggle('on', a.dataset.k === best));
    }, { threshold: [0, .15, .3, .5, .7], rootMargin: '-20% 0px -30% 0px' });
    document.querySelectorAll('.shoot').forEach(s => io.observe(s));
  }

  // Photo viewer. Each photo is a link to the large file, so without this a tap still opens it.
  const lb = document.getElementById('lb');
  if (lb) {
    const img = document.getElementById('lbimg'), alt = document.getElementById('lbalt'), count = document.getElementById('lbcount');
    let list = [], at = 0, back = null;
    const big = a => { const t = a.querySelector('img'); return /\.avif$/.test(t.currentSrc || '') ? a.dataset.avif : a.href; };
    const show = i => {
      at = (i + list.length) % list.length;
      const a = list[at], t = a.querySelector('img'), k = at, url = big(a);
      img.src = t.currentSrc || t.src; img.alt = t.alt; alt.textContent = t.alt;
      count.textContent = 'Frame ' + (at + 1) + ' of ' + list.length;
      const L = new Image(); L.onload = () => { if (k === at) img.src = url; }; L.src = url;
      new Image().src = big(list[(at + 1) % list.length]);
    };
    const close = () => { lb.hidden = true; doc.style.overflow = ''; img.removeAttribute('src'); if (back) back.focus(); };
    document.addEventListener('click', e => {
      const a = e.target.closest('a.ph');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      const scope = a.closest('.shoot-prints, .cs, .intro-print, .about-print') || document;
      list = [...scope.querySelectorAll('a.ph')];
      back = a; show(list.indexOf(a)); lb.hidden = false; doc.style.overflow = 'hidden';
      document.getElementById('lbclose').focus();
    });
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

  // Booking: preselect from ?service=, dates become chips, the request opens in WhatsApp.
  const form = document.getElementById('bookform');
  if (form) {
    const want = new URLSearchParams(location.search).get('service');
    if (want) { const r = [...form.querySelectorAll('input[name="service"]')].find(x => x.value.toLowerCase() === want.toLowerCase()); if (r) r.checked = true; }
    const dp = document.getElementById('datepick'), box = document.getElementById('datebox'), hint = document.getElementById('datehint'), dates = [];
    const fmt = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    const draw = () => {
      box.querySelectorAll('.chip').forEach(c => c.remove()); hint.hidden = dates.length > 0;
      dates.forEach(d => { const c = document.createElement('span'); c.className = 'chip'; c.textContent = fmt(d);
        const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Remove ' + fmt(d));
        x.onclick = () => { dates.splice(dates.indexOf(d), 1); draw(); }; c.appendChild(x); box.appendChild(c); });
    };
    dp.min = new Date().toISOString().slice(0, 10);
    dp.addEventListener('change', () => { if (dp.value && !dates.includes(dp.value)) { dates.push(dp.value); dates.sort(); draw(); } dp.value = ''; });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const s = form.querySelector('input[name="service"]:checked');
      const lines = ['Hi Brian, I would like to book a shoot.', '', 'Shoot: ' + (s ? s.value : ''), 'Name: ' + form.n.value];
      if (dates.length) lines.push('Dates: ' + dates.map(fmt).join(', '));
      lines.push('', form.text.value);
      window.open(form.action + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
      form.hidden = true; document.getElementById('sent').hidden = false;
    });
    document.getElementById('resetbtn').addEventListener('click', () => { form.reset(); dates.length = 0; draw(); form.hidden = false; document.getElementById('sent').hidden = true; });
  }
}
