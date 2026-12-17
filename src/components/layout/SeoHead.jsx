import { useEffect } from 'react';
import { DEFAULT_OG_IMAGE, PRODUCTION_DOMAIN } from '../../data/navigation';

const PERSON_SCHEMA = {
  '@type': 'Person',
  '@id': `${PRODUCTION_DOMAIN}/#person`,
  name: 'Kiran Hajare',
  alternateName: ['hellokiransheth', 'Hello Kiran Sheth'],
  url: PRODUCTION_DOMAIN,
  image: `${PRODUCTION_DOMAIN}${DEFAULT_OG_IMAGE}`,
  jobTitle: 'Digital Marketing Expert & Growth Strategist',
  sameAs: [
    'https://www.instagram.com/hellokiransheth/',
    'https://www.youtube.com/@hellokiransheth',
    'https://www.facebook.com/hellokiransheth/',
    'https://in.linkedin.com/in/hellokiransheth',
  ],
};

export default function SeoHead({
  title,
  description,
  path = '/',
  noindex = false,
  ogImage = DEFAULT_OG_IMAGE,
  breadcrumbs,
}) {
  const canonicalPath = path === '/' ? '' : path.replace(/\/+$/, '');
  const canonicalUrl = `${PRODUCTION_DOMAIN}${canonicalPath || '/'}`;
  const fullImageUrl = ogImage.startsWith('http') ? ogImage : `${PRODUCTION_DOMAIN}${ogImage}`;

  const graph = [
    {
      '@type': 'WebSite',
      '@id': `${PRODUCTION_DOMAIN}/#website`,
      url: `${PRODUCTION_DOMAIN}/`,
      name: 'Kiran Hajare',
      publisher: { '@id': `${PRODUCTION_DOMAIN}/#person` },
    },
    PERSON_SCHEMA,
  ];

  if (breadcrumbs && breadcrumbs.length > 0) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((b, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: b.name,
        item: `${PRODUCTION_DOMAIN}${b.path === '/' ? '/' : b.path}`,
      })),
    });
  }

  const jsonLdString = !noindex
    ? JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
    : null;

  useEffect(() => {
    const existing = document.head.querySelector('script[data-seo-jsonld="true"]');
    if (!jsonLdString) {
      if (existing) existing.remove();
      return;
    }
    const script = existing || document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-seo-jsonld', 'true');
    script.textContent = jsonLdString;
    if (!existing) document.head.appendChild(script);
  }, [jsonLdString]);

  return (
    <>
      <title>{title}</title>
      {description && <meta name="description" content={description} />}
      {noindex ? (
        <meta name="robots" content="noindex, nofollow" />
      ) : (
        <link rel="canonical" href={canonicalUrl} />
      )}
      <meta property="og:type" content="website" />
      <meta property="og:title" content={title} />
      {description && <meta property="og:description" content={description} />}
      {!noindex && <meta property="og:url" content={canonicalUrl} />}
      <meta property="og:image" content={fullImageUrl} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      {description && <meta name="twitter:description" content={description} />}
      <meta name="twitter:image" content={fullImageUrl} />
      {import.meta.env.SSR && jsonLdString && (
        <script type="application/ld+json" data-seo-jsonld="true">
          {jsonLdString}
        </script>
      )}
    </>
  );
}
