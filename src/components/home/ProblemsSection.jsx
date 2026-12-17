import { useRef } from 'react';
import { HOME_DATA } from '../../data/home';
import { useMotionEntered } from '../../hooks/useMotionEntered';

export default function ProblemsSection() {
  const { problems } = HOME_DATA;
  const diagramRef = useRef(null);
  useMotionEntered(diagramRef);

  return (
    <section className="problems shell" id={problems.id} aria-labelledby={problems.headingId}>
      <h2 className="problems-heading" id={problems.headingId}>
        <span>{problems.headingSpans[0]}</span> <span>{problems.headingSpans[1]}</span>
      </h2>
      <p className="problems-intro">{problems.intro}</p>
      <div className="circuit-map">
        <div className="circuit-content">
          <svg
            ref={diagramRef}
            className="circuit-diagram"
            viewBox="444 373 552 354"
            width="552"
            height="354"
            preserveAspectRatio="none"
            role="img"
            aria-labelledby="circuit-title"
          >
            <title id="circuit-title">{problems.svgTitle}</title>
            <defs>
              <pattern id="circuit-dots" width="9" height="9" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.15" fill="currentColor" />
              </pattern>
              <radialGradient id="circuit-fade">
                <stop offset=".22" stopColor="white" />
                <stop offset="1" stopColor="white" stopOpacity="0" />
              </radialGradient>
              <mask id="circuit-mask" maskUnits="userSpaceOnUse" x="484" y="373" width="472" height="354">
                <ellipse cx="720" cy="550" rx="234" ry="177" fill="url(#circuit-fade)" />
              </mask>
            </defs>
            <rect x="484" y="373" width="472" height="354" fill="url(#circuit-dots)" mask="url(#circuit-mask)" opacity=".23" />
            <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
              <path
                d="M568 540V423Q568 381 610 381H631Q646 381 646 396V457 M872 540V423Q872 381 830 381H809Q794 381 794 396V457"
                strokeWidth="3"
                opacity=".25"
              />
              <path
                d="M609 540H595Q568 540 568 567V691Q568 739 616 739H824Q872 739 872 691V567Q872 540 845 540H831 M568 540V423Q568 381 610 381H663 M872 540V423Q872 381 830 381H777"
                strokeWidth="3.5"
              />
              <path
                className="circuit-spokes"
                d="M444 432H568 M444 550H568 M444 668H568 M872 432H996 M872 550H996 M872 668H996"
                strokeWidth="1.25"
                opacity=".52"
              />
              <path d="M609 540H647 M793 540H831" strokeWidth="5" />
              <path d="M647 540 765 476" strokeWidth="10" />
              <path d="M792 488Q805 508 800 525" strokeWidth="1.5" strokeDasharray="2 8" opacity=".65" />
            </g>
            <g fill="var(--paper)" stroke="currentColor" strokeWidth="2.5">
              <circle cx="568" cy="432" r="6.5" />
              <circle cx="872" cy="432" r="6.5" />
              <circle cx="568" cy="550" r="6.5" />
              <circle cx="872" cy="550" r="6.5" />
              <circle cx="568" cy="668" r="6.5" />
              <circle cx="872" cy="668" r="6.5" />
              <circle cx="663" cy="381" r="4" />
              <circle cx="777" cy="381" r="4" />
            </g>
            <g fill="var(--paper)" stroke="currentColor" strokeWidth="4">
              <circle cx="647" cy="540" r="9" />
              <circle cx="793" cy="540" r="9" />
            </g>
            <g className="circuit-caption" fill="currentColor" fontWeight="700" letterSpacing="1.2" textAnchor="middle">
              <text x="647" y="578">ENQUIRIES</text>
              <text x="793" y="578">CUSTOMERS</text>
            </g>
            <circle className="motion-circuit-pulse" cx="610" cy="540" r="6" fill="currentColor" stroke="var(--paper)" strokeWidth="2" aria-hidden="true" />
          </svg>
          <ul className="problems-list" role="list">
            {problems.items.map((item) => (
              <li key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="problems-close">{problems.close}</p>
    </section>
  );
}
