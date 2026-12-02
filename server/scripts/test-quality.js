// Quick self-check of the removal pipeline: npm run test:quality
import sharp from 'sharp';
import { removeBackground, activeModel } from '../src/removeBackground.js';
// Blue blurry disc on a solid red background: soft edges must come out blue, not purple/red.
const W = 900, H = 700;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#e01010"/><defs><filter id="b"><feGaussianBlur stdDeviation="6"/></filter></defs><circle cx="450" cy="350" r="220" fill="#1040e0" filter="url(#b)"/></svg>`;
const input = await sharp(Buffer.from(svg)).jpeg({ quality: 95 }).toBuffer();
console.log('model:', activeModel());
const t = Date.now();
const png = await removeBackground(input);
const ms = Date.now() - t;
const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
let soft = 0, redTint = 0, bgLeft = 0, holes = 0;
for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
  const i = (y * info.width + x) * 4, a = data[i + 3], d = Math.hypot(x - 450, y - 350);
  if (a > 10 && a < 245) { soft++; if (data[i] > data[i + 2]) redTint++; }
  if (d > 260 && a > 20) bgLeft++;
  if (d < 180 && a < 235) holes++;
}
console.log(JSON.stringify({ seconds: (ms / 1000).toFixed(1), softEdgePx: soft, softEdgeRedTinted: redTint, backgroundLeft: bgLeft, holesInSubject: holes }));
