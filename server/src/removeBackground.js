// Public API for background removal. Picks the model for a quality level and runs it in a dedicated
// worker thread per model, so the web server stays responsive and "fast" jobs never queue behind "best".
import fs from 'node:fs';
import { Worker } from 'node:worker_threads';
import { MODELS, DEFAULT_MODEL, FAST_MODEL } from './models.js';
import { modelPath } from './pipeline.js';

export const QUALITIES = ['best', 'fast'];

/**
 * Picks the model for a quality level:
 *   best -> BG_MODEL env var if set, else BiRefNet
 *   fast -> ISNet
 * Falls back to whichever model is downloaded.
 */
export function resolveModel(quality = 'best') {
  const available = Object.keys(MODELS).filter((m) => fs.existsSync(modelPath(m)));
  if (!available.length) return null;
  const preferred = quality === 'fast' ? FAST_MODEL : process.env.BG_MODEL || DEFAULT_MODEL;
  return available.includes(preferred) ? preferred : available[0];
}

export function activeModel() {
  return resolveModel('best');
}

export function modelExists() {
  return activeModel() !== null;
}

// ---- worker management ----

const workers = new Map(); // model name -> { worker, pending: Map<id, {resolve, reject}> }
let nextId = 1;

function getWorker(name) {
  if (workers.has(name)) return workers.get(name);
  const worker = new Worker(new URL('./worker.js', import.meta.url), { workerData: { model: name } });
  const entry = { worker, pending: new Map() };

  worker.on('message', ({ id, png, error }) => {
    const job = entry.pending.get(id);
    if (!job) return;
    entry.pending.delete(id);
    if (!entry.pending.size) worker.unref(); // idle workers don't keep the process alive
    if (error) job.reject(new Error(error));
    else job.resolve(Buffer.from(png.buffer, png.byteOffset, png.byteLength));
  });

  const fail = (err) => {
    workers.delete(name); // a fresh worker is created on the next request
    for (const job of entry.pending.values()) job.reject(err);
    entry.pending.clear();
  };
  worker.on('error', fail);
  worker.on('exit', (code) => code !== 0 && fail(new Error(`Model worker stopped (exit code ${code})`)));

  worker.unref();
  workers.set(name, entry);
  return entry;
}

/** Load the models ahead of the first request so the first user doesn't wait. */
export function warmUp() {
  for (const name of new Set(QUALITIES.map(resolveModel))) {
    if (name) getWorker(name).worker.postMessage({ type: 'load' });
  }
}

/**
 * Removes the background from an image buffer.
 * quality: 'best' (BiRefNet, slower) or 'fast' (ISNet).
 * Returns a PNG buffer with a transparent background.
 */
export function removeBackground(input, { quality = 'best' } = {}) {
  const name = resolveModel(quality);
  if (!name) return Promise.reject(new Error('No model available'));
  const entry = getWorker(name);
  const id = nextId++;
  // Copy into a standalone ArrayBuffer (multer buffers can share memory) and transfer it.
  const copy = new Uint8Array(input.length);
  copy.set(input);
  return new Promise((resolve, reject) => {
    entry.pending.set(id, { resolve, reject });
    entry.worker.ref();
    entry.worker.postMessage({ type: 'process', id, input: copy }, [copy.buffer]);
  });
}
