// Downloads a background-removal model into server/models.
//   npm run download-model                 -> BiRefNet general (best quality, ~973 MB)
//   npm run download-model -- isnet        -> ISNet general use (fast fallback, ~179 MB)
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { MODELS, DEFAULT_MODEL } from '../src/models.js';

const BASE_URL = 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const name = process.argv[2] || DEFAULT_MODEL;
const model = MODELS[name];
if (!model) {
  console.error(`Unknown model "${name}". Choose one of: ${Object.keys(MODELS).join(', ')}`);
  process.exit(1);
}

const dest = path.resolve(__dirname, '../models', model.file);
if (fs.existsSync(dest)) {
  console.log('Model already downloaded:', dest);
  process.exit(0);
}

fs.mkdirSync(path.dirname(dest), { recursive: true });
const tmp = dest + '.part';
const url = BASE_URL + model.file;

console.log(`Downloading ${model.label} from ${url}`);
const res = await fetch(url);
if (!res.ok || !res.body) {
  console.error(`Download failed: HTTP ${res.status}`);
  process.exit(1);
}

const total = Number(res.headers.get('content-length')) || 0;
let received = 0;
let lastPct = -1;
const out = fs.createWriteStream(tmp);

await new Promise((resolve, reject) => {
  const stream = Readable.fromWeb(res.body);
  stream.on('data', (chunk) => {
    received += chunk.length;
    if (total) {
      const pct = Math.floor((received / total) * 100);
      if (pct !== lastPct && pct % 5 === 0) {
        lastPct = pct;
        process.stdout.write(`\r  ${pct}%  (${(received / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB)`);
      }
    }
  });
  stream.on('error', reject);
  out.on('error', reject);
  out.on('finish', resolve);
  stream.pipe(out);
});

if (total && fs.statSync(tmp).size !== total) {
  fs.rmSync(tmp);
  console.error('\nDownload was incomplete. Please run the command again.');
  process.exit(1);
}
fs.renameSync(tmp, dest);
console.log('\nSaved to', dest);
