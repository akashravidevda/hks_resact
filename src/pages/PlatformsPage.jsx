import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';
import ExtractedTree from '../components/shared/ExtractedTree';
import { useDownArrowMotion } from '../hooks/useDownArrowMotion';
import { useHashSpotlight } from '../hooks/useHashSpotlight';
import { useDataSwitcher } from '../hooks/useDataSwitcher';
import { PLATFORMS_DATA } from '../data/platforms';

export default function PlatformsPage({ route }) {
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
      {PLATFORMS_DATA.sections.map((sec, idx) => (
        <ExtractedTree key={idx} node={sec} keyIndex={idx} />
      ))}
    </SiteLayout>
  );
}
