import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import ExtractedTree from '../components/shared/ExtractedTree';
import { PRIVACY_POLICY_DATA } from '../data/privacyPolicy';

export default function PrivacyPolicyPage({ route }) {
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
      {PRIVACY_POLICY_DATA.sections.map((sec, idx) => (
        <ExtractedTree key={idx} node={sec} keyIndex={idx} />
      ))}
    </SiteLayout>
  );
}
