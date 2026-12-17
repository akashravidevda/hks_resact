import { Link } from 'react-router-dom';

const ATTR_MAP = {
  class: 'className',
  tabindex: 'tabIndex',
  fetchpriority: 'fetchPriority',
  viewbox: 'viewBox',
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
  pathlength: 'pathLength',
  enctype: 'encType',
  autocomplete: 'autoComplete',
};

function toReactProps(attribs = {}) {
  const out = {};
  for (const [k, v] of Object.entries(attribs)) {
    const mapped = ATTR_MAP[k] || ATTR_MAP[k.toLowerCase()] || k;
    if (mapped === 'open' || mapped === 'hidden' || mapped === 'required') out[mapped] = true;
    else if (mapped === 'checked') out.defaultChecked = true;
    else out[mapped] = v;
  }
  return out;
}

export default function ExtractedTree({ node, enhanceNode, keyIndex = 0 }) {
  if (!node) return null;
  if (node.type === 'text') return node.text;

  const Tag = node.tag;
  let props = toReactProps(node.attribs);
  let children = node.children
    ? node.children.map((ch, idx) => <ExtractedTree key={idx} node={ch} enhanceNode={enhanceNode} keyIndex={idx} />)
    : null;

  if (enhanceNode) {
    const enhanced = enhanceNode(node, props, children);
    if (enhanced) {
      if (enhanced.props) props = enhanced.props;
      if (enhanced.children !== undefined) children = enhanced.children;
      if (enhanced.replace) return enhanced.replace;
    }
  }

  if (Tag === 'a' && props.href && props.href.startsWith('/') && props.download === undefined) {
    const { href, ...rest } = props;
    return (
      <Link key={keyIndex} to={href} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <Tag key={keyIndex} {...props}>
      {children}
    </Tag>
  );
}
