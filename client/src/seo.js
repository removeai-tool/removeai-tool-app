import { APP_NAME, SITE_URL } from './config.js';
import { pages } from './pages.jsx';

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const pageUrl = (page) => SITE_URL + (page.path === '/' ? '/' : page.path);
const heroH1 = (page) => `${page.hero.before} ${page.hero.highlight}`;

/** JSON-LD @graph for a page. */
export function structuredData(page) {
  const url = pageUrl(page);
  const home = pages[0];
  const graph = [];

  // Organization + WebSite on every page so the publisher reference always resolves.
  graph.push(
    { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: APP_NAME, url: `${SITE_URL}/`, logo: `${SITE_URL}/logo-512.png` },
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: APP_NAME, url: `${SITE_URL}/`, inLanguage: 'en', publisher: { '@id': `${SITE_URL}/#org` } },
  );

  graph.push({
    '@type': 'WebApplication',
    '@id': `${url}#app`,
    name: page.path === '/' ? APP_NAME : `${APP_NAME} – ${heroH1(page)}`,
    url,
    description: page.description,
    image: `${SITE_URL}/og-image.png`,
    inLanguage: 'en',
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript and a modern web browser.',
    isAccessibleForFree: true,
    // Only features the site actually has.
    featureList: [
      'Automatic AI background removal',
      'Fast and Best quality modes',
      'Erase and Restore brushes for manual touch-ups',
      'Transparent, white or custom-color backgrounds',
      'Download as PNG, JPG, WEBP, AVIF or TIFF',
      'Copy the result to the clipboard',
      'Drag and drop or paste images',
    ],
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@id': `${SITE_URL}/#org` },
  });

  if (page.path !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: home.name, item: pageUrl(home) },
        { '@type': 'ListItem', position: 2, name: page.name, item: url },
      ],
    });
  }

  if (page.faqs?.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: page.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

/** Everything that goes in <head> for a page (title, meta, canonical, social, JSON-LD). */
export function buildHead(page) {
  const url = pageUrl(page);
  const image = `${SITE_URL}/og-image.png`;
  const tags = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}" />`,
    page.noindex
      ? '<meta name="robots" content="noindex, follow" />'
      : `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />\n    <link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:image:alt" content="${esc(`${APP_NAME} logo – remove image backgrounds for free`)}" />`,
    `<meta property="og:site_name" content="${esc(APP_NAME)}" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
  ];
  if (!page.noindex) {
    const json = JSON.stringify(structuredData(page)).replace(/</g, '\u003c');
    tags.push(`<script type="application/ld+json">${json}</script>`);
  }
  return tags.join('\n    ');
}
