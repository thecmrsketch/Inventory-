const EventEmitter = require('node:events');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { scanReady } = require('./scan');
const { RetryableError, FatalError } = require('./client');

const BACKOFF_START_MS = 2000;
const BACKOFF_MAX_MS = 60000;
const RECENT_MAX = 50;
const realSleep = (ms) => new Promise((r) => setTimeout(r, ms));

function createEngine({ dir, ledger, client, resize, scanIntervalMs = 2000, now = Date.now, sleep = realSleep, timers = { setInterval, clearInterval } }) {
  const emitter = new EventEmitter();
  const queue = [];            // file names, arrival order, no duplicates
  const sigs = new Map();      // name -> "size:mtime" already handled or queued
  const recent = new Map();    // name -> {name, status, photoId, at}
  let snapshot = new Map();
  let online = true;
  let timer = null;
  let stopped = false; // set by stop(); pumping halts until start()
  let pumping = null;
  let scanning = null;
  let uploading = null;
  const dirty = new Set();     // names that changed again while uploading

  const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

  function setRecent(name, status, photoId) {
    const prev = recent.get(name);
    recent.delete(name);
    recent.set(name, { name, status, photoId: photoId ?? prev?.photoId, at: now() });
    while (recent.size > RECENT_MAX) recent.delete(recent.keys().next().value);
    emitter.emit('change');
  }

  function state() {
    return {
      online,
      queued: queue.length, // includes the file currently uploading
      uploaded: Object.keys(ledger.all()).length,
      recent: [...recent.values()].reverse(),
    };
  }

  async function scanOnce() {
    const { ready, snapshot: next } = await scanReady(dir, snapshot, { now });
    snapshot = next;
    for (const name of ready) {
      const s = next.get(name);
      const sig = `${s.size}:${s.mtimeMs}`;
      if (sigs.get(name) === sig) continue;
      let buf;
      try { buf = await fs.readFile(path.join(dir, name)); } catch { continue; }
      sigs.set(name, sig);
      const rec = ledger.get(name);
      if (rec && rec.hash === sha(buf)) continue; // already uploaded
      if (uploading === name) { dirty.add(name); continue; } // re-run after the in-flight upload
      if (!queue.includes(name)) queue.push(name); // latest content is read at upload time
      setRecent(name, 'waiting');
    }
    pump();
  }

  function scan() {
    if (!scanning) scanning = scanOnce().finally(() => { scanning = null; });
    return scanning;
  }

  async function uploadOne(name) {
    let buf;
    try { buf = await fs.readFile(path.join(dir, name)); } catch { return 'done'; }
    if (buf.length < 4 || buf[buf.length - 2] !== 0xff || buf[buf.length - 1] !== 0xd9) {
      sigs.delete(name); // rewritten mid-flight: let a later scan re-qualify it
      return 'done';
    }
    const hash = sha(buf); // hash of the original, the bytes this upload is based on
    const rec = ledger.get(name);
    if (rec && rec.hash === hash) return 'done';
    setRecent(name, 'uploading');
    try {
      const body = await resize(buf);
      const res = await client.upload(name, body);
      ledger.set(name, { hash, photoId: res.photo?.id });
      setRecent(name, 'in-gallery', res.photo?.id);
      return 'done';
    } catch (e) {
      if (e instanceof FatalError) { setRecent(name, 'error'); return 'done'; }
      if (e instanceof RetryableError) { setRecent(name, 'waiting'); return 'retry'; }
      setRecent(name, 'error'); // unexpected (e.g. unreadable image): don't loop forever
      return 'done';
    }
  }

  function pump() {
    if (!pumping) {
      pumping = (async () => {
        let delay = BACKOFF_START_MS;
        while (!stopped && queue.length) {
          const name = queue[0];
          uploading = name;
          const outcome = await uploadOne(name);
          uploading = null;
          if (outcome === 'retry') {
            if (online) { online = false; emitter.emit('change'); }
            await sleep(delay);
            delay = Math.min(delay * 2, BACKOFF_MAX_MS);
            continue;
          }
          queue.shift();
          if (dirty.delete(name)) { queue.push(name); setRecent(name, 'waiting'); }
          delay = BACKOFF_START_MS;
          if (!online) { online = true; emitter.emit('change'); }
        }
      })().finally(() => { pumping = null; uploading = null; });
    }
    return pumping;
  }

  async function idle() {
    for (;;) {
      if (scanning) await scanning;
      else if (pumping) await pumping;
      else return;
    }
  }

  return Object.assign(emitter, {
    state, scan, idle,
    start() {
      if (timer) return;
      stopped = false;
      scan().catch((e) => emitter.emit('error-scan', e));
      timer = timers.setInterval(() => scan().catch((e) => emitter.emit('error-scan', e)), scanIntervalMs);
    },
    stop() {
      stopped = true;
      if (timer) timers.clearInterval(timer);
      timer = null;
    },
  });
}

module.exports = { createEngine };
