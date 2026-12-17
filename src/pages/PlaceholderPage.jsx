import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';

export default function PlaceholderPage({ route }) {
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
      <section className="shell" style={{ paddingBlock: '4rem' }}>
        <p>Phase 1 foundation placeholder: {route.path}</p>
      </section>
    </SiteLayout>
  );
}
