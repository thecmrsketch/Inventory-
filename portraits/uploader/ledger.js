const fs = require('node:fs');
const path = require('node:path');

// name -> {hash, photoId}. Persisted atomically (temp file + rename).
function openLedger(file) {
  let data = {};
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8')) || {};
  } catch (e) {
    if (e.code !== 'ENOENT') {
      // Corrupt ledger: keep it aside and start over (the server dedupes re-uploads).
      try { fs.renameSync(file, `${file}.corrupt-${Date.now()}`); } catch { /* ignore */ }
    }
    data = {};
  }
  function persist() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, file);
  }
  return {
    get: (name) => data[name],
    set(name, rec) { data[name] = rec; persist(); },
    all: () => ({ ...data }),
  };
}

module.exports = { openLedger };
