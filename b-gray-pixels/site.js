// B Gray Pixels. Everything here is an enhancement: every page works without it.
(function () {
  var y = document.querySelector('[data-year]');
  if (y) y.textContent = new Date().getFullYear();

  // Close the mobile menu after choosing a link or pressing Escape.
  var menu = document.querySelector('.menu');
  if (menu) {
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) menu.open = false; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menu.open = false; });
  }

  // Photo viewer. Each photo is a link to its large JPG, so without this script
  // a tap simply opens the photo.
  var lb = document.querySelector('.lb');
  var photos = [].slice.call(document.querySelectorAll('a.ph'));
  if (lb && photos.length && typeof lb.showModal === 'function') {
    var img = lb.querySelector('img'), cap = lb.querySelector('.lb-cap');
    var srcEl = lb.querySelector('source'); if (srcEl) srcEl.remove();
    var at = 0, back = null;
    function big(a) {
      var t = a.querySelector('img');
      return /\.avif$/.test(t.currentSrc || '') ? a.getAttribute('data-avif') : a.href;
    }
    function show(i) {
      at = (i + photos.length) % photos.length;
      var a = photos[at], t = a.querySelector('img'), k = at, url = big(a);
      img.src = t.currentSrc || t.src;          // the small copy is already loaded: show it at once
      img.alt = t.alt;
      cap.textContent = t.alt + '  (' + (at + 1) + ' of ' + photos.length + ')';
      var L = new Image();
      L.onload = function () { if (k === at) img.src = url; };   // then swap in the sharp one
      L.src = url;
      new Image().src = big(photos[(at + 1) % photos.length]);
    }
    photos.forEach(function (a, i) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault(); back = a; show(i); lb.showModal();
      });
    });
    lb.querySelector('.lb-x').onclick = function () { lb.close(); };
    lb.querySelector('.lb-prev').onclick = function () { show(at - 1); };
    lb.querySelector('.lb-next').onclick = function () { show(at + 1); };
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') show(at + 1);
      if (e.key === 'ArrowLeft') show(at - 1);
    });
    lb.addEventListener('close', function () { if (back) back.focus(); });
    var sx = null;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
    });
  }

  // Booking form: fold the fields into one WhatsApp message. Without this
  // script the form still opens WhatsApp with the details text.
  var form = document.querySelector('.bform');
  if (form) {
    var p = new URLSearchParams(location.search).get('service');
    if (p) [].forEach.call(form.s.options, function (o) { if (o.text === p) o.selected = true; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var lines = ['Hi Brian, I would like to book a shoot.', 'Name: ' + form.n.value, 'Shoot: ' + form.s.value];
      if (form.d.value) lines.push('Date: ' + new Date(form.d.value + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }));
      lines.push('Details: ' + form.text.value);
      window.open(form.action + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
    });
  }
})();
