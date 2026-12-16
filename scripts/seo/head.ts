import { DEFAULT_SITE_ORIGIN, SITE_NAME } from '../../src/config/site.ts';

export interface Page {
  path: string;
  canonicalPath?: string;
  title: string;
  description: string;
  label: string;
  parent?: { label: string; path: string };
  image: string;
  imageAlt: string;
  illustration?: { path: string; caption: string };
  collection?: boolean;
  article?: boolean;
  noindex?: boolean;
  /** schema.org entity the page is about (Person, Event, Place). */
  entity?: Record<string, unknown>;
  /** Records listed on a collection page. */
  items?: { name: string; path: string }[];
  /** ISO date of the last change to the page's data. */
  lastmod?: string;
}

/** An explicit origin override is for a different deployment, never a preview auto-detection. */
export function siteOrigin(override?: string): string {
  const url = new URL(override || DEFAULT_SITE_ORIGIN);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('VITE_SITE_URL must be an HTTP(S) origin without credentials, path, query, or fragment.');
  }
  return url.origin;
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function absoluteUrl(origin: string, path: string): string {
  if (!/^\/(?!\/)[\w/-]*(?:\.[\w-]+)?$/.test(path)) throw new Error(`Invalid site path: ${path}`);
  return new URL(path, origin).href;
}

export function renderHead(page: Page, origin: string, staging: boolean): string {
  const url = absoluteUrl(origin, page.canonicalPath ?? page.path), image = absoluteUrl(origin, page.image);
  const siteUrl = absoluteUrl(origin, '/'), websiteId = `${siteUrl}#website`;
  const crumbs = page.path === '/' ? [] : [
    { label: 'Home', url: siteUrl }, ...(page.parent ? [{ label: page.parent.label, url: absoluteUrl(origin, page.parent.path) }] : []),
    { label: page.label, url },
  ];
  const graph = [
    { '@type': 'WebSite', '@id': websiteId, name: SITE_NAME, url: siteUrl, inLanguage: 'en',
      ...(page.path === '/' ? { potentialAction: { '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${absoluteUrl(origin, '/search/')}?q={search_term_string}` },
        'query-input': 'required name=search_term_string' } } : {}) },
    { '@type': page.collection ? 'CollectionPage' : 'WebPage', '@id': `${url}#webpage`, url,
      name: page.title, description: page.description, inLanguage: 'en', isPartOf: { '@id': websiteId },
      ...(page.illustration ? { primaryImageOfPage: { '@type': 'ImageObject', contentUrl: absoluteUrl(origin, page.illustration.path), caption: page.illustration.caption } } : {}),
      ...(page.lastmod ? { dateModified: page.lastmod } : {}),
      ...(page.entity ? { mainEntity: { '@id': `${url}#entity` } } : {}),
      ...(page.items?.length ? { mainEntity: { '@type': 'ItemList', numberOfItems: page.items.length,
        itemListElement: page.items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, url: absoluteUrl(origin, item.path) })) } } : {}),
      ...(crumbs.length ? { breadcrumb: { '@id': `${url}#breadcrumb` } } : {}) },
    ...(page.entity ? [{ ...page.entity, '@id': `${url}#entity`, url }] : []),
    ...(crumbs.length ? [{ '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`, itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem', position: i + 1, name: c.label, item: c.url,
    })) }] : []),
  ];
  // Escape JSON for an HTML raw-text element, not for an HTML attribute.
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
  const meta = (attr: 'name' | 'property', key: string, value: string) => `<meta ${attr}="${key}" content="${esc(value)}" data-route-head>`;
  return [
    `<title data-route-head>${esc(page.title)}</title>`,
    meta('name', 'description', page.description),
    `<link rel="canonical" href="${esc(url)}" data-route-head>`,
    meta('name', 'robots', staging || page.noindex ? 'noindex,follow' : 'index,follow'),
    ...Object.entries({ 'og:site_name': SITE_NAME, 'og:type': page.entity?.['@type'] === 'Person' ? 'profile' : page.article ? 'article' : 'website',
      'og:title': page.title, 'og:description': page.description, 'og:url': url,
      'og:image': image, 'og:image:type': 'image/png', 'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': page.imageAlt,
    }).map(([key, value]) => meta('property', key, value)),
    ...Object.entries({ 'twitter:card': 'summary_large_image', 'twitter:title': page.title, 'twitter:description': page.description,
      'twitter:image': image, 'twitter:image:alt': page.imageAlt,
    }).map(([key, value]) => meta('name', key, value)),
    `<script id="route-jsonld" type="application/ld+json" data-route-head>${json}</script>`,
  ].join('\n    ');
}
