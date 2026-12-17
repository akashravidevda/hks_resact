import { Link } from 'react-router-dom';
import { HOME_DATA } from '../../data/home';

export default function HeroSection() {
  const { hero } = HOME_DATA;
  return (
    <section className="hero shell">
      <h1 className="name">
        <span>{hero.nameSpans[0]}</span> <span>{hero.nameSpans[1]}</span>
      </h1>
      <div className="visual" aria-hidden="true">
        <div className="halftone"></div>
        <div className="portrait-window">
          <img
            className={hero.portrait.className}
            src={hero.portrait.src}
            width={hero.portrait.width}
            height={hero.portrait.height}
            alt={hero.portrait.alt}
            fetchPriority={hero.portrait.fetchPriority}
          />
        </div>
      </div>
      <div className="copy">
        <p>{hero.copy}</p>
        <Link className="story" to={hero.storyLink.to}>
          {hero.storyLink.label} <span aria-hidden="true">{hero.storyLink.arrow}</span>
        </Link>
      </div>
      <ul className="metrics" role="list" aria-label={hero.metricsLabel}>
        {hero.metrics.map((m) => (
          <li key={m.label}>
            <strong>{m.value}</strong>
            <span>{m.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
