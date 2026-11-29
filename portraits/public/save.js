// Save-button decision logic for the guest gallery. Plain script (window.PortraitSave), require()-able from Node.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PortraitSave = api;
})(typeof self !== 'undefined' ? self : this, function () {
  // 'share': call navigator.share right now, synchronously in the tap.
  // 'preparing': file not ready yet on a share-capable device; wait, then tap again.
  // 'retry': preparing failed on a share-capable device; restart it (never fall back to download there).
  // 'download': file sharing isn't supported (desktop), or the browser refuses to share this file.
  function saveAction(file, nav, failed) {
    const canShareFiles = !!nav && typeof nav.share === 'function' && typeof nav.canShare === 'function';
    if (!canShareFiles) return 'download';
    if (file) return nav.canShare({ files: [file] }) ? 'share' : 'download';
    return failed ? 'retry' : 'preparing';
  }
  return { saveAction };
});
