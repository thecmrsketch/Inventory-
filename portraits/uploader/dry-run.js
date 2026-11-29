// Practice run: drops fake portraits into a folder the way Evoto would.
// Usage: npm run dry-run -- "<folder>" [count=5]
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Grayscale portrait, 4:5, 3200x4000 so the resize path is exercised.
async function makePortrait(n) {
  const w = 3200, h = 4000;
  const g = 60 + ((n * 37) % 120);
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <defs><radialGradient id="g" cx="50%" cy="38%" r="60%"><stop offset="0" stop-color="rgb(${g + 70},${g + 70},${g + 70})"/><stop offset="1" stop-color="rgb(${g - 50},${g - 50},${g - 50})"/></radialGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <ellipse cx="${w / 2}" cy="${h * 0.36}" rx="${w * 0.17}" ry="${h * 0.14}" fill="rgb(${g + 20},${g + 20},${g + 20})"/>
      <path d="M ${w * 0.15} ${h} Q ${w * 0.5} ${h * 0.5} ${w * 0.85} ${h} Z" fill="rgb(${g - 30},${g - 30},${g - 30})"/>
      <text x="${w / 2}" y="${h * 0.92}" font-size="160" text-anchor="middle" fill="white" font-family="sans-serif">Test portrait ${n}</text>
    </svg>`);
  return sharp({ create: { width: w, height: h, channels: 3, background: { r: g, g, b: g } } })
    .composite([{ input: svg }]).grayscale().jpeg({ quality: 88 }).toBuffer();
}

async function main() {
  const [folderArg, countArg] = process.argv.slice(2);
  const count = Number(countArg) || 5;
  if (!folderArg || !fs.statSync(folderArg, { throwIfNoEntry: false })?.isDirectory()) {
    console.error('Usage: npm run dry-run -- "<folder>" [count]\nThe folder must already exist (use the one Evoto exports into).');
    process.exit(1);
  }
  const stamp = Date.now().toString(36);
  for (let i = 1; i <= count; i++) {
    const buf = await makePortrait(i);
    const file = path.join(folderArg, `dry-run-${stamp}-${String(i).padStart(3, '0')}.jpg`);
    const half = Math.floor(buf.length / 2);
    fs.writeFileSync(file, buf.subarray(0, half)); // like Evoto: file appears, still being written
    await sleep(500);
    fs.appendFileSync(file, buf.subarray(half));
    console.log(`Wrote ${path.basename(file)} (${i} of ${count})`);
    if (i < count) await sleep(3000);
  }
  console.log('Done. Watch the status page: each photo should appear in the gallery a few seconds after it is written.');
}

main().catch((e) => { console.error(e.message); process.exit(1); });
