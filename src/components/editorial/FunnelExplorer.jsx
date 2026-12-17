import { useEffect, useState } from 'react';

const SVG_ATTR_MAP = {
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-dasharray': 'strokeDasharray',
  'stroke-opacity': 'strokeOpacity',
  'text-anchor': 'textAnchor',
  'letter-spacing': 'letterSpacing',
  'font-size': 'fontSize',
  'font-weight': 'fontWeight',
  'stop-color': 'stopColor',
  'stop-opacity': 'stopOpacity',
  patternunits: 'patternUnits',
  patterntransform: 'patternTransform',
  class: 'className',
};

function toReactAttrs(attribs = {}) {
  const out = {};
  for (const [k, v] of Object.entries(attribs)) {
    out[SVG_ATTR_MAP[k] || SVG_ATTR_MAP[k.toLowerCase()] || k] = v;
  }
  return out;
}

export default function FunnelExplorer({ funnel, onStageChange }) {
  const [stage, setStage] = useState(funnel.initialStage || '0');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const selectStage = (nextStage) => {
    setStage(nextStage);
    onStageChange?.(nextStage);
  };

  const renderFunnelNode = (node, idx) => {
    if (node.type === 'text') return node.text;
    const Tag = node.tag;
    const attrs = toReactAttrs(node.attribs);
    const shapeStage = node.attribs?.['data-funnel-shape'];
    if (shapeStage !== undefined) {
      if (stage === shapeStage) attrs['data-active'] = '';
      else delete attrs['data-active'];
    }
    return (
      <Tag key={idx} {...attrs}>
        {node.children ? node.children.map((ch, cIdx) => renderFunnelNode(ch, cIdx)) : null}
      </Tag>
    );
  };

  return (
    <div className="launch-funnel" data-funnel="" data-stage={stage}>
      <svg {...toReactAttrs(funnel.svg.attribs)}>
        {funnel.svg.shapes.map((shape, idx) => renderFunnelNode(shape, idx))}
      </svg>
      <div className="funnel-controls" hidden={!mounted}>
        <p id={funnel.instructionsId}>{funnel.instructionsText}</p>
        <div className="funnel-choices" role="group" aria-labelledby={funnel.instructionsId}>
          {funnel.steps.map((step) => (
            <button
              key={step.stage}
              type="button"
              data-funnel-step={step.stage}
              aria-pressed={stage === step.stage ? 'true' : 'false'}
              aria-controls={step.ariaControls}
              onClick={() => selectStage(step.stage)}
            >
              {step.label}
            </button>
          ))}
        </div>
      </div>
      <div className="funnel-explanations" id={funnel.explanationsId} aria-live="polite" aria-atomic="true">
        {funnel.panels.map((panel) => (
          <section
            key={panel.stage}
            data-funnel-panel={panel.stage}
            hidden={mounted && stage !== panel.stage}
          >
            <h3>{panel.title}</h3>
            <p>{panel.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
