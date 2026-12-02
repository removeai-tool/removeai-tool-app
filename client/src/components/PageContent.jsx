import { USE_CASES, HOME_CARD } from '../pages.jsx';
import { LinkCards } from './Cards.jsx';

export function Breadcrumbs({ page }) {
  if (page.path === '/' || page.noindex) return null;
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        <li><a href="/">Home</a></li>
        <li aria-current="page">{page.name}</li>
      </ol>
    </nav>
  );
}

/** SEO content shown below the tool, laid out as cards: sections, related tools and FAQ. */
export default function PageContent({ page }) {
  if (!page.content) return null;
  const Content = page.content;
  const related = [HOME_CARD, ...USE_CASES.filter((u) => u.path !== page.path)];

  return (
    <div className="page-content">
      {page.layout === 'cards' ? (
        // The page builds its own card layout.
        <div className="content-cards">
          <Content />
        </div>
      ) : (
        // Plain <section>s, each shown as a card.
        <article className="prose-cards">
          <Content />
        </article>
      )}

      {page.path !== '/' && <LinkCards title="More free tools" items={related} />}

      {page.faqs.length > 0 && (
        <section className="block faq">
          <div className="block-head">
            <h2>Frequently asked questions</h2>
          </div>
          <div className="faq-list">
            {page.faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
