import { Link } from 'react-router-dom';
import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import { useHashSpotlight } from '../hooks/useHashSpotlight';
import { BOOKS_DATA } from '../data/books';

export default function BooksPage({ route }) {
  useHashSpotlight();
  const { opening, collection, cta } = BOOKS_DATA;

  return (
    <SiteLayout
      bodyClass={route.bodyClass}
      mainClass={route.mainClass}
      mainId={route.mainId}
      skipLink={route.skipLink}
    >
      <SeoHead
        title={route.title}
        description={route.description}
        path={route.path}
      />
      <section className="ed-books-opening" aria-labelledby={opening.headingId}>
        <div className="ed-books-title">
          <h1 id={opening.headingId}>
            {opening.headingLines[0]}
            <br />
            <em>{opening.headingLines[1]}</em>
          </h1>
          <p>{opening.author}</p>
        </div>
        <div className="ed-book-display" aria-label={opening.displayLabel}>
          {opening.covers.map((c) => (
            <a key={c.href} href={c.href} className="launch-book">
              <img src={c.img.src} width={c.img.width} height={c.img.height} alt={c.img.alt} />
              <span>{c.title}</span>
            </a>
          ))}
        </div>
      </section>
      <section className="ed-book-collection" aria-labelledby={collection.headingId}>
        <header className="ed-section-head">
          <h2 id={collection.headingId}>{collection.headingText}</h2>
          <p>{collection.lead}</p>
        </header>
        <div className="ed-book-list">
          {collection.entries.map((entry) => (
            <article className="ed-book-entry" id={entry.id} key={entry.id}>
              <span className="ed-book-index" aria-hidden="true">{entry.index}</span>
              <div>
                <p className="preview-kicker">{entry.kicker}</p>
                <h2>{entry.title}</h2>
                <p className="product-tagline">{entry.tagline}</p>
              </div>
              <p>{entry.description}</p>
              <Link className="ed-text-link" to={entry.to}>
                {`${entry.linkLabel} `}
                <span aria-hidden="true">{entry.linkArrow}</span>
              </Link>
            </article>
          ))}
        </div>
      </section>
      <section className="preview-cta preview-tint">
        <h2>{cta.heading}</h2>
        <Link className="preview-button solid" to={cta.to}>
          {cta.label} <span aria-hidden="true">{cta.arrow}</span>
        </Link>
      </section>
    </SiteLayout>
  );
}
