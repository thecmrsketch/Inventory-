// Live-update helpers for the guest gallery. Runs in the browser as a plain script
// (window.PortraitLive) and is require()-able from Node tests.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PortraitLive = api;
})(typeof self !== 'undefined' ? self : this, function () {
  // Dedupe by id (higher version wins), newest first (id desc). Returns a new array.
  function mergePhotos(current, incoming) {
    const byId = new Map();
    for (const p of [...current, ...incoming]) {
      const have = byId.get(p.id);
      if (!have || p.version > have.version) byId.set(p.id, p);
    }
    return [...byId.values()].sort((a, b) => b.id - a.id);
  }

  function removePhoto(list, id) {
    return list.filter((p) => p.id !== id);
  }

  // SSE with a polling fallback. onResync(list) fires after every (re)open and every 10s poll,
  // so photos missed while the phone slept are picked up. Returns a function that stops everything.
  function connectLive(slug, { onPhoto, onHide, onResync }) {
    const base = `/g/${encodeURIComponent(slug)}`;
    let stopped = false;
    let source = null;

    async function resync() {
      try {
        const res = await fetch(`${base}/photos.json`, { cache: 'no-store' });
        if (!res.ok) return;
        const list = await res.json();
        if (!stopped) onResync(list);
      } catch (e) { /* offline: the next poll retries */ }
    }

    if (typeof EventSource === 'function') {
      source = new EventSource(`${base}/events`);
      source.addEventListener('open', resync);
      source.addEventListener('photo', (e) => { try { onPhoto(JSON.parse(e.data)); } catch (err) { /* ignore bad frame */ } });
      source.addEventListener('hide', (e) => { try { onHide(JSON.parse(e.data).id); } catch (err) { /* ignore bad frame */ } });
    }
    const timer = setInterval(resync, 10000);
    resync(); // don't wait for the stream to open (or the first poll) to show the first list

    return function stop() {
      stopped = true;
      clearInterval(timer);
      if (source) source.close();
    };
  }

  return { mergePhotos, removePhoto, connectLive };
});
