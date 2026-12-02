// Change the brand name here once you've picked one.
export const APP_NAME = 'Remove Ai';
export const MAX_UPLOAD_MB = 20;
// Your live domain (no trailing slash). Set VITE_SITE_URL in client/.env.production.
export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://www.example.com').replace(/\/+$/, '');
// Where the API lives. Empty = same site (local dev, or the Node server serving everything).
// On Vercel set VITE_API_URL to your server's address, e.g. https://api.removeai.tools
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
