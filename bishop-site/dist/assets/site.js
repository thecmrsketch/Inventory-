// Small enhancements: reveal content as it scrolls into view, and mark the header once the page has scrolled.
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var header = document.querySelector('.site-header');
  function onScroll() { if (header) header.classList.toggle('scrolled', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if (reduce || !('IntersectionObserver' in window)) return;
  root.classList.add('js');
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  var sel = '.tile, .section h2, .card-row > li, .quotes > li, .events-list > li, .people > li, .book-grid > li, .gallery > li, .era, .kit article, .poster, .feature';
  window.revealScan = function () { document.querySelectorAll(sel).forEach(function (el) { if (!el.classList.contains('in')) { el.classList.add('reveal'); io.observe(el); } }); };
  window.revealScan();
})();
