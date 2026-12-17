import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import ExtractedTree from '../components/shared/ExtractedTree';
import { TERMS_OF_SERVICE_DATA } from '../data/termsOfService';

export default function TermsOfServicePage({ route }) {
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
      {TERMS_OF_SERVICE_DATA.sections.map((sec, idx) => (
        <ExtractedTree key={idx} node={sec} keyIndex={idx} />
      ))}
    </SiteLayout>
  );
}
