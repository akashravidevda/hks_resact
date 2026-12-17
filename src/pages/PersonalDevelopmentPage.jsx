import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import ExtractedTree from '../components/shared/ExtractedTree';
import { useDownArrowMotion } from '../hooks/useDownArrowMotion';
import { useHashSpotlight } from '../hooks/useHashSpotlight';
import { useDataSwitcher } from '../hooks/useDataSwitcher';
import { PERSONAL_DEV_DATA } from '../data/personalDevelopment';

export default function PersonalDevelopmentPage({ route }) {
  useDownArrowMotion();
  useHashSpotlight();
  useDataSwitcher();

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
      {PERSONAL_DEV_DATA.sections.map((sec, idx) => (
        <ExtractedTree key={idx} node={sec} keyIndex={idx} />
      ))}
    </SiteLayout>
  );
}
