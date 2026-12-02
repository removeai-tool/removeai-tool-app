import { API_URL } from '../config.js';
export const FORMATS = [
  { id: 'png', label: 'PNG', mime: 'image/png', alpha: true, hint: 'Best quality, transparent' },
  { id: 'jpg', label: 'JPG', mime: 'image/jpeg', alpha: false, hint: 'Small file, no transparency' },
  { id: 'webp', label: 'WEBP', mime: 'image/webp', alpha: true, hint: 'Small file, transparent' },
  { id: 'avif', label: 'AVIF', mime: 'image/avif', alpha: true, hint: 'Smallest file, transparent' },
  { id: 'tiff', label: 'TIFF', mime: 'image/tiff', alpha: true, hint: 'For print & editing' },
];

async function readError(res) {
  try {
    const body = await res.json();
    if (body?.error) return body.error;
  } catch {
    /* not JSON */
  }
  return `Request failed (${res.status}).`;
}

export async function removeBackgroundApi(file, signal, quality = 'best') {
  const form = new FormData();
  form.append('quality', quality);
  form.append('image', file);
  let res;
  try {
    res = await fetch(`${API_URL}/api/remove-bg`, { method: 'POST', body: form, signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error("Can't reach the server. Is it running?");
  }
  if (!res.ok) throw new Error(await readError(res));
  return res.blob();
}

async function convertOnServer(blob, format) {
  const form = new FormData();
  form.append('format', format);
  form.append('image', blob, 'image.png');
  const res = await fetch(`${API_URL}/api/convert`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(await readError(res));
  return res.blob();
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image.'));
    img.src = url;
  });
}

function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

/** Draws the cut-out on the chosen background ('transparent' or a CSS color). */
async function composite(resultUrl, background, forceOpaque) {
  const img = await loadImage(resultUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  const fill = background !== 'transparent' ? background : forceOpaque ? '#ffffff' : null;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0);
  return canvas;
}

export async function exportImage(resultUrl, { format, background }) {
  const f = FORMATS.find((x) => x.id === format) || FORMATS[0];
  const canvas = await composite(resultUrl, background, !f.alpha);
  // Let the browser encode what it can; fall back to the server for the rest (AVIF, TIFF, or WEBP on older Safari).
  const blob = await canvasToBlob(canvas, f.mime, 0.92);
  if (blob && blob.type === f.mime) return blob;
  const png = await canvasToBlob(canvas, 'image/png');
  return convertOnServer(png, f.id);
}

export async function copyImage(resultUrl, background) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    throw new Error("Your browser doesn't support copying images. Please download instead.");
  }
  // Pass a promise so Safari keeps the user-gesture permission.
  const blobPromise = composite(resultUrl, background, false).then((c) => canvasToBlob(c, 'image/png'));
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
  } catch (err) {
    if (err.name === 'NotAllowedError') {
      throw new Error('Your browser blocked clipboard access. Please allow it, or download instead.');
    }
    throw err;
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Returns the first image file from a DataTransfer (drop) or clipboard event. */
export function imageFromDataTransfer(dt) {
  if (!dt) return null;
  for (const item of dt.items || []) {
    if (item.kind === 'file' && item.type.startsWith('image/')) return item.getAsFile();
  }
  for (const file of dt.files || []) {
    if (file.type.startsWith('image/')) return file;
  }
  return null;
}
