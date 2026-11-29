// Photo files on disk: <dir>/photos/<eventId>/<photoId>-v<version>.jpg and ...-v<version>.thumb.jpg
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const FULL_EDGE = 3000;
const THUMB_EDGE = 600;

// Content-addressed: files are named by the sha256 of the uploaded bytes, so they can be
// written before the DB row exists and a failed write can never leave a broken record.
function createStorage(dir) {
  const eventDir = (eventId) => path.join(dir, 'photos', String(eventId));
  const fullPath = (eventId, hash) => path.join(eventDir(eventId), `${hash}.jpg`);
  const thumbPath = (eventId, hash) => path.join(eventDir(eventId), `${hash}.thumb.jpg`);

  // Decode, apply EXIF orientation, and render both sizes. Throws on undecodable input.
  async function prepare(buf) {
    const oriented = sharp(buf).rotate();
    const meta = await sharp(buf).metadata();
    const asIs = meta.format === 'jpeg' && (!meta.orientation || meta.orientation === 1)
      && meta.width > 0 && meta.height > 0 && Math.max(meta.width, meta.height) <= FULL_EDGE;
    if (asIs) {
      // Already sized and upright (the uploader encoded it once): keep the bytes, no second JPEG pass.
      const thumb = await oriented.clone().resize(THUMB_EDGE, THUMB_EDGE, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80 }).toBuffer();
      return { full: buf, thumb, width: meta.width, height: meta.height };
    }
    const [full, thumb] = await Promise.all([
      oriented.clone().resize(FULL_EDGE, FULL_EDGE, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 90 }).toBuffer({ resolveWithObject: true }),
      oriented.clone().resize(THUMB_EDGE, THUMB_EDGE, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80 }).toBuffer(),
    ]);
    return { full: full.data, thumb, width: full.info.width, height: full.info.height };
  }

  const has = (eventId, hash) => fs.existsSync(fullPath(eventId, hash)) && fs.existsSync(thumbPath(eventId, hash));

  async function write(eventId, hash, prepared) {
    await fs.promises.mkdir(eventDir(eventId), { recursive: true });
    for (const [file, data] of [[thumbPath(eventId, hash), prepared.thumb], [fullPath(eventId, hash), prepared.full]]) {
      const tmp = `${file}.tmp`; // temp + rename so readers never see a partial file
      await fs.promises.writeFile(tmp, data);
      await fs.promises.rename(tmp, file);
    }
  }

  async function remove(eventId, hash) {
    await Promise.all([fullPath(eventId, hash), thumbPath(eventId, hash)]
      .map((f) => fs.promises.rm(f, { force: true })));
  }

  async function removeEvent(eventId) {
    await fs.promises.rm(eventDir(eventId), { recursive: true, force: true });
  }

  return { prepare, has, write, remove, removeEvent, fullPath, thumbPath };
}

module.exports = { createStorage };
