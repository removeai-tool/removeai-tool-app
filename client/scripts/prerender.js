// Builds one static HTML file per page (with its own <head> and content), plus sitemap.xml and robots.txt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const ssrDir = path.join(root, 'dist-ssr');

const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const { render, pages, notFoundPage, pageUrl, SITE_URL } = await import(
  pathToFileURL(path.join(ssrDir, 'entry-server.js')).href
);

const fileFor = (p) => (p.path === '/' ? 'index.html' : `${p.path.slice(1)}.html`);

for (const page of [...pages, notFoundPage]) {
  const { html, head } = render(page);
  const out = template.replace('<!--app-head-->', head).replace('<!--app-html-->', html);
  fs.writeFileSync(path.join(dist, fileFor(page)), out);
  console.log('  prerendered', page.path.padEnd(36), '→', fileFor(page));
}

// Page index for the server's dynamic /sitemap.xml (lastmod comes from each file's real modification time).
const index = pages.map((p) => ({ loc: pageUrl(p), file: fileFor(p), home: p.path === '/' }));
fs.writeFileSync(path.join(dist, 'seo-pages.json'), JSON.stringify({ siteUrl: SITE_URL, pages: index }, null, 2));

// Static sitemap.xml as a fallback for static hosting (the Node server serves a live one instead).
const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${index.map((p) => `  <url><loc>${p.loc}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>${p.home ? '1.0' : '0.8'}</priority></url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap);

// robots.txt: search engines and AI search/answer engines may crawl everything except the API.
// A crawler that matches its own group ignores the "*" group, so each group repeats the API rule.
const allowGroup = (agents) => `${agents.map((a) => `User-agent: ${a}`).join('\n')}\nAllow: /\nDisallow: /api/\n`;
const robots = `# ${pages[0].title}
# Search engines
${allowGroup(['*'])}
# AI search and answer engines (lets them find, cite and link to the tool)
${allowGroup(['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User'])}
# AI model-training crawlers: allowed. To opt out of training, change their "Allow: /" to "Disallow: /".
${allowGroup(['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot'])}
Sitemap: ${SITE_URL}/sitemap.xml
`;
fs.writeFileSync(path.join(dist, 'robots.txt'), robots);

// llms.txt (optional, experimental proposal): a plain summary of the site for AI assistants.
const llms = `# ${pages[0].title.split('|').pop().trim()}

> ${pages[0].description}

Free online tool that removes image backgrounds automatically with AI. No sign-up and no watermark. Results can be downloaded as PNG, JPG, WEBP, AVIF or TIFF, given a transparent, white or custom-color background, touched up with Erase and Restore brushes, or copied to the clipboard.

## Tools
${index.map((p, i) => `- [${pages[i].name === 'Home' ? 'Background remover' : pages[i].name}](${p.loc}): ${pages[i].description}`).join('\n')}

## More
- [Sitemap](${SITE_URL}/sitemap.xml)
`;
fs.writeFileSync(path.join(dist, 'llms.txt'), llms);
console.log('  wrote sitemap.xml, robots.txt, llms.txt, seo-pages.json');
if (SITE_URL.includes('example.com')) {
  console.warn('  ⚠ VITE_SITE_URL is still example.com. Set your domain in client/.env.production.');
}

fs.rmSync(ssrDir, { recursive: true, force: true });
