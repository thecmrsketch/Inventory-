// B Gray Pixels: tab navigation + photo slots.
(function () {
  document.documentElement.classList.add('js');
  document.getElementById('yr').textContent = new Date().getFullYear();

  // ---- Tabs: each nav link opens one panel; the URL hash keeps it shareable.
  var panels = [].slice.call(document.querySelectorAll('.panel'));
  var links = [].slice.call(document.querySelectorAll('.bar nav a'));
  function open(id, focus) {
    if (!document.getElementById(id)) id = 'work';
    panels.forEach(function (p) { p.classList.toggle('is-open', p.id === id); });
    links.forEach(function (a) {
      if (a.getAttribute('href') === '#' + id) {
        a.setAttribute('aria-current', 'page');
        a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.offsetLeft - 16;
      }
      else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
    setTimeout(function () { window.scrollTo(0, 0); }, 0);  // after the browser's own anchor jump
    if (focus) {
      var h = document.querySelector('#' + id + ' h1');
      if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    }
  }
  window.addEventListener('hashchange', function () { open(location.hash.slice(1), true); });
  open(location.hash.slice(1), false);

  // ---- Photo slots.
  // Each <figure class="slot" data-src="images/NAME.jpg"> shows that file if it
  // exists. Until it does, the slot draws a gray pixel mosaic and names the
  // file it is waiting for, so adding a photo is just dropping it in /images.
  function rng(seed) {
    return function () {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function mosaic(canvas, seed, cols, ratio) {
    var rows = Math.max(2, Math.round(cols / ratio));
    canvas.width = cols; canvas.height = rows;
    var ctx = canvas.getContext('2d'), r = rng(seed);
    var a = r() * 6.28, b = r() * 6.28, fx = .6 + r() * 1.6, fy = .6 + r() * 1.6;
    var noise = rng(seed + 99);
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
      var u = x / cols, v = y / rows;
      var t = .5 + .28 * Math.sin(a + u * fx * 6.28) * Math.cos(b + v * fy * 6.28)
                 + .16 * (v - .5) + (noise() - .5) * .22;
      var g = Math.round(Math.min(1, Math.max(0, t)) * 9) / 9;   // 10 gray steps
      var c = Math.round(70 + g * 150);
      ctx.fillStyle = 'rgb(' + c + ',' + c + ',' + c + ')';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  [].forEach.call(document.querySelectorAll('.slot'), function (slot, i) {
    var src = slot.getAttribute('data-src');
    var img = new Image();
    img.alt = '';
    img.loading = 'lazy';
    img.onerror = function () {
      img.remove();
      var c = document.createElement('canvas');
      c.setAttribute('aria-hidden', 'true');
      var cap = document.createElement('figcaption');
      cap.textContent = 'Add ' + src;
      slot.appendChild(c); slot.appendChild(cap);
      var seed = 7 + i * 131;
      function draw(cols) {
        var w = slot.clientWidth || 4, h = slot.clientHeight || 5;
        mosaic(c, seed, cols, w / h);
      }
      var full = slot.hasAttribute('data-resolve') ? 30 : 12;
      if (slot.hasAttribute('data-resolve') && !still) {
        // The one moment of motion: the hero resolves from coarse to fine.
        var steps = [3, 5, 9, 16, full], n = 0;
        (function tick() { draw(steps[n++]); if (n < steps.length) setTimeout(tick, 170); })();
      } else draw(full);
      window.addEventListener('hashchange', function () { setTimeout(function () { draw(full); }, 0); });
    };
    img.src = src;
    slot.appendChild(img);
  });
})();
