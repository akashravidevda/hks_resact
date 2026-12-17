import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

export default function ArticleLibrary({ library }) {
  const [topic, setTopic] = useState('');
  const [mounted, setMounted] = useState(false);
  const [statusText, setStatusText] = useState('');
  const indexRef = useRef(null);
  const animRef = useRef(null);

  useEffect(() => {
    setMounted(true);
    return () => animRef.current?.cancel();
  }, []);

  const handleFilterChange = (nextTopic) => {
    setTopic(nextTopic);
    const count = library.articles.filter((a) => nextTopic === '' || a.topic === nextTopic).length;
    setStatusText(count === 1 ? '1 article shown.' : `${count} articles shown.`);
    const el = indexRef.current;
    if (el && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && el.animate) {
      animRef.current?.cancel();
      animRef.current = el.animate([{ opacity: 0.82 }, { opacity: 1 }], {
        duration: 140,
        easing: 'cubic-bezier(.23, 1, .32, 1)',
      });
    }
  };

  return (
    <section className="ed-reading-library" aria-labelledby={library.headingId}>
      <header className="ed-section-head">
        <h2 id={library.headingId}>{library.headingText}</h2>
        <p className="launch-reading-note">{library.note}</p>
      </header>
      <div className="launch-reading-layout">
        <div className="launch-reading-controls">
          <label className="article-filter" hidden={!mounted}>
            {`${library.selectLabel}\n            `}
            <select
              id="preview-article-filter"
              value={topic}
              onChange={(e) => handleFilterChange(e.target.value)}
            >
              {library.options.map((opt) => (
                <option key={opt.value} value={opt.value === '' ? '' : undefined}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="launch-topic-buttons" aria-label={library.fieldsetLabel} hidden={!mounted}>
            <legend>{library.fieldsetLegend}</legend>
            {library.options.map((opt) => (
              <label key={opt.value}>
                <input
                  type="radio"
                  name="article-topic"
                  value={opt.value}
                  checked={topic === opt.value}
                  onChange={(e) => handleFilterChange(e.target.value)}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </fieldset>
        </div>
        <p className="motion-sr-only" id="article-filter-status" aria-live="polite">
          {statusText}
        </p>
        <div ref={indexRef} className="ed-reading-index">
          {library.articles.map((art) => (
            <article
              key={art.title}
              className={art.className || undefined}
              data-article-topic={art.topic}
              hidden={mounted && topic !== '' && art.topic !== topic}
            >
              <p className="preview-kicker">{art.kicker}</p>
              <h3>{art.title}</h3>
              <p>{art.body}</p>
              <Link className="ed-text-link" to={art.to}>
                {`${art.linkLabel} `}
                <span aria-hidden="true">{art.linkArrow}</span>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
