import { useState } from 'react';
import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import ExtractedTree from '../components/shared/ExtractedTree';
import { useDownArrowMotion } from '../hooks/useDownArrowMotion';
import { useHashSpotlight } from '../hooks/useHashSpotlight';
import { useDataSwitcher } from '../hooks/useDataSwitcher';
import { BUSINESS_DEV_DATA } from '../data/businessDevelopment';

export default function BusinessDevelopmentPage({ route }) {
  const [answered, setAnswered] = useState({});

  useDownArrowMotion();
  useHashSpotlight();
  useDataSwitcher();

  let faqIdx = 0;
  const enhanceNode = (node, props) => {
    if (node.tag === 'details') {
      const idx = faqIdx++;
      return {
        props: {
          ...props,
          'data-motion-answered': answered[idx] ? '' : undefined,
        },
        children: node.children?.map((ch, cIdx) => {
          if (ch.type === 'tag' && ch.tag === 'summary') {
            return (
              <ExtractedTree
                key={cIdx}
                node={ch}
                keyIndex={cIdx}
                enhanceNode={(sNode, sProps) =>
                  sNode.tag === 'summary'
                    ? { props: { ...sProps, onClick: () => setAnswered((prev) => (prev[idx] ? prev : { ...prev, [idx]: true })) } }
                    : null
                }
              />
            );
          }
          return <ExtractedTree key={cIdx} node={ch} keyIndex={cIdx} />;
        }),
      };
    }
    return null;
  };

  return (
    <SiteLayout
      bodyClass={route.bodyClass}
      mainClass={route.mainClass}
      mainId={route.mainId}
      skipLink={route.skipLink}
    >
      <SeoHead
        title={route.title}
        description={route.description}
        path={route.path}
      />
      {BUSINESS_DEV_DATA.sections.map((sec, idx) => (
        <ExtractedTree key={idx} node={sec} enhanceNode={enhanceNode} keyIndex={idx} />
      ))}
    </SiteLayout>
  );
}
