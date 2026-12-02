import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App.jsx';
import { pages, notFoundPage } from './pages.jsx';
import { buildHead, pageUrl } from './seo.js';

export { pages, notFoundPage, pageUrl };
export { SITE_URL } from './config.js';

export function render(page) {
  const html = renderToString(
    <StrictMode>
      <App page={page} />
    </StrictMode>,
  );
  return { html, head: buildHead(page) };
}
