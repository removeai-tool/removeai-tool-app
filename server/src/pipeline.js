// The actual image processing. Runs inside a worker thread (see worker.js), because onnxruntime-node
// executes the model synchronously and would otherwise freeze the whole web server while it works.
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ort from 'onnxruntime-node';
import sharp from 'sharp';
import { MODELS } from './models.js';
import { decontaminate } from './refine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const MODELS_DIR = path.resolve(__dirname, '../models');
// Cap very large uploads to keep memory/time reasonable. On small servers (512 MB) set BG_MAX_SIDE=2048.
const MAX_SIDE = Number(process.env.BG_MAX_SIDE) || 4096;

export const modelPath = (name) => path.join(MODELS_DIR, MODELS[name].file);

/**
 * Hardware to run on. BG_PROVIDER=cuda (NVIDIA GPU, Linux), dml (any GPU, Windows) or cpu.
 * Default: CPU. Use a GPU provider in production for speed (needs enough GPU memory, ~4 GB+).
 */
function executionProviders() {
  const wanted = (process.env.BG_PROVIDER || 'cpu').toLowerCase();
  return wanted === 'cpu' ? ['cpu'] : [wanted, 'cpu'];
}

const sessions = new Map();
export function getSession(name) {
  if (!sessions.has(name)) {
    const providers = executionProviders();
    const promise = ort.InferenceSession.create(modelPath(name), {
      executionProviders: providers,
      // 'basic' uses noticeably less memory than 'all' at about the same speed; set BG_GRAPH_OPT=basic on small servers.
      graphOptimizationLevel: process.env.BG_GRAPH_OPT || 'all',
      executionMode: 'sequential',
      intraOpNumThreads: os.availableParallelism?.() || os.cpus().length,
      // Release memory between runs instead of growing an arena (avoids out-of-memory on big models).
      enableCpuMemArena: false,
      enableMemPattern: false,
    })
      .then((s) => {
        console.log(`Loaded model: ${MODELS[name].label} (${providers[0]})`);
        return s;
      })
      .catch((err) => {
        sessions.delete(name);
        throw err;
      });
    sessions.set(name, promise);
  }
  return sessions.get(name);
}

const sigmoid = (x) => 1 / (1 + Math.exp(-x));

/** Runs the segmentation model and returns an 8-bit mask at model resolution. */
async function predictMask(name, rgb) {
  const { size, mean, std } = MODELS[name];
  const N = size * size;

  let maxPixel = 1;
  for (let i = 0; i < rgb.length; i++) if (rgb[i] > maxPixel) maxPixel = rgb[i];

  // HWC uint8 -> CHW float32, normalized like the reference implementation.
  const input = new Float32Array(3 * N);
  for (let c = 0; c < 3; c++) {
    const m = mean[c];
    const s = std[c];
    const offset = c * N;
    for (let i = 0; i < N; i++) input[offset + i] = (rgb[i * 3 + c] / maxPixel - m) / s;
  }

  const session = await getSession(name);
  const output = await session.run({
    [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, size, size]),
  });
  const raw = output[session.outputNames[0]].data;

  const pred = new Float32Array(N);
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < N; i++) {
    const v = MODELS[name].sigmoid ? sigmoid(raw[i]) : raw[i];
    pred[i] = v;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const range = hi - lo || 1;
  const mask = Buffer.alloc(N);
  for (let i = 0; i < N; i++) mask[i] = Math.round(((pred[i] - lo) / range) * 255);
  return mask;
}

/** Removes the background with the given model. Returns a transparent PNG buffer. */
export async function processImage(name, input) {
  const { size } = MODELS[name];

  // Decode once: apply EXIF rotation and cap the size.
  const { data: rgba, info } = await sharp(input, { failOn: 'none' })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  // Model input: RGB (transparent areas flattened onto white), resized to the model size.
  const rgb = await sharp(rgba, { raw: { width, height, channels: 4 } })
    .flatten({ background: '#ffffff' })
    .resize(size, size, { fit: 'fill' })
    .raw()
    .toBuffer();

  const mask = await predictMask(name, rgb);

  // Scale the mask back to the image size.
  const alpha = await sharp(mask, { raw: { width: size, height: size, channels: 1 } })
    .resize(width, height, { fit: 'fill', kernel: 'lanczos3' })
    .extractChannel(0)
    .raw()
    .toBuffer();

  // Clean the mask: snap near-transparent / near-opaque values (removes faint haze and specks),
  // and keep any transparency the source already had.
  const pixels = width * height;
  for (let i = 0; i < pixels; i++) {
    let a = alpha[i];
    if (a < 4) a = 0;
    else if (a > 250) a = 255;
    const src = rgba[i * 4 + 3];
    alpha[i] = a < src ? a : src;
  }

  // Remove the old background's color from soft edges (hair, fur, blur) so there's no halo.
  if (process.env.BG_REFINE !== '0') decontaminate(rgba, alpha, width, height);

  for (let i = 0; i < pixels; i++) rgba[i * 4 + 3] = alpha[i];
  return sharp(rgba, { raw: { width, height, channels: 4 } }).png({ compressionLevel: 6 }).toBuffer();
}
