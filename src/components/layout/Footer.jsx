import { Link, useLocation } from 'react-router-dom';
import { FOOTER_COLUMNS, LEGAL_LINKS } from '../../data/navigation';

export default function Footer() {
  const { pathname } = useLocation();
  return (
    <footer className="site-footer">
      <div className="footer-inner shell">
        <div className="footer-top">
          <div>
            <Link className="footer-brand" to="/" aria-label="Hello Kiran Sheth, home">
              <img
                className="brand-art"
                src="/assets/images/brand/hello-kiran-sheth.webp"
                width="600"
                height="600"
                alt=""
                loading="lazy"
              />
            </Link>
            <p className="footer-description">
              More admissions. Better conversions.
              <br />
              Helping educational institutes grow.
            </p>
          </div>
          <nav className="footer-links" aria-label="Footer navigation">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.heading}>
                <h2>{col.heading}</h2>
                <ul role="list">
                  {col.links.map((link) => (
                    <li key={link.to}>
                      <Link
                        to={link.to}
                        aria-current={pathname === link.to ? 'page' : undefined}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="footer-utility">
          <nav className="footer-legal" aria-label="Legal and contact">
            {LEGAL_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                aria-current={pathname === link.to ? 'page' : undefined}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <p>© 2026 Kiran Hajare</p>
        </div>
        <p className="footer-credit">
          Designed &amp; Developed By <a href="https://kaxon.in/">KAXON</a>
        </p>
      </div>
    </footer>
  );
}
