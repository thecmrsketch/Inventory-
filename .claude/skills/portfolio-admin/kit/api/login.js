// GET: is the admin set up, and is this browser logged in?  POST {password}: log in.  DELETE: log out.
const { route, send, readJSON } = require('./_lib/http');
const auth = require('./_lib/auth');
const store = require('./_lib/store');
const fails = new Map(); // ip -> { n, until }: slows down password guessing
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
const wait = ms => new Promise(r => setTimeout(r, ms));

module.exports = route(['GET', 'POST', 'DELETE'], async (req, res) => {
  if (req.method === 'GET') return send(res, 200, { ready: auth.ready(), authed: auth.authed(req), mode: store.mode });
  if (req.method === 'DELETE') return send(res, 200, { ok: true }, { 'Set-Cookie': auth.logoutCookie(req) });
  if (!auth.ready()) return send(res, 503, { error: 'The admin is not switched on yet: set ADMIN_PASSWORD on Vercel.' });
  const ip = ipOf(req), f = fails.get(ip) || { n: 0, until: 0 };
  if (f.until > Date.now()) return send(res, 429, { error: 'Too many tries. Wait a few minutes, then try again.' });
  const { password } = await readJSON(req, 10000);
  if (!auth.checkPassword(password)) {
    f.n++; if (f.n >= 8) { f.until = Date.now() + 10 * 60e3; f.n = 0; } fails.set(ip, f);
    await wait(700);
    return send(res, 401, { error: 'That password is not right.' });
  }
  fails.delete(ip);
  send(res, 200, { ok: true }, { 'Set-Cookie': auth.loginCookie(req) });
});
