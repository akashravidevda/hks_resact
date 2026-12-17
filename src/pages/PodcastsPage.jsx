import { Link } from 'react-router-dom';
import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import ExtractedSvg from '../components/shared/ExtractedSvg';
import { useDownArrowMotion } from '../hooks/useDownArrowMotion';
import { useHashSpotlight } from '../hooks/useHashSpotlight';
import { PODCASTS_DATA } from '../data/podcasts';

export default function PodcastsPage({ route }) {
  const { opening, guide, close } = PODCASTS_DATA;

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
      <section className="ed-podcast-opening" aria-labelledby={opening.headingId}>
        <div className="ed-podcast-title">
          <p className="launch-kicker">{opening.kicker}</p>
          <h1 id={opening.headingId}>
            {opening.headingLine1}
            <br />
            <em>{opening.headingEm}</em>
          </h1>
          <p>{opening.lead}</p>
          <a className="ed-button" href={opening.ctaHref}>
            {`${opening.ctaLabel} `}
            <span aria-hidden="true">{opening.ctaArrow}</span>
          </a>
        </div>
        <ExtractedSvg svg={opening.waveSvg} />
        <aside className="ed-podcast-feature">
          <figure>
            <img src={opening.feature.img.src} alt={opening.feature.img.alt} />
            <figcaption>{opening.feature.caption}</figcaption>
          </figure>
          <div>
            <p className="preview-kicker">{opening.feature.kicker}</p>
            <h2>{opening.feature.title}</h2>
            <a className="ed-button" href={opening.feature.href}>
              <span className="launch-play" aria-hidden="true">{opening.feature.playIcon}</span>
              {` ${opening.feature.ctaLabel}`}
            </a>
          </div>
        </aside>
      </section>
      <section className="ed-episode-guide" aria-labelledby={guide.headingId}>
        <header className="ed-section-head">
          <h2 id={guide.headingId}>{guide.headingText}</h2>
          <p>{guide.lead}</p>
        </header>
        <ol>
          {guide.episodes.map((ep) => (
            <li key={ep.index}>
              <span className="ed-episode-index" aria-hidden="true">{ep.index}</span>
              <a className="launch-play" href={ep.href} aria-label={ep.ariaLabel}>
                <span aria-hidden="true">{ep.playIcon}</span>
              </a>
              <div>
                <p className="preview-kicker">{ep.kicker}</p>
                <h3 lang={ep.titleLang || undefined}>{ep.title}</h3>
                <p lang={ep.bodyLang || undefined}>{ep.body}</p>
              </div>
              <p className="launch-episode-time">{ep.time}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="launch-podcast-close" aria-labelledby={close.headingId}>
        <div>
          <h2 id={close.headingId}>
            {close.headingLines[0]}
            <br />
            {close.headingLines[1]}
          </h2>
          <Link to={close.to}>
            {`${close.linkLabel} `}
            <span aria-hidden="true">{close.linkArrow}</span>
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
}
