// Builds the content-card images from the real photos in client/photos:
//   1. removes each photo's background with our own remover (Best quality), cached in client/photos/cutouts
//   2. composes before/after splits, colored backgrounds etc. into client/public/cards/*.webp
// Run: npm run build:cards --prefix server
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { removeBackground } from '../src/removeBackground.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const PHOTOS = path.join(ROOT, 'client/photos');
const CUTOUTS = path.join(PHOTOS, 'cutouts');
const OUT = path.join(ROOT, 'client/public/cards');
const W = 960;
const H = 600;
const INK = '#1E1B2E';

fs.mkdirSync(CUTOUTS, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

// ---------- helpers ----------

async function cutout(name) {
  const file = path.join(CUTOUTS, `${name}.png`);
  if (!fs.existsSync(file)) {
    const t = Date.now();
    const png = await removeBackground(fs.readFileSync(path.join(PHOTOS, `${name}.jpg`)), { quality: 'best' });
    fs.writeFileSync(file, png);
    console.log(`  removed background: ${name} (${((Date.now() - t) / 1000).toFixed(0)}s)`);
  }
  return file;
}

/** Same crop for a photo and its cut-out, so they line up exactly. */
const fit = (input, w = W, h = H, position = 'centre') =>
  sharp(input).resize(w, h, { fit: 'cover', position }).png().toBuffer();

function checker(w = W, h = H, size = 24) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs><pattern id="c" width="${size * 2}" height="${size * 2}" patternUnits="userSpaceOnUse">
      <rect width="${size * 2}" height="${size * 2}" fill="#ffffff"/>
      <rect width="${size}" height="${size}" fill="#E6E5EC"/>
      <rect x="${size}" y="${size}" width="${size}" height="${size}" fill="#E6E5EC"/>
    </pattern></defs><rect width="100%" height="100%" fill="url(#c)"/></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

const solid = (color, w = W, h = H) =>
  sharp({ create: { width: w, height: h, channels: 4, background: color } }).png().toBuffer();

/** Places a cut-out (already fitted) on a background buffer. */
const onBackground = async (bg, cut) => sharp(bg).composite([{ input: cut }]).png().toBuffer();

/** The before/after slider line + handle, like the logo. */
function sliderOverlay(x = W / 2, w = W, h = H) {
  const cy = h / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="#fff" stroke-width="6"/>
    <circle cx="${x}" cy="${cy}" r="26" fill="#fff" stroke="${INK}" stroke-width="5"/>
    <path d="M${x - 6} ${cy - 10} L${x - 15} ${cy} L${x - 6} ${cy + 10} M${x + 6} ${cy - 10} L${x + 15} ${cy} L${x + 6} ${cy + 10}"
      fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`);
}

/** Left half original photo, right half background removed. */
async function split(photo, cut, position = 'centre') {
  const before = await fit(photo, W, H, position);
  const after = await onBackground(await checker(), await fit(cut, W, H, position));
  const right = await sharp(after).extract({ left: W / 2, top: 0, width: W / 2, height: H }).toBuffer();
  return sharp(before)
    .composite([{ input: right, left: W / 2, top: 0 }, { input: sliderOverlay() }])
    .png()
    .toBuffer();
}

async function save(name, buffer) {
  const file = path.join(OUT, `${name}.webp`);
  await sharp(buffer).webp({ quality: 80 }).toFile(file);
  console.log(`  wrote cards/${name}.webp (${Math.round(fs.statSync(file).size / 1024)} KB)`);
}

// ---------- build ----------

console.log('Removing backgrounds (cached after the first run)…');
const src = (n) => path.join(PHOTOS, `${n}.jpg`);
const cut = {};
for (const n of ['portrait', 'dog', 'headphones', 'signature']) cut[n] = await cutout(n);

console.log('Composing card images…');

// Steps: the same portrait through the three stages.
await save('step-upload', await fit(src('portrait')));
await save('step-remove', await split(src('portrait'), cut.portrait));
await save('step-download', await onBackground(await checker(), await fit(cut.portrait)));

// Features
await save('feature-formats', await onBackground(await checker(), await fit(cut.headphones)));
{
  // Background colors: the dog on four different backgrounds, side by side.
  const colors = ['#3CC47C', '#FFD43B', '#4FA3FF', '#FF8FA3'];
  const dog = await fit(cut.dog);
  const strip = W / colors.length;
  const parts = await Promise.all(
    colors.map(async (c, i) => ({
      input: await sharp(await onBackground(await solid(c), dog))
        .extract({ left: i * strip, top: 0, width: strip, height: H })
        .toBuffer(),
      left: i * strip,
      top: 0,
    })),
  );
  await save('feature-background', await sharp(await solid('#fff')).composite(parts).png().toBuffer());
}
{
  // Erase & Restore: the cut-out with a brush stroke and brush cursor drawn over it.
  const base = await onBackground(await checker(), await fit(cut.portrait));
  const brush = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <path d="M150 470 C 260 400, 330 520, 430 450 S 600 380, 690 440" fill="none" stroke="#3CC47C" stroke-opacity="0.45"
      stroke-width="54" stroke-linecap="round"/>
    <circle cx="690" cy="440" r="27" fill="rgba(60,196,124,0.25)" stroke="#fff" stroke-width="4"/>
    <circle cx="690" cy="440" r="27" fill="none" stroke="${INK}" stroke-width="2"/>
  </svg>`);
  await save('feature-brush', await sharp(base).composite([{ input: brush }]).png().toBuffer());
}
await save('feature-private', await fit(src('laptop')));

// Use cases (before / after splits)
await save('use-product', await split(src('headphones'), cut.headphones));
await save('use-signature', await split(src('signature'), cut.signature));
await save('use-pets', await split(src('dog'), cut.dog, 'north'));
{
  // Logo: the Remove Ai logo on a white box (left) vs transparent (right).
  const logo = await sharp(path.join(ROOT, 'logo.svg'), { density: 300 }).resize(380, 380).png().toBuffer();
  const place = async (bg) => sharp(bg).composite([{ input: logo, left: (W - 380) / 2, top: (H - 380) / 2 }]).png().toBuffer();
  const before = await place(await solid('#ffffff'));
  const after = await place(await checker());
  const right = await sharp(after).extract({ left: W / 2, top: 0, width: W / 2, height: H }).toBuffer();
  await save(
    'use-logo',
    // No slider handle here: the logo already has its own split line.
    await sharp(before).composite([{ input: right, left: W / 2, top: 0 }]).png().toBuffer(),
  );
}

console.log('Done.');
