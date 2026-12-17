import { Link } from 'react-router-dom';
import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import TimelineSection from '../components/editorial/TimelineSection';
import { MY_STORY_DATA } from '../data/myStory';

export default function MyStoryPage({ route }) {
  const { opening, prologue, stats, timeline, next } = MY_STORY_DATA;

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
      <section className="ed-story-opening" aria-labelledby={opening.headingId}>
        <div className="ed-story-title">
          <p className="ed-story-label">{opening.label}</p>
          <h1 id={opening.headingId}>
            {opening.headingLines[0]}
            <br />
            {opening.headingLines[1]}
            <em>
              {opening.headingLines[2]}
              <br />
              {opening.headingLines[3]}
            </em>
          </h1>
          <p>{opening.lead}</p>
          <a className="ed-button" href={opening.cta.href}>
            {opening.cta.label} <span aria-hidden="true">{opening.cta.arrow}</span>
          </a>
        </div>
        <figure className="ed-story-portrait">
          <img
            src={opening.portrait.src}
            alt={opening.portrait.alt}
            width={opening.portrait.width}
            height={opening.portrait.height}
            fetchPriority={opening.portrait.fetchPriority}
          />
          <figcaption>{opening.portrait.caption}</figcaption>
        </figure>
      </section>
      <section className="ed-story-prologue" aria-labelledby={prologue.headingId}>
        <h2 id={prologue.headingId}>{prologue.headingText}</h2>
        <div className="ed-prose">
          {prologue.paragraphs.map((text, idx) => (
            <p key={idx}>{text}</p>
          ))}
          <blockquote>{prologue.blockquote}</blockquote>
        </div>
      </section>
      <ul className="story-stats" role="list" aria-label={stats.ariaLabel}>
        {stats.items.map((item) => (
          <li key={item.label}>
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
      <TimelineSection timeline={timeline} />
      <div className="ed-next">
        <p>{next.prompt}</p>
        <Link to={next.to}>
          {next.label} <span aria-hidden="true">{next.arrow}</span>
        </Link>
      </div>
    </SiteLayout>
  );
}
