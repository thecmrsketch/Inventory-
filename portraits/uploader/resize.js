const sharp = require('sharp');

// Accepts a path or a Buffer. Long edge 3000px, never upscaled, EXIF rotation applied.
function resizeForUpload(input) {
  return sharp(input)
    .rotate()
    .resize({ width: 3000, height: 3000, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer();
}

module.exports = { resizeForUpload };
