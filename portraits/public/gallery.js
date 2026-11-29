// Guest gallery: renders the grid, applies live updates, and handles the viewer and saving.
(function () {
  const { mergePhotos, removePhoto, connectLive } = window.PortraitLive;
  const slug = document.body.dataset.slug;
  const grid = document.getElementById('grid');
  const count = document.getElementById('g-count');
  const lb = document.getElementById('lb');
  const lbImg = document.getElementById('lb-img');
  const lbFrame = document.getElementById('lb-frame');
  const toast = document.getElementById('toast');

  let photos = [];
  let loaded = false;            // false until the first list arrives; those photos are not "New"
  const fresh = new Set();       // ids that arrived while the page was open and haven't been opened yet
  const tiles = new Map();       // id -> { el, version }
  let openId = null;
  let toastTimer = null;

  const fileName = (p) => `portrait-${String(p.id).padStart(4, '0')}.jpg`;

  function makeTile(p) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'tile' + (loaded ? ' enter' : '');
    el.setAttribute('aria-label', 'Open portrait ' + p.id);
    const img = new Image();
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = p.thumb;
    el.appendChild(img);
    el.addEventListener('click', () => openViewer(p.id));
    return { el, img, version: p.version };
  }

  function render() {
    const wanted = new Set(photos.map((p) => p.id));
    for (const [id, t] of tiles) if (!wanted.has(id)) { t.el.remove(); tiles.delete(id); }
    let prev = null;
    for (const p of photos) {
      let t = tiles.get(p.id);
      if (!t) { t = makeTile(p); tiles.set(p.id, t); }
      else if (t.version !== p.version) { t.img.src = p.thumb; t.version = p.version; }
      const badge = t.el.querySelector('.new');
      if (fresh.has(p.id) && !badge) {
        const b = document.createElement('span');
        b.className = 'new'; b.textContent = 'New';
        t.el.appendChild(b);
      } else if (!fresh.has(p.id) && badge) badge.remove();
      const want = prev ? prev.nextSibling : grid.firstChild;
      if (t.el !== want) grid.insertBefore(t.el, want);
      prev = t.el;
    }
    count.textContent = photos.length + (photos.length === 1 ? ' portrait' : ' portraits');
    if (openId !== null) {
      const p = photos.find((x) => x.id === openId);
      if (!p) closeViewer();
      else if (lbImg.getAttribute('src') !== p.full) lbImg.src = p.full;
    }
  }

  // Anything not already shown, once the first list is in, gets the "New" badge.
  function markFresh(list) {
    if (!loaded) return;
    const known = new Set(photos.map((p) => p.id));
    for (const p of list) if (!known.has(p.id)) fresh.add(p.id);
  }

  function showToast(msg) {
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 2800);
  }

  function openViewer(id) {
    const p = photos.find((x) => x.id === id);
    if (!p) return;
    openId = id;
    fresh.delete(id);
    lbImg.src = p.full;
    lbFrame.textContent = fileName(p);
    toast.hidden = true;
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    document.getElementById('lb-save').focus();
    render();
  }

  function closeViewer() {
    openId = null;
    lb.hidden = true;
    document.body.style.overflow = '';
  }

  async function save() {
    const p = photos.find((x) => x.id === openId);
    if (!p) return;
    const name = fileName(p);
    try {
      const res = await fetch(p.full);
      if (!res.ok) throw new Error('fetch failed');
      const file = new File([await res.blob()], name, { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return; // guest dismissed the share sheet
    }
    const a = document.createElement('a');
    a.href = p.full;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('Saved to your downloads.');
  }

  document.getElementById('lb-close').addEventListener('click', closeViewer);
  document.getElementById('lb-save').addEventListener('click', save);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openId !== null) closeViewer(); });

  connectLive(slug, {
    onPhoto(p) { markFresh([p]); photos = mergePhotos(photos, [p]); render(); },
    onHide(id) { fresh.delete(id); photos = removePhoto(photos, id); render(); },
    onResync(list) {
      markFresh(list);
      // The server list is authoritative for visibility: drop anything it no longer returns.
      const ids = new Set(list.map((p) => p.id));
      photos = mergePhotos(photos.filter((p) => ids.has(p.id)), list);
      render();
      loaded = true;
    },
  });
})();
