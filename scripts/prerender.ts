// Runs after `vite build` and `vite build --ssr`. Writes one static HTML file
// per route into dist/, plus sitemap.xml, robots.txt and 404.html.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

type Selection =
  | { type: 'district'; id: string }
  | { type: 'game'; id: number }
  | { type: 'person'; id: string }
  | { type: 'tribute'; id: string };

const dist = resolve('dist');
const ssrDir = resolve('dist-ssr');
const site = (process.env.VITE_SITE_URL ?? 'https://panem.pages.dev').replace(/\/$/, '');

const server = await import(pathToFileURL(join(ssrDir, 'entry-server.js')).href);
const { districts, games, people } = server.getArchiveSnapshot();
const template = readFileSync(join(dist, 'index.html'), 'utf8');

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clip = (s: string, n = 160) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const defaultDescription =
  'Explore the districts, Hunger Games, victors, and tributes of Panem in an interactive archive.';

interface Page {
  path: string;
  title: string;
  description: string;
  image: string;
  type?: string;
}

function selectionPage(selection: Selection, description: string, image: string): Page {
  const label = server.selectionLabel(selection, games, districts, people);
  return {
    path: server.selectionToPath(selection),
    title: `${label} — Panem Archives`,
    description: clip(description),
    image,
    type: 'article',
  };
}

const districtName = (id: string) => districts.find((d: { id: string }) => d.id === id)?.name ?? id;

const pages: Page[] = [
  { path: '/', title: 'Panem Archives', description: defaultDescription, image: '/og/default.png' },
  {
    path: '/timeline',
    title: 'Timeline of the Hunger Games — Panem Archives',
    description: 'Every Hunger Games from the 1st to the 75th, with victors and arenas.',
    image: '/og/default.png',
  },
  {
    path: '/search',
    title: 'Search the archive — Panem Archives',
    description: 'Search districts, Games, victors and tributes of Panem.',
    image: '/og/default.png',
  },
  { path: '/districts', title: 'Districts — Panem Archives', description: 'Every district of Panem, with its industry.', image: '/og/default.png' },
  { path: '/games', title: 'Hunger Games — Panem Archives', description: 'Every Hunger Games in the archive, by number and year.', image: '/og/default.png' },
  { path: '/people', title: 'People — Panem Archives', description: 'Victors and other people of Panem, by district and Games won.', image: '/og/default.png' },
  ...districts.map((d: { id: string; name: string; industry: string; region: string }) =>
    selectionPage(
      { type: 'district', id: d.id },
      `${d.name} of Panem: ${d.industry}. Region: ${d.region}.`,
      `/og/district/${d.id}.png`,
    ),
  ),
  ...games.map((g: { id: number; name: string; year: number; arena?: string }) =>
    selectionPage(
      { type: 'game', id: g.id },
      `${g.name}, held in year ${g.year}${g.arena ? `. Arena: ${g.arena}` : ''}. Tributes, placements and victors.`,
      `/og/games/${g.id}.png`,
    ),
  ),
  ...people.map((p: { id: string; name: string; districtId: string; bio?: string }) =>
    selectionPage(
      { type: 'person', id: p.id },
      p.bio ?? `${p.name} of ${districtName(p.districtId)}.`,
      `/og/person/${p.id}.png`,
    ),
  ),
  ...games.flatMap((g: { tributes: { id: string; name: string; districtId: string; personId?: string; bio?: string }[]; name: string }) =>
    g.tributes
      .filter((t) => !t.personId)
      .map((t) =>
        selectionPage(
          { type: 'tribute', id: t.id },
          t.bio ?? `${t.name}, tribute from ${districtName(t.districtId)} in the ${g.name}.`,
          `/og/default.png`,
        ),
      ),
  ),
];

function headFor(page: Page, canonical: boolean): string {
  const url = `${site}${page.path}`;
  // Only point at cards that were actually generated; otherwise use the default card.
  const image = `${site}${existsSync(join(dist, page.image)) ? page.image : '/og/default.png'}`;
  const tags = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}" />`,
    canonical ? `<link rel="canonical" href="${esc(url)}" />` : '<meta name="robots" content="noindex" />',
    `<meta property="og:site_name" content="Panem Archives" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:type" content="${page.type ?? 'website'}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
  ];
  return tags.map((t) => `    ${t}`).join('\n');
}

// Strip the template's generic SEO tags; each page gets its own.
const baseTemplate = template
  .replace(/\s*<title>[\s\S]*?<\/title>/, '')
  .replace(/\s*<meta\s+(name="description"|property="og:[^"]+")[^>]*>/g, '');

function renderPage(page: Page, renderPath: string, canonical = true): string {
  return baseTemplate
    .replace('</head>', `${headFor(page, canonical)}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${server.render(renderPath)}</div>`);
}

for (const page of pages) {
  const file = page.path === '/' ? join(dist, 'index.html') : join(dist, page.path.slice(1), 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, renderPage(page, page.path));
}

// 404 renders the home view client-side; App falls back to home for unknown paths.
writeFileSync(
  join(dist, '404.html'),
  renderPage(
    { path: '/404', title: 'Page not found — Panem Archives', description: defaultDescription, image: '/og/default.png' },
    '/',
    false,
  ),
);

const today = new Date().toISOString().slice(0, 10);
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .map((p) => `  <url><loc>${esc(`${site}${p.path}`)}</loc><lastmod>${today}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`,
);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);

rmSync(ssrDir, { recursive: true, force: true });
console.log(`Prerendered ${pages.length} pages to dist/`);
