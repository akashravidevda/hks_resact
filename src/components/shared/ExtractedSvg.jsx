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
  'pattern-units': 'patternUnits',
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

function renderNode(node, idx) {
  if (node.type === 'text') return node.text;
  const Tag = node.tag;
  return (
    <Tag key={idx} {...toReactAttrs(node.attribs)}>
      {node.children ? node.children.map((ch, cIdx) => renderNode(ch, cIdx)) : null}
    </Tag>
  );
}

export default function ExtractedSvg({ svg }) {
  return (
    <svg {...toReactAttrs(svg.attribs)}>
      {svg.shapes.map((shape, idx) => renderNode(shape, idx))}
    </svg>
  );
}
