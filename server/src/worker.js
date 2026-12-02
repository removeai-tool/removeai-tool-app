// Worker thread: owns one model and processes one image at a time (messages are handled in order).
import { parentPort, workerData } from 'node:worker_threads';
import { getSession, processImage } from './pipeline.js';

const { model } = workerData;
let chain = Promise.resolve();

parentPort.on('message', (msg) => {
  chain = chain.then(async () => {
    if (msg.type === 'load') {
      await getSession(model).catch((err) => console.error('Model load failed:', err.message));
      return;
    }
    try {
      const png = await processImage(model, Buffer.from(msg.input));
      // Copy into a standalone ArrayBuffer so it can be transferred (not cloned) back.
      const out = new Uint8Array(png.length);
      out.set(png);
      parentPort.postMessage({ id: msg.id, png: out }, [out.buffer]);
    } catch (err) {
      parentPort.postMessage({ id: msg.id, error: err.message });
    }
    // Free this image's large buffers right away (only when started with --expose-gc), so memory
    // doesn't pile up between requests on small servers.
    globalThis.gc?.();
  });
});
