// Password login with a signed cookie. The cookie is an expiry time plus an HMAC of it, keyed from
// ADMIN_PASSWORD (and SESSION_SECRET if set), so changing the password logs every device out.
const crypto = require('crypto');
const NAME = 'admin_session', DAYS = 30;
const password = () => process.env.ADMIN_PASSWORD || '';
const key = () => crypto.createHash('sha256').update('portfolio-admin\0' + password() + '\0' + (process.env.SESSION_SECRET || '')).digest();
const sign = exp => crypto.createHmac('sha256', key()).update(String(exp)).digest('base64url');
const secure = req => (req.headers['x-forwarded-proto'] || '').includes('https') || !!process.env.VERCEL;

function cookies(req) {
  const out = {}; for (const part of String(req.headers.cookie || '').split(';')) { const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); }
  return out;
}
function authed(req) {
  if (!password()) return false;
  const v = cookies(req)[NAME]; if (!v) return false;
  const [exp, mac] = v.split('.'); if (!exp || !mac || Number(exp) < Date.now()) return false;
  const a = Buffer.from(mac), b = Buffer.from(sign(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function checkPassword(given) {
  const a = crypto.createHash('sha256').update(String(given || '')).digest(), b = crypto.createHash('sha256').update(password()).digest();
  return !!password() && crypto.timingSafeEqual(a, b);
}
function loginCookie(req) {
  const exp = Date.now() + DAYS * 864e5;
  return `${NAME}=${exp}.${sign(exp)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${DAYS * 86400}${secure(req) ? '; Secure' : ''}`;
}
const logoutCookie = req => `${NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure(req) ? '; Secure' : ''}`;
function requireAuth(req) { if (!authed(req)) throw Object.assign(new Error('Please log in again.'), { status: 401 }); }
module.exports = { authed, checkPassword, loginCookie, logoutCookie, requireAuth, ready: () => !!password() };
