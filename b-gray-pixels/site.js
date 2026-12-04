// B Gray Pixels. Enhancements only: every page reads and navigates without this file.
(function () {
  var doc = document.documentElement;
  doc.classList.remove('no-js');
  var y = document.querySelector('[data-year]');
  if (y) y.textContent = new Date().getFullYear();
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Header gains a hairline once the page scrolls.
  var hdr = document.querySelector('.hdr');
  function onScroll() { if (hdr) hdr.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Mobile menu: close on link, Escape, or when the screen widens.
  var mnav = document.querySelector('.mnav');
  if (mnav) {
    mnav.addEventListener('toggle', function () { doc.style.overflow = mnav.open ? 'hidden' : ''; });
    mnav.addEventListener('click', function (e) { if (e.target.closest('a')) mnav.open = false; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') mnav.open = false; });
    window.addEventListener('resize', function () { if (window.innerWidth > 960) mnav.open = false; });
  }

  // Home slideshow: one frame, stepping through his work every few seconds.
  var slides = [].slice.call(document.querySelectorAll('.slide'));
  if (slides.length > 1) {
    var cap = document.querySelector('.slide-cap'), num = document.querySelector('.slide-n b'), cur = 0, timer;
    slides.forEach(function (s) { var i = s.querySelector('img'); i.loading = 'eager'; });
    function go(n) {
      slides[cur].classList.remove('on');
      cur = (n + slides.length) % slides.length;
      slides[cur].classList.add('on');
      if (cap) cap.textContent = slides[cur].getAttribute('data-cap');
      if (num) num.textContent = ('0' + (cur + 1)).slice(-2);
    }
    function start() { if (!still) timer = setInterval(function () { go(cur + 1); }, 5000); }
    function stop() { clearInterval(timer); }
    var box = document.querySelector('.slides');
    box.addEventListener('mouseenter', stop); box.addEventListener('mouseleave', start);
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    start();
  }

  // Photography filter.
  var chips = [].slice.call(document.querySelectorAll('.chip'));
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var f = c.getAttribute('data-f');
      chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      [].forEach.call(document.querySelectorAll('.masonry .ph'), function (p) {
        p.hidden = !(f === 'All' || p.getAttribute('data-cat') === f);
      });
    });
  });

  // Photo viewer. Each photo is a link to the large file, so without this a tap opens it directly.
  var lb = document.querySelector('.lb');
  var all = [].slice.call(document.querySelectorAll('a.ph'));
  if (lb && all.length) {
    var img = lb.querySelector('img'), fc = lb.querySelector('figcaption'), count = lb.querySelector('.lb-count');
    var list = all, at = 0, back = null;
    function big(a) {
      var t = a.querySelector('img');
      return /\.avif$/.test(t.currentSrc || '') ? a.getAttribute('data-avif') : a.href;
    }
    function show(i) {
      at = (i + list.length) % list.length;
      var a = list[at], t = a.querySelector('img'), k = at, url = big(a);
      img.src = t.currentSrc || t.src;                 // small copy, already loaded: instant
      img.alt = t.alt; fc.textContent = t.alt;
      count.textContent = (at + 1) + ' / ' + list.length;
      var L = new Image(); L.onload = function () { if (k === at) img.src = url; }; L.src = url;   // then the sharp one
      new Image().src = big(list[(at + 1) % list.length]);
    }
    function open(a) {
      list = all.filter(function (x) { return !x.hidden; });
      back = a; show(list.indexOf(a));
      lb.hidden = false; doc.style.overflow = 'hidden';
      requestAnimationFrame(function () { lb.classList.add('show'); });
      lb.querySelector('.lb-x').focus();
    }
    function close() {
      lb.classList.remove('show'); doc.style.overflow = '';
      setTimeout(function () { lb.hidden = true; img.removeAttribute('src'); }, still ? 0 : 250);
      if (back) back.focus();
    }
    all.forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault(); open(a);
      });
    });
    lb.querySelector('.lb-x').addEventListener('click', close);
    lb.querySelector('.lb-prev').addEventListener('click', function () { show(at - 1); });
    lb.querySelector('.lb-next').addEventListener('click', function () { show(at + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('lb-fig')) close(); });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(at + 1);
      if (e.key === 'ArrowLeft') show(at - 1);
      if (e.key === 'Tab') {   // keep focus inside the viewer
        var f = [].slice.call(lb.querySelectorAll('button')), i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    var sx = null;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
    });
  }

  // Booking: fold the answers into one WhatsApp message. Without this the
  // form still opens WhatsApp with the text box filled in.
  var form = document.querySelector('.bform');
  if (form) {
    var want = new URLSearchParams(location.search).get('service');
    if (want) [].forEach.call(form.querySelectorAll('input[name="s"]'), function (r) {
      if (r.value.toLowerCase() === want.toLowerCase() || (want === 'Studio time' && r.value === 'Studio time')) r.checked = true;
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var s = form.querySelector('input[name="s"]:checked');
      var lines = ['Hi Brian, I would like to book a shoot.', 'Name: ' + form.n.value, 'Shoot: ' + (s ? s.value : '')];
      if (form.d.value) lines.push('Date: ' + new Date(form.d.value + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }));
      lines.push('', form.text.value);
      window.open(form.action + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
    });
  }
})();
