import { Link } from 'react-router-dom';
import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import FunnelExplorer from '../components/editorial/FunnelExplorer';
import ArticleLibrary from '../components/editorial/ArticleLibrary';
import { useDownArrowMotion } from '../hooks/useDownArrowMotion';
import { useHashSpotlight } from '../hooks/useHashSpotlight';
import { ARTICLES_DATA } from '../data/articles';

export default function ArticlesPage({ route }) {
  const { opening, library, cta } = ARTICLES_DATA;

  useDownArrowMotion();
  useHashSpotlight();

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
      <section className="ed-articles-opening" aria-labelledby={opening.headingId}>
        <div>
          <p className="launch-kicker">{opening.kicker}</p>
          <h1 id={opening.headingId}>
            {opening.headingLine1}
            <br />
            <em>
              {opening.headingEmLines[0]}
              <br />
              {opening.headingEmLines[1]}
            </em>
          </h1>
          <p>{opening.lead}</p>
          <a className="ed-button" href={opening.ctaHref}>
            {`${opening.ctaLabel} `}
            <span aria-hidden="true">{opening.ctaArrow}</span>
          </a>
        </div>
        <aside className="ed-reading-pick" aria-labelledby={opening.pick.headingId}>
          <p className="preview-kicker">{opening.pick.kicker}</p>
          <h2 id={opening.pick.headingId}>
            {opening.pick.headingLines[0]}
            <br />
            {opening.pick.headingLines[1]}
          </h2>
          <FunnelExplorer funnel={opening.pick.funnel} />
          <Link className="ed-text-link" to={opening.pick.to}>
            {`${opening.pick.linkLabel} `}
            <span aria-hidden="true">{opening.pick.linkArrow}</span>
          </Link>
        </aside>
      </section>
      <ArticleLibrary library={library} />
      <section className="preview-cta preview-tint">
        <h2>{cta.heading}</h2>
        <Link className="preview-button solid" to={cta.to}>
          {`${cta.label} `}
          <span aria-hidden="true">{cta.arrow}</span>
        </Link>
      </section>
    </SiteLayout>
  );
}
