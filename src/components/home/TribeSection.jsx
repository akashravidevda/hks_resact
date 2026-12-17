import { HOME_DATA } from '../../data/home';

export default function TribeSection() {
  const { tribe } = HOME_DATA;
  return (
    <section className="editorial shell tribe-grid" id={tribe.id} aria-labelledby={tribe.headingId}>
      <div className="tribe-copy">
        <h2 id={tribe.headingId}>
          <span className="tribe-heading-count">{tribe.headingCount}</span>{' '}
          <span className="tribe-heading-topic">{tribe.headingTopic}</span>
          <svg className="tribe-community-icon" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
            <circle cx="32" cy="32" r="31" fill="#f4dce0" />
            <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="32" cy="15" r="3.5" />
              <path d="M25 25a7 7 0 0 1 14 0" />
              <circle cx="19" cy="37" r="3.5" />
              <path d="M12 47a7 7 0 0 1 14 0" />
              <circle cx="45" cy="37" r="3.5" />
              <path d="M38 47a7 7 0 0 1 14 0" />
              <path d="m24 23-5 8m21-8 5 8M28 44h8" strokeDasharray="1 3.3" opacity=".55" />
            </g>
          </svg>
        </h2>
        <p>{tribe.body}</p>
        <a className="section-link tribe-cta" href={tribe.cta.href} target={tribe.cta.target} rel={tribe.cta.rel}>
          {tribe.cta.label} <span aria-hidden="true">{tribe.cta.arrow}</span>
        </a>
        <nav className="tribe-socials" aria-label={tribe.socialsLabel}>
          {tribe.socialLinks.map((s) => (
            <a key={s.href} href={s.href}>
              {s.label}
            </a>
          ))}
        </nav>
      </div>
      <div className="editorial-dots" aria-hidden="true">
        <svg className="tribe-network" width="480" height="480" viewBox="0 0 480 480">
          <g stroke="currentColor" strokeWidth="3" fill="var(--paper)">
            <path d="M65 65 415 415M415 65 65 415" fill="none" />
            <circle cx="240" cy="240" r="122" />
            <circle cx="65" cy="65" r="45" />
            <circle cx="415" cy="65" r="45" />
            <circle cx="65" cy="415" r="45" />
            <circle cx="415" cy="415" r="45" />
          </g>
          <g stroke="currentColor" strokeWidth="3" fill="none" strokeLinejoin="round" strokeLinecap="round">
            <path d="M44 61h42l-6-12H50Zm3 0v22h13V71h10v12h13V61" />
            <path d="M415 52q-12-8-23-4v29q11-4 23 4 12-8 23-4V48q-11-4-23 4v29" />
            <path d="M45 413a20 15 0 1 1 9 13l-10 4 4-9a20 15 0 0 1-3-8Z" />
            <path d="M398 432v-8h8v8Zm13 0v-15h8v15Zm13 0v-22h8v22ZM396 416q18-3 37-23m-9 1 9-1-1 8" />
          </g>
          <g fill="currentColor">
            <circle cx="56" cy="413" r="1.8" />
            <circle cx="65" cy="413" r="1.8" />
            <circle cx="74" cy="413" r="1.8" />
            <text x="240" y="238" fontSize="71" fontWeight="800" textAnchor="middle">MBT</text>
            <text x="240" y="267" fontSize="15" fontWeight="700" letterSpacing="2" textAnchor="middle">MARATHI</text>
            <text x="240" y="287" fontSize="15" fontWeight="700" letterSpacing="2" textAnchor="middle">BUSINESS TRIBE</text>
          </g>
        </svg>
      </div>
    </section>
  );
}
