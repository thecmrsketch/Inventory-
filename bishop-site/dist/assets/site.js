// Header behaviour: a background once the page has scrolled, and the phone menu.
(function () {
  document.documentElement.classList.add('js');
  var header = document.querySelector('.site-header');
  if (!header) return;
  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  var toggle = header.querySelector('.menu-toggle');
  function setOpen(open) {
    header.classList.toggle('open', open);
    document.documentElement.classList.toggle('menu-open', open);
    if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (toggle) toggle.addEventListener('click', function () { setOpen(!header.classList.contains('open')); });
  header.addEventListener('click', function (e) { if (e.target.closest('nav a, .wordmark')) setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
})();
