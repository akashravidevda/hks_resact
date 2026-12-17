import { useState } from 'react';

export default function FaqAccordion({ id, headingId, headingText, groupName, items }) {
  const [answered, setAnswered] = useState({});

  const markAnswered = (idx) => {
    setAnswered((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }));
  };

  return (
    <section className="editorial shell faq-grid" id={id} aria-labelledby={headingId}>
      <div className="editorial-dots">
        <h2 id={headingId}>{headingText}</h2>
      </div>
      <div className="faq-list">
        {items.map((item, idx) => (
          <details
            key={item.question}
            name={groupName}
            open={item.defaultOpen || undefined}
            data-motion-answered={answered[idx] ? '' : undefined}
          >
            <summary onClick={() => markAnswered(idx)}>
              {item.question}
              <span className="motion-disclosure" aria-hidden="true"></span>
            </summary>
            <p>
              {item.segments.map((seg, sIdx) =>
                seg.type === 'link' ? (
                  <a key={sIdx} href={seg.href} target={seg.target} rel={seg.rel}>
                    {seg.text}
                  </a>
                ) : (
                  seg.text
                )
              )}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
