import { Link } from 'react-router-dom';
import SiteLayout from '../components/layout/SiteLayout';
import SeoHead from '../components/layout/SeoHead';

export default function NotFoundPage() {
  return (
    <SiteLayout bodyClass="preview-frame" mainClass="preview-page" mainId={null} skipLink={null}>
      <SeoHead
        title="Page Not Found | Kiran Hajare"
        description="The requested page could not be found."
        path="/404"
        noindex
      />
      <section className="preview-section shell" style={{ paddingBlock: '5rem' }}>
        <h1>Page not found</h1>
        <p style={{ marginTop: '1rem' }}>
          The page you requested does not exist.
        </p>
        <p style={{ marginTop: '1.5rem' }}>
          <Link className="preview-button solid" to="/">
            Return home
          </Link>
        </p>
      </section>
    </SiteLayout>
  );
}
