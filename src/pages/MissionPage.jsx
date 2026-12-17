import { useRef } from 'react';
import { Link } from 'react-router-dom';
import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import ExtractedSvg from '../components/shared/ExtractedSvg';
import { useMotionEntered } from '../hooks/useMotionEntered';
import { useDownArrowMotion } from '../hooks/useDownArrowMotion';
import { useHashSpotlight } from '../hooks/useHashSpotlight';
import { MISSION_DATA } from '../data/mission';

export default function MissionPage({ route }) {
  const { opening, quote, method, cta } = MISSION_DATA;
  const stepsRef = useRef(null);

  useMotionEntered(stepsRef);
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
      <section className="ed-mission-opening" aria-labelledby={opening.headingId}>
          <div>
            <h1 id={opening.headingId}>
              {opening.headingPrefix}
              <em>{opening.headingEm}</em>
            </h1>
            <p>{opening.lead}</p>
          </div>
          <div ref={stepsRef} className="launch-steps" aria-hidden="true">
            {Array.from({ length: opening.stepsCount }, (_, idx) => (
              <i key={idx}></i>
            ))}
          </div>
          <aside className="ed-mission-target">
            <p>{opening.target.kicker}</p>
            <strong>
              {opening.target.number}
              <span>{opening.target.plus}</span>
            </strong>
            <p>{opening.target.body}</p>
            <a className="ed-button" href={opening.target.ctaHref}>
              {`${opening.target.ctaLabel} `}
              <span aria-hidden="true">{opening.target.ctaArrow}</span>
            </a>
          </aside>
        </section>
        <figure className="ed-mission-quote">
          <blockquote>{quote.text}</blockquote>
          <figcaption>
            <Link to={quote.to}>
              {`${quote.author} `}
              <span aria-hidden="true">{quote.arrow}</span>
            </Link>
          </figcaption>
        </figure>
        <section className="ed-mission-method" aria-labelledby={method.headingId}>
          <header className="ed-section-head">
            <h2 id={method.headingId}>{method.headingText}</h2>
            <p>{method.lead}</p>
          </header>
          <div className="ed-mission-pillars">
            {method.pillars.map((pillar) => (
              <article key={pillar.title}>
                <span className="preview-icon" aria-hidden="true">
                  <ExtractedSvg svg={pillar.svg} />
                </span>
                <h3>{pillar.title}</h3>
                <p>{pillar.body}</p>
              </article>
            ))}
          </div>
          <ul className="preview-stats launch-mission-stats" aria-label={method.statsLabel}>
            {method.stats.map((s) => (
              <li key={s.label}>
                <strong>{s.strong}</strong>
                {s.label}
              </li>
            ))}
          </ul>
        </section>
        <section className="preview-cta framed preview-tint">
          <h2>{cta.heading}</h2>
          <a className="preview-button solid" href={cta.href}>
            {`${cta.label} `}
            <span aria-hidden="true">{cta.arrow}</span>
          </a>
        </section>
    </SiteLayout>
  );
}
