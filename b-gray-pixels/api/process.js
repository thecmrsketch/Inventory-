// POST {url}: turns an uploaded original into the four web files the site uses
// (720 and 1440 wide, JPEG and AVIF), drops camera details such as location, and deletes the original.
const crypto = require('crypto');
const { route, send, readJSON } = require('./_lib/http');
const { requireAuth } = require('./_lib/auth');
const store = require('./_lib/store');

module.exports = route(['POST'], async (req, res) => {
  requireAuth(req);
  const { url } = await readJSON(req, 10000);
  if (!store.isOurs(url, 'uploads/')) return send(res, 400, { error: 'That upload is not in this site’s storage.' });
  const sharp = require('sharp');
  const input = await store.readFile(url);
  let img;
  try { img = sharp(input, { failOn: 'none', limitInputPixels: 2e8 }).rotate(); const m = await img.metadata(); if (!m.width) throw 0; }
  catch { return send(res, 415, { error: 'This file can’t be read as a photo. Save it as a JPEG and try again.' }); }
  const id = Date.now().toString(36) + crypto.randomBytes(5).toString('hex');
  const base = `media/${id}`;
  const make = async width => {
    const r = img.clone().resize({ width, withoutEnlargement: true }).toColourspace('srgb');
    const [jpg, avif] = await Promise.all([r.clone().jpeg({ quality: 82, mozjpeg: true }).toBuffer({ resolveWithObject: true }), r.clone().avif({ quality: 52, effort: 4 }).toBuffer()]);
    await Promise.all([store.put(`${base}-${width}.jpg`, jpg.data, 'image/jpeg'), store.put(`${base}-${width}.avif`, avif, 'image/avif')]);
    return jpg.info;
  };
  const [, big] = await Promise.all([make(720), make(1440)]);
  await store.del([url]).catch(() => {});
  send(res, 200, { src: store.publicBase() + base, w: big.width, h: big.height });
});
