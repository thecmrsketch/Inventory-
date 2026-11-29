// Save-button decision logic for the guest gallery. Plain script (window.PortraitSave), require()-able from Node.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PortraitSave = api;
})(typeof self !== 'undefined' ? self : this, function () {
  // 'share': call navigator.share right now, synchronously in the tap.
  // 'preparing': the file isn't ready yet on a device that can share files; wait, then tap again.
  // 'download': no file sharing (desktop), or the file could not be prepared (`failed`).
  function saveAction(file, nav, failed) {
    const canShareFiles = !!nav && typeof nav.share === 'function' && typeof nav.canShare === 'function';
    if (!canShareFiles || failed) return 'download';
    if (!file) return 'preparing';
    return nav.canShare({ files: [file] }) ? 'share' : 'download';
  }
  return { saveAction };
});
