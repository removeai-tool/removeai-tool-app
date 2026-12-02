import { APP_NAME, MAX_UPLOAD_MB } from './config.js';

/*
 * Every indexable page of the site. Each one is prerendered to its own HTML file at build time
 * (see scripts/prerender.js) with its own <title>, meta description, canonical URL and JSON-LD.
 *
 * hero:  the H1 is `before + highlight`
 * tool:  default settings for the editor on that page
 * faqs:  plain strings (also used for FAQPage structured data)
 */

import { Steps, FeatureCard, FeatureGrid, LinkCards } from './components/Cards.jsx';

const L = ({ to, children }) => <a href={to}>{children}</a>;

/*
 * label: footer link text
 * title / text / image: the use-case card shown on the home page and under "More free tools"
 */
export const USE_CASES = [
  {
    path: '/product-photo-white-background',
    label: 'Product photo white background',
    title: 'Product photos',
    text: 'Pure white backgrounds for Amazon, Shopify and Etsy listings.',
    image: '/cards/use-product.webp',
    alt: 'Headphones photo with the yellow background removed on one half',
  },
  {
    path: '/remove-background-from-logo',
    label: 'Remove background from logo',
    title: 'Logos & graphics',
    text: 'Turn a logo in a white box into a clean transparent PNG.',
    image: '/cards/use-logo.webp',
    alt: 'Logo on a white box next to the same logo with a transparent background',
  },
  {
    path: '/remove-background-from-signature',
    label: 'Remove background from signature',
    title: 'Signatures',
    text: 'A transparent signature from a photo, ready for documents.',
    image: '/cards/use-signature.webp',
    alt: 'Handwritten signature on paper with the paper background removed on one half',
  },
  {
    path: '/transparent-background-maker',
    label: 'Transparent background maker',
    title: 'People, pets & more',
    text: 'Portraits, animals, cars: any photo to a transparent cut-out.',
    image: '/cards/use-pets.webp',
    alt: 'Dog photo with the wooden fence background removed on one half',
  },
];

export const HOME_CARD = {
  path: '/',
  title: 'Any image',
  text: 'The all-purpose background remover for any photo.',
  image: '/cards/step-remove.webp',
  alt: 'Portrait with the background removed on one half',
};

const home = {
  path: '/',
  name: 'Home',
  title: `Remove Background from Image Free – Instant | ${APP_NAME}`,
  description:
    'Remove the background from any image in seconds, 100% automatically. Download a transparent PNG, JPG or WEBP – free, no sign-up, nothing stored.',
  hero: {
    before: 'Remove Image',
    highlight: 'Background',
    lead: '100% automatic and free. Get a clean, transparent cut-out in seconds.',
  },
  tool: { background: 'transparent', format: 'png' },
  layout: 'cards',
  content: () => (
    <>
      <Steps
        title="How to remove a background in 3 steps"
        intro="No design skills, no selections. Just your image."
        steps={[
          { image: '/cards/step-upload.webp', alt: 'Original portrait photo with a gray background', title: 'Add your image', text: 'Upload it, drag it anywhere onto the page, or paste with Ctrl + V.' },
          { image: '/cards/step-remove.webp', alt: 'Portrait, half original and half with the background removed', title: 'AI cuts it out', text: 'The subject is detected and the background removed automatically.' },
          { image: '/cards/step-download.webp', alt: 'The finished portrait cut-out on a transparent background', title: 'Download or copy', text: 'Save it in the format you need, or paste it straight into any app.' },
        ]}
      />

      <FeatureGrid>
        <FeatureCard image="/cards/feature-formats.webp" alt="Headphones cut-out on a transparent background" title="Download as transparent PNG, JPG, WEBP, AVIF or TIFF">
          Full resolution up to 4096 px. JPG gets a white background, since it can’t be transparent.{' '}
          <L to="/transparent-background-maker">Make a transparent image</L>
        </FeatureCard>
        <FeatureCard image="/cards/feature-background.webp" alt="The same dog cut-out on green, yellow, blue and pink backgrounds" title="Add a white or custom-color background">
          Pick white, black, a preset or any color. The preview updates instantly. Great for{' '}
          <L to="/product-photo-white-background">product photos</L>.
        </FeatureCard>
        <FeatureCard image="/cards/feature-brush.webp" alt="Portrait cut-out with a restore brush stroke painted over it" title="Fix any detail with Erase & Restore">
          Paint away leftover background or bring back parts the AI missed, with undo at every step.
        </FeatureCard>
        <FeatureCard image="/cards/feature-private.webp" alt="A laptop closing in a dark room" title="Free, private, no sign-up">
          No account and no watermark. Images are processed in memory and never saved.
        </FeatureCard>
      </FeatureGrid>

      <LinkCards
        title="Works on people, products, logos, pets and cars"
        intro="Trained on general photos, so it handles far more than portraits."
        items={USE_CASES}
      />
    </>
  ),
  faqs: [
    {
      q: 'Is it really free?',
      a: `Yes. Removing backgrounds and downloading the result in full resolution is free, with no sign-up and no watermark.`,
    },
    {
      q: 'Which image formats can I upload?',
      a: `PNG, JPG, WEBP and most other common image formats, up to ${MAX_UPLOAD_MB} MB per image.`,
    },
    {
      q: 'Why does my JPG download have a white background?',
      a: 'The JPG format cannot store transparency. Download PNG, WEBP, AVIF or TIFF to keep the background transparent, or pick a background color before downloading a JPG.',
    },
    {
      q: 'Do you store my images?',
      a: 'No. Images are processed in memory and never written to disk or kept after your result is returned.',
    },
    {
      q: 'Can I paste the result into another website or app?',
      a: 'Yes. Click “Copy image”, then paste with Ctrl + V (⌘ + V on Mac) into documents, chats, design tools or any website that accepts images.',
    },
  ],
};

const transparent = {
  path: '/transparent-background-maker',
  name: 'Transparent Background Maker',
  title: `Transparent Background Maker – Free PNG | ${APP_NAME}`,
  description:
    'Make any image background transparent in seconds. Upload, drop or paste a photo and download a transparent PNG, WEBP or AVIF – free, no sign-up.',
  hero: {
    before: 'Transparent',
    highlight: 'Background Maker',
    lead: 'Turn any photo into a transparent PNG automatically. No editing skills needed.',
  },
  tool: { background: 'transparent', format: 'png' },
  content: () => (
    <>
      <section>
        <h2>Make a background transparent in one click</h2>
        <p>
          Upload, drag and drop, or paste an image. The AI finds the subject and removes everything behind it, leaving
          a fully transparent background, shown as a checkerboard in the preview.
        </p>
      </section>
      <section>
        <h2>Which format keeps transparency?</h2>
        <ul>
          <li><b>PNG</b>: best quality and works everywhere. The safe default.</li>
          <li><b>WEBP</b>: much smaller files, ideal for websites.</li>
          <li><b>AVIF</b>: the smallest files, supported by modern browsers.</li>
          <li><b>TIFF</b>: for print and professional editing software.</li>
          <li><b>JPG</b>: does <em>not</em> support transparency and gets a solid background.</li>
        </ul>
      </section>
      <section>
        <h2>Use your transparent image anywhere</h2>
        <p>
          Drop the cut-out into slides, documents, thumbnails, stickers or designs. Click “Copy image” to paste it
          straight into another app. For logos specifically, see{' '}
          <L to="/remove-background-from-logo">removing a logo background</L>. To go back to the start, use the{' '}
          <L to="/">free background remover</L>.
        </p>
      </section>
    </>
  ),
  faqs: [
    {
      q: 'How do I make the background of a picture transparent?',
      a: 'Upload the picture, wait a few seconds for the background to be removed, keep “Transparent” selected and download as PNG.',
    },
    {
      q: 'Why does my transparent image show a white background?',
      a: 'Some apps display transparency as white. The file is still transparent; place it on a colored background to check. JPG files are never transparent.',
    },
    {
      q: 'Is PNG or WEBP better for transparent images?',
      a: 'PNG is the most compatible. WEBP keeps transparency with a much smaller file size, which is better for websites.',
    },
  ],
};

const logo = {
  path: '/remove-background-from-logo',
  name: 'Remove Background from Logo',
  title: `Remove Background from Logo – Transparent PNG | ${APP_NAME}`,
  description:
    'Remove the white or colored background from a logo in seconds. Get a transparent PNG for websites, slides and merch – free, no sign-up needed.',
  hero: {
    before: 'Remove Background from',
    highlight: 'Logo',
    lead: 'Get a clean, transparent logo from a JPG, screenshot or scan in seconds.',
  },
  tool: { background: 'transparent', format: 'png' },
  content: () => (
    <>
      <section>
        <h2>Turn a logo with a white box into a transparent PNG</h2>
        <p>
          Logos often come as JPGs with a white or colored box around them, which looks wrong on anything but a white
          page. Upload the logo here and download a transparent PNG that sits cleanly on any color.
        </p>
      </section>
      <section>
        <h2>Tips for the cleanest logo cut-out</h2>
        <ul>
          <li>Use the largest version of the logo you have. More pixels mean sharper edges.</li>
          <li>Crop away extra empty space before uploading.</li>
          <li>Check the result on a dark background using the color swatches to spot leftover edges.</li>
          <li>If you have the original vector file (SVG, AI, EPS), that’s always the best source.</li>
        </ul>
      </section>
      <section>
        <h2>Where to use your transparent logo</h2>
        <p>
          Websites and email signatures, slide decks, video overlays, social media banners, T-shirts and merch. Save as
          PNG for maximum compatibility or WEBP for web pages. Learn more about formats on the{' '}
          <L to="/transparent-background-maker">transparent background maker</L>, or{' '}
          <L to="/">remove the background from any image</L>.
        </p>
      </section>
    </>
  ),
  faqs: [
    {
      q: 'How do I remove the white background from a logo?',
      a: 'Upload the logo image, let the background be removed automatically, then download it as a transparent PNG.',
    },
    {
      q: 'Will text in my logo stay sharp?',
      a: 'Text and edges stay at the original resolution. For the sharpest result, upload the largest version of the logo you have.',
    },
    {
      q: 'Can I put my logo on a different background color?',
      a: 'Yes. Pick any preset or custom color after the background is removed, then download.',
    },
  ],
};

const product = {
  path: '/product-photo-white-background',
  name: 'Product Photo White Background',
  title: `Product Photo White Background Maker – Free | ${APP_NAME}`,
  description:
    'Put any product photo on a pure white background in seconds. Ideal for Amazon, Shopify and Etsy listings. Download JPG or PNG – free, no sign-up.',
  hero: {
    before: 'Product Photo',
    highlight: 'White Background',
    lead: 'Clean, pure-white product images for your store, automatically.',
  },
  tool: { background: '#ffffff', format: 'jpg' },
  content: () => (
    <>
      <section>
        <h2>Pure white backgrounds for marketplace listings</h2>
        <p>
          Marketplaces favor clean product shots. Amazon, for example, requires main product images to have a pure
          white background (RGB 255, 255, 255). This page is preset to white and JPG, so you can upload and download
          a listing-ready image right away.
        </p>
      </section>
      <section>
        <h2>How to get a white background on a product photo</h2>
        <ol className="steps">
          <li>Photograph the product in good, even light. Any background works.</li>
          <li>Upload, drop or paste the photo here.</li>
          <li>Keep “White” selected and download as JPG (or PNG for a transparent version).</li>
        </ol>
      </section>
      <section>
        <h2>Consistent catalog images in minutes</h2>
        <p>
          Using the same white background on every product makes your store look professional and helps shoppers
          compare items. Prefer a brand color? Pick any custom color before downloading. Need transparency for
          banners and ads? Use the <L to="/transparent-background-maker">transparent background maker</L>, or{' '}
          <L to="/">remove the background from any image</L>.
        </p>
      </section>
    </>
  ),
  faqs: [
    {
      q: 'Is the white background pure white?',
      a: 'Yes. The “White” option fills the background with exactly #FFFFFF (RGB 255, 255, 255).',
    },
    {
      q: 'Should I download JPG or PNG for my store?',
      a: 'JPG gives smaller files and is accepted everywhere for white-background listings. Use PNG if you need a transparent version too.',
    },
    {
      q: 'Will the product keep its original resolution?',
      a: 'Yes, up to 4096 pixels on the longest side, which covers marketplace zoom requirements.',
    },
  ],
};

const signature = {
  path: '/remove-background-from-signature',
  name: 'Remove Background from Signature',
  title: `Remove Background from Signature – Free PNG | ${APP_NAME}`,
  description:
    'Turn a photo of your handwritten signature into a transparent PNG you can add to PDFs and documents. Free, private, and nothing is ever stored.',
  hero: {
    before: 'Remove Background from',
    highlight: 'Signature',
    lead: 'Make a transparent signature from a photo or scan, ready for documents.',
  },
  tool: { background: 'transparent', format: 'png' },
  content: () => (
    <>
      <section>
        <h2>Create a transparent signature from a photo</h2>
        <p>
          Sign a sheet of plain white paper, take a photo or scan it, and upload it here. You’ll get a PNG with just
          your signature on a transparent background, ready to place on contracts, PDFs and letters.
        </p>
      </section>
      <section>
        <h2>Tips for a clean signature</h2>
        <ul>
          <li>Use a dark pen (black or blue) on plain white paper.</li>
          <li>Shoot in even daylight and avoid shadows from your phone or hand.</li>
          <li>Hold the camera straight above the paper and crop close to the signature.</li>
          <li>Upload at the highest resolution you have so thin strokes are preserved.</li>
        </ul>
      </section>
      <section>
        <h2>Private by design</h2>
        <p>
          Your signature is processed in memory and never saved on our server. Download the PNG and keep it on your
          own device. See also the <L to="/transparent-background-maker">transparent background maker</L> and our{' '}
          <L to="/">free background remover</L>.
        </p>
      </section>
    </>
  ),
  faqs: [
    {
      q: 'How do I make my signature transparent?',
      a: 'Photograph your signature on white paper, upload it, and download the result as a PNG with a transparent background.',
    },
    {
      q: 'Is it safe to upload my signature?',
      a: 'Images are processed in memory and never stored. The result is only sent back to your browser.',
    },
    {
      q: 'Can I add the signature to a PDF?',
      a: 'Yes. Most PDF editors let you insert a PNG image; the transparent background lets it sit naturally on the document.',
    },
  ],
};

export const pages = [home, transparent, logo, product, signature];

export const notFoundPage = {
  path: '/404',
  name: 'Page not found',
  noindex: true,
  title: `Page not found | ${APP_NAME}`,
  description: 'This page does not exist. Remove the background from any image for free on the home page.',
  hero: { before: 'Page not', highlight: 'found', lead: 'But you can still remove a background right here.' },
  tool: { background: 'transparent', format: 'png' },
  content: null,
  faqs: [],
};

export function findPage(pathname) {
  const clean = pathname.replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  return pages.find((p) => p.path === clean) || notFoundPage;
}
