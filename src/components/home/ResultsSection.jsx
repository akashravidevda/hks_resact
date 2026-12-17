import { HOME_DATA } from '../../data/home';

export default function ResultsSection() {
  const { results } = HOME_DATA;
  return (
    <section className="editorial shell" id={results.id} aria-labelledby={results.headingId}>
      <div className="results-heading">
        <h2 id={results.headingId}>
          {results.headingLines[0]}
          <br />
          {results.headingLines[1]}
        </h2>
        <p className="results-total editorial-dots">
          <strong>{results.totalStrong}</strong> {results.totalSuffix}
        </p>
      </div>
      <ul className="result-cases" aria-label={results.casesLabel} role="list">
        {results.cases.map((c) => (
          <li key={c.title}>
            <h3>{c.title}</h3>
            <p>
              <strong>{c.strongLine}</strong>
            </p>
            <p>{c.body}</p>
          </li>
        ))}
      </ul>
      <ul className="result-quotes" aria-label={results.quotesLabel} role="list">
        {results.quotes.map((q) => (
          <li key={q.cite}>
            <blockquote>
              <p>{q.quote}</p>
            </blockquote>
            <cite>{q.cite}</cite>
          </li>
        ))}
      </ul>
      <p className="results-note">{results.note}</p>
    </section>
  );
}
