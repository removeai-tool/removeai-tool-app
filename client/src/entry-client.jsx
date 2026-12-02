import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.jsx';
import { findPage } from './pages.jsx';
import './styles.css';

const page = findPage(window.location.pathname);
const root = document.getElementById('root');
const app = (
  <StrictMode>
    <App page={page} />
  </StrictMode>
);

if (root.firstElementChild) {
  // Production: the HTML was prerendered at build time.
  hydrateRoot(root, app);
} else {
  // Dev server: render from scratch and set the title.
  document.title = page.title;
  createRoot(root).render(app);
}
