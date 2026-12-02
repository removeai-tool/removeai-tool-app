// Card building blocks for the content sections below the tool.
// Card images are real photos processed by our own remover (see server/scripts/build-cards.js).

function CardImage({ src, alt, eager }) {
  return (
    <div className="card-media">
      <img src={src} alt={alt} width="960" height="600" loading={eager ? 'eager' : 'lazy'} decoding="async" />
    </div>
  );
}

/** Numbered how-to steps, one card each. */
export function Steps({ title, intro, steps }) {
  return (
    <section className="block">
      <div className="block-head">
        <h2>{title}</h2>
        {intro && <p>{intro}</p>}
      </div>
      <ol className="card-grid cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="card step-card has-media">
            <div className="media-wrap">
              <CardImage src={s.image} alt={s.alt} />
              <span className="step-num">{i + 1}</span>
            </div>
            <div className="card-body">
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A single feature card; the title is an H2 so each topic stays a real section for search engines. */
export function FeatureCard({ image, alt, title, children }) {
  return (
    <section className="card feature-card has-media">
      <CardImage src={image} alt={alt} />
      <div className="card-body">
        <h2>{title}</h2>
        <p>{children}</p>
      </div>
    </section>
  );
}

export function FeatureGrid({ children }) {
  return <div className="card-grid cols-4">{children}</div>;
}

/** Medium-sized clickable cards with a before/after image, linking to other pages. */
export function LinkCards({ title, intro, items }) {
  return (
    <section className="block">
      <div className="block-head">
        <h2>{title}</h2>
        {intro && <p>{intro}</p>}
      </div>
      <ul className="card-grid cols-4">
        {items.map((it) => (
          <li key={it.path}>
            <a className="card link-card has-media" href={it.path}>
              <CardImage src={it.image} alt={it.alt} />
              <div className="card-body">
                <h3>{it.title}</h3>
                <p>{it.text}</p>
                <span className="card-arrow" aria-hidden="true">
                  Try it →
                </span>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
