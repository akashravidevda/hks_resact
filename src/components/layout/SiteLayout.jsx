import { useEffect } from 'react';
import Header from './Header';
import Footer from './Footer';

export default function SiteLayout({
  children,
  bodyClass = '',
  mainClass = '',
  mainId = null,
  skipLink = null,
}) {
  useEffect(() => {
    if (bodyClass) {
      document.body.className = bodyClass;
    } else {
      document.body.removeAttribute('class');
    }
  }, [bodyClass]);

  return (
    <>
      {skipLink && (
        <a className={skipLink.className || 'ed-skip'} href={skipLink.href}>
          {skipLink.text}
        </a>
      )}
      <Header />
      <main
        className={mainClass || undefined}
        id={mainId || undefined}
        tabIndex={mainId ? -1 : undefined}
      >
        {children}
      </main>
      <Footer />
    </>
  );
}
