// Reception TV slideshow: two portraits at a time, advancing every 6s with a crossfade.
// Keeps cycling whatever is loaded when offline; connectLive catches up on reconnect.
(function () {
  const { mergePhotos, removePhoto, connectLive } = window.PortraitLive;
  const stage = document.getElementById('stage');
  const imgs = [document.getElementById('img-a'), document.getElementById('img-b')];
  const empty = document.getElementById('empty');
  const countEl = document.getElementById('count');
  const INTERVAL = 6000;
  const FADE = 1200;

  let photos = [];
  let pos = 0;            // index of the left portrait of the pair on screen
  let jumpToNewest = false;
  let started = false;

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const preload = (src) => new Promise((resolve) => {
    const im = new Image();
    im.onload = im.onerror = () => resolve();
    im.src = src;
  });

  function renderCount() {
    const n = photos.length;
    countEl.textContent = n ? `${n} ${n === 1 ? 'portrait' : 'portraits'} so far` : '';
    empty.hidden = n > 0;
  }

  function pair() {
    const n = photos.length;
    if (!n) return [];
    if (pos >= n) pos = 0;
    return n === 1 ? [photos[0]] : [photos[pos], photos[(pos + 1) % n]];
  }

  // Fade out, swap once the new images are decoded, fade in. Runs to completion before the next tick.
  async function show() {
    const items = pair();
    if (!items.length) { imgs.forEach((im) => { im.hidden = true; }); return; }
    await Promise.all(items.map((p) => preload(p.full)));
    const showing = !imgs[0].hidden;
    if (showing) { stage.classList.add('fade'); await wait(FADE); }
    imgs.forEach((im, i) => {
      if (items[i]) { im.src = items[i].full; im.hidden = false; } else { im.hidden = true; }
    });
    stage.classList.remove('fade');
    if (showing) await wait(FADE);
  }

  // Advance by a pair, or go to the newest pair if a photo arrived since the last tick.
  async function tick() {
    const n = photos.length;
    if (jumpToNewest) { pos = 0; jumpToNewest = false; }
    else if (n) pos = (pos + 2) % n;
    await show();
    setTimeout(tick, INTERVAL);
  }

  // The first pair appears as soon as the first list arrives; until then the empty state shows.
  async function start() {
    await show();
    setTimeout(tick, INTERVAL);
  }

  function apply(next) {
    const newestBefore = photos.length ? photos[0].id : 0;
    photos = next;
    if (photos.length && photos[0].id > newestBefore && newestBefore !== 0) jumpToNewest = true;
    renderCount();
    if (!started && photos.length) { started = true; start(); }
  }

  connectLive(document.body.dataset.slug, {
    onPhoto: (p) => apply(mergePhotos(photos, [p])),
    onHide: (id) => apply(removePhoto(photos, id)),
    // The server list is authoritative (it omits hidden photos).
    onResync: (list) => apply(mergePhotos([], list)),
  });

})();
