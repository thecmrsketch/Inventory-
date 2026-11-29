class RetryableError extends Error { constructor(m) { super(m); this.name = 'RetryableError'; } }
class FatalError extends Error { constructor(m) { super(m); this.name = 'FatalError'; } }

function createClient({ server, slug, token, fetch = globalThis.fetch, timeoutMs = 60000 }) {
  const base = `${String(server).replace(/\/+$/, '')}/api/events/${encodeURIComponent(slug)}/photos`;
  const auth = { Authorization: `Bearer ${token}` };

  async function call(url, opts) {
    let res;
    try {
      res = await fetch(url, { ...opts, signal: AbortSignal.timeout(timeoutMs) });
    } catch (e) {
      throw new RetryableError(`network error: ${e.message}`);
    }
    if (res.status >= 200 && res.status < 300) return res.json();
    const msg = `HTTP ${res.status}`;
    if (res.status >= 500 || res.status === 408 || res.status === 429) throw new RetryableError(msg);
    throw new FatalError(msg); // 401, 404, 413, 415, other 4xx
  }

  return {
    upload: (name, buf) => call(base, {
      method: 'POST', body: buf,
      headers: { ...auth, 'Content-Type': 'image/jpeg', 'X-File-Name': encodeURIComponent(name) },
    }),
    hide: (id) => call(`${base}/${encodeURIComponent(id)}/hide`, { method: 'POST', headers: auth }),
    unhide: (id) => call(`${base}/${encodeURIComponent(id)}/unhide`, { method: 'POST', headers: auth }),
    last: async () => (await call(`${base}/last`, { headers: auth })).photo ?? null,
  };
}

module.exports = { createClient, RetryableError, FatalError };
