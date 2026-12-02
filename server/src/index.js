import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { removeBackground, modelExists, warmUp, resolveModel, QUALITIES } from './removeBackground.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// `--port` (used by the dev script) wins over PORT so dev tools that set PORT for Vite don't clash.
const portFlag = process.argv.indexOf('--port');
const PORT = (portFlag > -1 && process.argv[portFlag + 1]) || process.env.PORT || 5000;
const MAX_UPLOAD_MB = 20;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    file.mimetype.startsWith('image/')
      ? cb(null, true)
      : cb(new HttpError(415, 'Please upload an image file (PNG, JPG, WEBP…).')),
});

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // behind a host/proxy, so req.secure reflects the real HTTPS status

// Basic security headers (also a trust signal for search engines and browsers).
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// CORS: lets the website on another domain (e.g. Vercel) call this API.
// ALLOWED_ORIGINS = comma-separated list, e.g. "https://removeai.tools,https://www.removeai.tools"
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Expose-Headers': 'X-Model',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    });
  }
  if (req.method === 'OPTIONS') return res.sendStatus(origin && allowedOrigins.includes(origin) ? 204 : 403);
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    modelReady: modelExists(),
    models: Object.fromEntries(QUALITIES.map((q) => [q, resolveModel(q)])),
  });
});

// Upload an image (+ optional quality=best|fast), get back a transparent PNG.
app.post('/api/remove-bg', upload.single('image'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'No image received.');
  const quality = req.body?.quality || 'best';
  if (!QUALITIES.includes(quality)) throw new HttpError(400, `Unknown quality "${quality}".`);
  if (!modelExists()) {
    throw new HttpError(503, 'The AI model is not installed yet. Run "npm run download-model".');
  }
  res.set('X-Model', resolveModel(quality));
  let png;
  try {
    png = await removeBackground(req.file.buffer, { quality });
  } catch (err) {
    if (/unsupported image format|Input buffer|corrupt/i.test(err.message)) {
      throw new HttpError(400, "Sorry, we couldn't read that image. Try a PNG, JPG or WEBP.");
    }
    throw err;
  }
  res.set('Cache-Control', 'no-store').type('png').send(png);
});

// Convert an image to formats browsers can't encode themselves (AVIF, TIFF, etc.).
const FORMATS = {
  png: (s) => s.png(),
  jpg: (s) => s.flatten({ background: '#ffffff' }).jpeg({ quality: 92, mozjpeg: true }),
  webp: (s) => s.webp({ quality: 92 }),
  avif: (s) => s.avif({ quality: 70 }),
  tiff: (s) => s.tiff({ compression: 'lzw' }),
};
app.post('/api/convert', upload.single('image'), async (req, res) => {
  const format = String(req.body?.format || '').toLowerCase();
  if (!req.file) throw new HttpError(400, 'No image received.');
  if (!FORMATS[format]) throw new HttpError(400, `Unsupported format "${format}".`);
  const out = await FORMATS[format](sharp(req.file.buffer)).toBuffer();
  res.set('Cache-Control', 'no-store').type(format === 'jpg' ? 'jpeg' : format).send(out);
});

// In production, serve the prerendered site: /remove-background-from-logo -> remove-background-from-logo.html
const distDir = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(distDir)) {
  // Dynamic sitemap: built from the prerendered page list; <lastmod> is each page file's real modification date.
  app.get('/sitemap.xml', (_req, res, next) => {
    const indexFile = path.join(distDir, 'seo-pages.json');
    if (!fs.existsSync(indexFile)) return next(); // fall back to the static sitemap.xml
    const { pages } = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
    const xmlEscape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const urls = pages
      .map((p) => {
        const file = path.join(distDir, p.file);
        const lastmod = (fs.existsSync(file) ? fs.statSync(file).mtime : new Date()).toISOString().slice(0, 10);
        return `  <url><loc>${xmlEscape(p.loc)}</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>${p.home ? '1.0' : '0.8'}</priority></url>`;
      })
      .join('\n');
    res
      .type('application/xml')
      .set('Cache-Control', 'public, max-age=3600')
      .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  });
  // Don't expose the internal page index.
  app.get('/seo-pages.json', (_req, res) => res.status(404).end());

  // Send /some-page/ and /some-page.html to the one canonical URL.
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path === '/') return next();
    const clean = req.path.replace(/\.html$/, '').replace(/\/+$/, '');
    if (clean !== req.path && clean !== '/index') {
      const query = req.url.slice(req.path.length);
      return res.redirect(301, (clean || '/') + query);
    }
    next();
  });
  app.use('/assets', express.static(path.join(distDir, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use(express.static(distDir, { extensions: ['html'], redirect: false }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    res.status(404).sendFile(path.join(distDir, '404.html'));
  });
}

// Errors -> JSON { error }
app.use((err, _req, res, _next) => {
  let status = err.status || 500;
  let message = err.message;
  if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? `Image is too large (max ${MAX_UPLOAD_MB} MB).` : err.message;
  }
  if (status >= 500 && !(err instanceof HttpError)) {
    console.error(err);
    message = 'Something went wrong while processing your image. Please try again.';
  }
  res.status(status).json({ error: message });
});

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
  if (!modelExists()) {
    console.warn('⚠  AI model not found. Run "npm run download-model" before removing backgrounds.');
  }
  warmUp();
});
