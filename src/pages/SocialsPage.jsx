import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import ExtractedSvg from '../components/shared/ExtractedSvg';
import { SOCIALS_DATA } from '../data/socials';

export default function SocialsPage({ route }) {
  const { hero, gridLabel, channels } = SOCIALS_DATA;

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
      <section className="preview-hero center preview-dots social-hero">
        <h1 className="preview-serif">{hero.heading}</h1>
        <p>{hero.lead}</p>
      </section>
      <div className="preview-grid two ruled social-grid" aria-label={gridLabel}>
        {channels.map((ch) => (
          <article id={ch.id} key={ch.id}>
            <span className="preview-icon" aria-hidden="true">
              <ExtractedSvg svg={ch.svg} />
            </span>
            <div>
              <p className="preview-tag">{ch.tag}</p>
              <h2 className="preview-serif">{ch.name}</h2>
              <p>{ch.handle}</p>
              <p className="social-metric">{ch.metric}</p>
              <a className="preview-button solid" href={ch.href}>
                {`${ch.ctaLabel} `}
                <span aria-hidden="true">{ch.ctaArrow}</span>
              </a>
            </div>
          </article>
        ))}
      </div>
    </SiteLayout>
  );
}
