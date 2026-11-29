const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { execFile } = require('node:child_process');
const { openLedger } = require('./ledger');
const { createClient, FatalError } = require('./client');
const { resizeForUpload } = require('./resize');
const { createEngine } = require('./engine');

const DEFAULT_PORT = 4747;

function defaultConfigDir() {
  return process.platform === 'darwin'
    ? path.join(os.homedir(), 'Library', 'Application Support', 'Portrait Uploader')
    : path.join(os.homedir(), '.portrait-uploader');
}

// The admin page produces: base64url of {"server":"https://...","slug":"...","token":"..."}
function parseSetupCode(code) {
  const text = String(code || '').replace(/\s+/g, '');
  if (!text) throw new Error('Please paste the setup code from the admin page.');
  let obj;
  try {
    obj = JSON.parse(Buffer.from(text, 'base64url').toString('utf8'));
  } catch {
    throw new Error('That setup code does not look right. Copy it again from the admin page, all of it.');
  }
  if (!obj || typeof obj !== 'object') throw new Error('That setup code does not look right. Copy it again from the admin page, all of it.');
  let url;
  try { url = new URL(obj.server); } catch { url = null; }
  if (!url || !/^https?:$/.test(url.protocol)) throw new Error('The setup code has no valid website address in it. Make a new one in the admin page.');
  if (typeof obj.slug !== 'string' || !/^[A-Za-z0-9_-]+$/.test(obj.slug)) throw new Error('The setup code is missing the gallery name. Make a new one in the admin page.');
  if (typeof obj.token !== 'string' || !obj.token) throw new Error('The setup code is missing its password. Make a new one in the admin page.');
  return { server: String(obj.server).replace(/\/+$/, ''), slug: obj.slug, token: obj.token };
}

function cleanFolder(input) {
  let f = String(input || '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  if (f === '~' || f.startsWith('~/')) f = path.join(os.homedir(), f.slice(1));
  return f;
}
const isDir = (f) => { try { return fs.statSync(f).isDirectory(); } catch { return false; } };

function readConfig(file) {
  try {
    const c = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { server: c.server || '', slug: c.slug || '', token: c.token || '', folder: c.folder || '' };
  } catch {
    return null;
  }
}

async function startUploader({ configDir = defaultConfigDir(), port = DEFAULT_PORT, client: injectedClient, openBrowser, scanIntervalMs = 2000 } = {}) {
  const configFile = path.join(configDir, 'config.json');
  fs.mkdirSync(configDir, { recursive: true });
  let config = readConfig(configFile);
  if (!config) {
    config = { server: '', slug: '', token: '', folder: '' };
    fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
  }

  let engine = null;
  let client = null;
  let scanError = null; // {message, at}: last time the engine could not read the folder
  const scanErrorMs = Math.max(2 * scanIntervalMs, 1000) + 500;
  let scanErrorTimer = null;
  let setupProblem = false; // last server call said the setup code is wrong (401/404)
  const sseClients = new Set();

  // Wrap the client so we can tell "setup code is wrong" apart from ordinary file errors.
  function watch(inner) {
    const wrap = (fn) => async (...a) => {
      try {
        const r = await fn(...a);
        if (setupProblem) { setupProblem = false; broadcast(); }
        return r;
      } catch (e) {
        if (e instanceof FatalError && /HTTP (401|404)/.test(e.message) && !setupProblem) { setupProblem = true; broadcast(); }
        throw e;
      }
    };
    return { upload: wrap(inner.upload), hide: wrap(inner.hide), unhide: wrap(inner.unhide), last: wrap(inner.last) };
  }

  function stopEngine() {
    if (engine) { engine.stop(); engine.removeAllListeners(); }
    engine = null;
  }

  function restartEngine() {
    stopEngine();
    setupProblem = false;
    scanError = null;
    clearTimeout(scanErrorTimer);
    client = null;
    const hasServer = config.server && config.slug && config.token;
    if (!injectedClient && !hasServer) return;
    client = watch(injectedClient || createClient({ server: config.server, slug: config.slug, token: config.token }));
    if (!config.folder || !isDir(config.folder)) return;
    const ledger = openLedger(path.join(configDir, `ledger-${config.slug || 'event'}.json`));
    engine = createEngine({ dir: config.folder, ledger, client, resize: resizeForUpload, scanIntervalMs });
    engine.on('change', broadcast);
    engine.on('error-scan', (e) => { 
      scanError = { message: e && e.message, at: Date.now() };
      clearTimeout(scanErrorTimer);
      scanErrorTimer = setTimeout(broadcast, scanErrorMs + 50); // re-send once the banner has expired
      scanErrorTimer.unref();
      broadcast();
    });
    engine.start();
  }

  function snapshot() {
    const s = engine ? engine.state() : { online: true, queued: 0, uploaded: 0, recent: [] };
    const hasServer = !!(config.server && config.slug && config.token) || !!injectedClient;
    const folderOk = !!config.folder && isDir(config.folder);
    const failed = s.recent.filter((r) => r.status === 'error');
    let status;
    if (!hasServer) status = { kind: 'setup-needed', title: 'Not set up yet', detail: 'Paste the setup code from the admin page below.' };
    else if (setupProblem) status = { kind: 'setup-problem', title: 'Setup problem — check the setup code', detail: 'The gallery did not accept this laptop. Paste a fresh setup code from the admin page. Photos will be sent again automatically.' };
    else if (!config.folder) status = { kind: 'setup-needed', title: 'Choose the folder to watch', detail: 'Type or paste the folder Evoto exports into.' };
    else if (!folderOk) status = { kind: 'folder-missing', title: 'Cannot find the export folder', detail: `The folder ${config.folder} is missing. Check the spelling, or that the drive is plugged in.` };
    else if (!s.online) status = { kind: 'offline', title: 'Offline — will upload when back', detail: 'No internet right now. Photos are kept safe and will upload by themselves.' };
    else if (failed.length) {
      const names = failed.slice(0, 3).map((r) => r.name).join(', ') + (failed.length > 3 ? ` and ${failed.length - 3} more` : '');
      status = { kind: 'file-error', title: `${failed.length} photo${failed.length === 1 ? '' : 's'} could not upload: ${names}`, detail: 'The gallery did not accept these files. Export them again from Evoto (as normal JPEG files) and they will be sent.' };
    }
    else if (scanError && Date.now() - scanError.at < scanErrorMs) status = { kind: 'folder-unreadable', title: "Can't read the export folder", detail: `The uploader could not look inside ${config.folder}. Check that the folder and its drive are still available and that the Mac allows access to it.` };
    else if (s.queued > 0) status = { kind: 'uploading', title: 'Online · uploading', detail: '' };
    else status = { kind: 'ready', title: 'Online · all uploaded', detail: '' };
    const galleryUrl = config.server && config.slug ? `${config.server}/g/${config.slug}` : '';
    return {
      status,
      folder: config.folder,
      server: config.server,
      slug: config.slug,
      hasToken: !!config.token,
      galleryUrl,
      signUrl: galleryUrl ? `${galleryUrl}/sign` : '',
      online: s.online, queued: s.queued, uploaded: s.uploaded,
      recent: s.recent.slice(0, 12).map((r) => ({ name: r.name, status: r.status, at: r.at })),
    };
  }

  function broadcast() {
    if (!sseClients.size) return;
    const data = `data: ${JSON.stringify(snapshot())}\n\n`;
    for (const res of sseClients) res.write(data);
  }

  const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  const readBody = (req) => new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 20000) { reject(new Error('too big')); req.destroy(); } });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
  const readJson = async (req) => { try { return JSON.parse((await readBody(req)) || '{}'); } catch { return null; } };

  const page = fs.readFileSync(path.join(__dirname, 'status.html'));

  const server = http.createServer(async (req, res) => {
    try {
      // Only this laptop's own browser page may talk to us (blocks other websites poking at localhost).
      const host = String(req.headers.host || '').replace(/:\d+$/, '');
      if (host !== '127.0.0.1' && host !== 'localhost') return send(res, 403, { error: 'forbidden' });
      if (req.method === 'POST' && req.headers.origin) {
        let oh = '';
        try { oh = new URL(req.headers.origin).hostname; } catch { /* leave empty */ }
        if (oh !== '127.0.0.1' && oh !== 'localhost') return send(res, 403, { error: 'forbidden' });
      }
      const url = new URL(req.url, 'http://127.0.0.1');
      if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(page);
      }
      if (req.method === 'GET' && url.pathname === '/state') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return undefined;
      }
      if (req.method === 'POST' && url.pathname === '/hide-last') {
        if (!client) return send(res, 200, { ok: false, message: 'This laptop is not set up yet.' });
        try {
          const last = await client.last();
          if (!last) return send(res, 200, { ok: false, message: 'There is no photo in the gallery to hide yet.' });
          await client.hide(last.id);
          return send(res, 200, { ok: true, message: 'Hidden. The last photo is gone from the gallery.' });
        } catch (e) {
          const msg = e instanceof FatalError && /HTTP (401|404)/.test(e.message)
            ? 'The gallery did not accept the setup code. Check the setup code first.'
            : 'Could not reach the gallery. Check the internet and try again.';
          return send(res, 200, { ok: false, message: msg });
        }
      }
      if (req.method === 'POST' && url.pathname === '/config') {
        const body = await readJson(req);
        if (!body) return send(res, 400, { ok: false, message: 'Something went wrong. Reload the page and try again.' });
        const next = { ...config };
        try {
          if (body.setupCode && String(body.setupCode).trim()) Object.assign(next, parseSetupCode(body.setupCode));
          if (body.folder !== undefined && String(body.folder).trim()) {
            const f = cleanFolder(body.folder);
            if (!isDir(f)) throw new Error(`I cannot find a folder at "${f}". Check the spelling, or copy the folder's path from Finder (right-click the folder, hold Option, choose \"Copy ... as Pathname\").`);
            next.folder = f;
          }
        } catch (e) {
          return send(res, 400, { ok: false, message: e.message });
        }
        config = next;
        fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
        restartEngine();
        broadcast();
        return send(res, 200, { ok: true, message: 'Saved.' });
      }
      return send(res, 404, { error: 'not found' });
    } catch (e) {
      return send(res, 500, { error: 'server error' });
    }
  });

  restartEngine();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  const heartbeat = setInterval(broadcast, 3000);
  heartbeat.unref();
  const actualPort = server.address().port;
  const url = `http://127.0.0.1:${actualPort}`;
  if (openBrowser) openBrowser(url);

  return {
    url, port: actualPort, configDir,
    get engine() { return engine; },
    async close() {
      clearInterval(heartbeat);
      clearTimeout(scanErrorTimer);
      stopEngine();
      for (const r of sseClients) r.end();
      sseClients.clear();
      await new Promise((r) => { server.close(r); server.closeAllConnections(); });
    },
  };
}

module.exports = { startUploader, parseSetupCode };

if (require.main === module) {
  const openMac = process.platform === 'darwin' ? (u) => execFile('open', [u], () => {}) : undefined;
  startUploader({ openBrowser: openMac, port: DEFAULT_PORT })
    .then((app) => console.log(`Portrait Uploader is running. Status page: ${app.url}\nLeave this window open during the wedding.`))
    .catch((e) => {
      if (e.code === 'EADDRINUSE') {
        console.log(`The uploader is already running. Opening its status page at http://127.0.0.1:${DEFAULT_PORT}`);
        if (openMac) openMac(`http://127.0.0.1:${DEFAULT_PORT}`);
      } else {
        console.error('Could not start the uploader:', e.message);
        process.exit(1);
      }
    });
}
