// Times background removal per image: npm run benchmark   (BG_PROVIDER / BG_MODEL env vars apply)
import sharp from 'sharp';
import { removeBackground } from '../src/removeBackground.js';

const img = await sharp({ create: { width: 1200, height: 900, channels: 3, background: '#3366cc' } }).jpeg().toBuffer();
for (let i = 1; i <= 3; i++) {
  const t = Date.now();
  await removeBackground(img);
  console.log(`run ${i}: ${((Date.now() - t) / 1000).toFixed(1)}s${i === 1 ? ' (includes loading the model)' : ''}`);
}
