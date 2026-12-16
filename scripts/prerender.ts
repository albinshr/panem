// Runs after `vite build` and `vite build --ssr`. Writes one static HTML file
// per route into dist/, plus sitemap.xml, robots.txt and 404.html.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEFAULT_SITE_ORIGIN, SITE_NAME, SITE_DESCRIPTION, pageTitle } from '../src/config/site.ts';
import { gameYears } from '../src/features/game/game-register.ts';
import { EVIDENCE_LABELS, evidenceFor, type EvidenceRecord } from '../src/components/evidence.ts';
import type { District, GameFile, Person } from '../src/types/schema.ts';

type Selection =
  | { type: 'district'; id: string }
  | { type: 'game'; id: number }
  | { type: 'person'; id: string }
  | { type: 'tribute'; id: string };

const dist = resolve('dist');
const ssrDir = resolve('dist-ssr');
const site = (process.env.VITE_SITE_URL || process.env.CF_PAGES_URL || DEFAULT_SITE_ORIGIN).replace(/\/$/, '');

const server = await import(pathToFileURL(join(ssrDir, 'entry-server.js')).href);
const { districts, games, people }: { districts: District[]; games: GameFile[]; people: Person[] } = server.getArchiveSnapshot();
const template = readFileSync(join(dist, 'index.html'), 'utf8');

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clip = (s: string, n = 160) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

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
    title: pageTitle(label),
    description: clip(description),
    image,
    type: 'article',
  };
}

function describe(record: EvidenceRecord, field: string, text: string) {
  const basis = evidenceFor(record, field);
  const uncertain = Array.isArray(record.uncertain) && record.uncertain.includes(field);
  const label = basis ? EVIDENCE_LABELS[basis] : '';
  const source = [label, uncertain && basis !== 'inference' ? 'uncertain' : ''].filter(Boolean).join(', ');
  const name = record.fieldBasis?.name && evidenceFor(record, 'name');
  const nameNote = name && name !== basis ? `Name: ${EVIDENCE_LABELS[name]}. ` : '';
  return nameNote + (source ? `${source}: ` : '') + text;
}

const districtName = (id: string) => districts.find((d) => d.id === id)?.name ?? id;

const pages: Page[] = [
  { path: '/', title: pageTitle(), description: SITE_DESCRIPTION, image: '/og/default.png' },
  {
    path: '/timeline/',
    title: pageTitle('Timeline of the Hunger Games'),
    description: `Browse ${gameYears.length} years of the Hunger Games. See which years have surviving records.`,
    image: '/og/default.png',
  },
  {
    path: '/search/',
    title: pageTitle('Search the archive'),
    description: 'Search districts, Games, victors and tributes of Panem.',
    image: '/og/default.png',
  },
  { path: '/reading-room/', title: pageTitle('Reading room'), description: 'Start with District 12, answer the Daily Reaping, or open an unexplored record.', image: '/og/default.png' },
  { path: '/field-notes/', title: pageTitle('Fan archive'), description: 'Browse The Hunger Games Archives Wiki’s fan-written history, kept separate from the novels and films.', image: '/og/default.png' },
  { path: '/districts/', title: pageTitle('Districts'), description: 'Every district of Panem, with its industry.', image: '/og/default.png' },
  { path: '/games/', title: pageTitle('Hunger Games'), description: `Browse all ${gameYears.length} Hunger Games years, with sourced accounts and gaps marked.`, image: '/og/default.png' },
  { path: '/people/', title: pageTitle('People'), description: 'Find tributes, victors, and other people of Panem by name or district.', image: '/og/default.png' },
  ...districts.map((d) =>
    selectionPage(
      { type: 'district', id: d.id },
      describe(d, 'industry', `${d.name} of Panem: ${d.industry}.`),
      `/og/district/${d.id}.png`,
    ),
  ),
  ...games.map((g) => {
    const field = g.reaping ? 'reaping' : g.outcome ? 'outcome' : g.arenaAccount ? 'arenaAccount' : 'name';
    const primary = evidenceFor(g), detail = evidenceFor(g, field);
    const record = primary && primary !== detail ? `Games record: ${EVIDENCE_LABELS[primary]}. ` : '';
    return selectionPage({ type: 'game', id: g.id }, record + describe(g, field, g[field]!), `/og/games/${g.id}.png`);
  }),
  ...gameYears
    .filter(id => !games.some((g: { id: number }) => g.id === id))
    .map(id => selectionPage({ type: 'game', id }, 'This year has no full Games file in the archive.', '/og/gaps.png')),
  ...people.map((p) =>
    selectionPage(
      { type: 'person', id: p.id },
      describe(p, p.bio ? 'bio' : 'districtId', p.bio ?? `${p.name} of ${districtName(p.districtId)}.`),
      `/og/person/${p.id}.png`,
    ),
  ),
  ...games.flatMap((g) =>
    g.tributes
      .filter((t) => !t.personId)
      .map((t) =>
        selectionPage(
          { type: 'tribute', id: t.id },
          describe(t, t.bio ? 'bio' : 'gameId', t.bio ?? `${t.name}, tribute from ${districtName(t.districtId)} in the ${g.name}.`),
          `/og/tribute/${t.id}.png`,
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
    `<meta property="og:site_name" content="${esc(SITE_NAME)}" />`,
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
    .replace('<div id="root"></div>', `<div id="root" data-page="${esc(renderPath)}">${server.render(renderPath)}</div>`);
}

for (const page of pages) {
  const file = page.path === '/' ? join(dist, 'index.html') : join(dist, page.path.slice(1), 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, renderPage(page, page.path));
}

// A missing URL should never look like a valid archive record or load the atlas.
writeFileSync(join(dist, '404.html'), `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><link rel="stylesheet" href="/not-found.css"><title>${esc(pageTitle('Page not found'))}</title></head><body><main><img src="/atlas-seal.svg" width="48" height="48" alt=""><p>${esc(SITE_NAME)} · 404</p><h1>Page not found</h1><p>There’s no archive record at this address.</p><nav><a href="/">Map</a><a href="/districts/">Districts</a><a href="/games/">Games</a><a href="/people/">People</a></nav></main></body></html>`);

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
