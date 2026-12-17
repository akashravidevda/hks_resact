import { HOME_DATA } from '../../data/home';

export default function SystemSection() {
  const { system } = HOME_DATA;
  return (
    <section className="editorial shell" id={system.id} aria-labelledby={system.headingId}>
      <h2 id={system.headingId}>{system.headingText}</h2>
      <p className="section-lead">{system.lead}</p>
      <ul className="learning-method" role="list">
        {system.methods.map((m) => (
          <li key={m.title}>
            <h3>{m.title}</h3>
            <p>{m.body}</p>
          </li>
        ))}
      </ul>
      <div className="syllabus">
        <div className="editorial-dots">
          <h3>{system.syllabusHeading}</h3>
        </div>
        <dl>
          {system.syllabus.map((item) => (
            <div key={item.term}>
              <dt>{item.term}</dt>
              <dd>{item.description}</dd>
            </div>
          ))}
        </dl>
      </div>
      <a className="section-link system-link" href={system.cta.href} target={system.cta.target} rel={system.cta.rel}>
        {system.cta.label} <span aria-hidden="true">{system.cta.arrow}</span>
      </a>
    </section>
  );
}
