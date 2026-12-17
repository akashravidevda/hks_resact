import { useCallback, useEffect, useRef, useState } from 'react';
import { useHashSpotlight } from '../../hooks/useHashSpotlight';

export default function TimelineSection({ timeline }) {
  const sectionRef = useRef(null);
  const itemRefs = useRef([]);
  const [tracking, setTracking] = useState(false);
  const [activeIdx, setActiveIdx] = useState(null);

  const handleSpotlight = useCallback((id) => {
    if (id === timeline.headingId) setActiveIdx(0);
  }, [timeline.headingId]);

  useHashSpotlight(handleSpotlight);

  useEffect(() => {
    setTracking(true);
    let frame = 0;

    const updateTimeline = () => {
      frame = 0;
      const sec = sectionRef.current;
      if (!sec) return;
      const middle = window.innerHeight * 0.5;
      const bounds = sec.getBoundingClientRect();
      if (bounds.bottom < middle || bounds.top > middle) return;
      const found = itemRefs.current.findIndex((el) => el && el.getBoundingClientRect().bottom >= middle);
      if (found !== -1) setActiveIdx(found);
    };

    const queueTimelineUpdate = () => {
      if (!frame) frame = requestAnimationFrame(updateTimeline);
    };

    window.addEventListener('scroll', queueTimelineUpdate, { passive: true });
    window.addEventListener('resize', queueTimelineUpdate);
    updateTimeline();

    return () => {
      window.removeEventListener('scroll', queueTimelineUpdate);
      window.removeEventListener('resize', queueTimelineUpdate);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="ed-timeline"
      aria-labelledby={timeline.headingId}
      data-motion-tracking={tracking ? '' : undefined}
    >
      <header>
        <h2 id={timeline.headingId}>
          {timeline.headingLines[0]}
          <br />
          {timeline.headingLines[1]}
        </h2>
        <p>{timeline.lead}</p>
      </header>
      <ol role="list">
        {timeline.items.map((item, idx) => (
          <li
            key={item.year}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            data-motion-current={activeIdx === idx ? '' : undefined}
          >
            {item.isTime ? (
              <time className="ed-year" dateTime={item.dateTime}>
                {item.year}
              </time>
            ) : (
              <span className="ed-year">{item.year}</span>
            )}
            <div>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
