// Photo files on disk: <dir>/photos/<eventId>/<photoId>-v<version>.jpg and ...-v<version>.thumb.jpg
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const FULL_EDGE = 3000;
const THUMB_EDGE = 600;

function createStorage(dir) {
  const eventDir = (eventId) => path.join(dir, 'photos', String(eventId));
  const base = (eventId, photoId, version) => path.join(eventDir(eventId), `${photoId}-v${version}`);
  const fullPath = (eventId, photoId, version) => `${base(eventId, photoId, version)}.jpg`;
  const thumbPath = (eventId, photoId, version) => `${base(eventId, photoId, version)}.thumb.jpg`;

  // Decode, apply EXIF orientation, and render both sizes. Throws on undecodable input.
  async function prepare(buf) {
    const oriented = sharp(buf).rotate();
    const [full, thumb] = await Promise.all([
      oriented.clone().resize(FULL_EDGE, FULL_EDGE, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 90 }).toBuffer({ resolveWithObject: true }),
      oriented.clone().resize(THUMB_EDGE, THUMB_EDGE, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80 }).toBuffer(),
    ]);
    return { full: full.data, thumb, width: full.info.width, height: full.info.height };
  }

  async function write(eventId, photoId, version, prepared) {
    await fs.promises.mkdir(eventDir(eventId), { recursive: true });
    const files = [[fullPath(eventId, photoId, version), prepared.full],
                   [thumbPath(eventId, photoId, version), prepared.thumb]];
    for (const [file, data] of files) { // temp + rename so readers never see a partial file
      const tmp = `${file}.tmp`;
      await fs.promises.writeFile(tmp, data);
      await fs.promises.rename(tmp, file);
    }
    // Drop older versions of this photo.
    const keep = `${photoId}-v${version}.`;
    const mine = new RegExp(`^${photoId}-v\\d+\\.`);
    for (const name of await fs.promises.readdir(eventDir(eventId))) {
      if (mine.test(name) && !name.startsWith(keep)) {
        await fs.promises.rm(path.join(eventDir(eventId), name), { force: true });
      }
    }
  }

  return {
    prepare,
    write,
    async save(eventId, photoId, version, buf) {
      const prepared = await prepare(buf);
      await write(eventId, photoId, version, prepared);
      return { width: prepared.width, height: prepared.height };
    },
    exists(eventId, photoId, version) {
      return fs.existsSync(fullPath(eventId, photoId, version)) && fs.existsSync(thumbPath(eventId, photoId, version));
    },
    fullPath,
    thumbPath,
    async removeEvent(eventId) {
      await fs.promises.rm(eventDir(eventId), { recursive: true, force: true });
    },
  };
}

module.exports = { createStorage };
