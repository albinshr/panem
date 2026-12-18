// Runs after `vite build` and `vite build --ssr`. Writes one static HTML file
// per route into dist/, plus sitemap.xml, robots.txt and 404.html.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { Resvg } from '@resvg/resvg-js';
import { faceImageUrl } from '../src/features/portraits/face.ts';
import { pageHeadUrl, type PageHeadPayload } from '../src/config/seo.ts';
import { absoluteUrl, esc, renderHead, siteOrigin, type Page } from './seo/head.ts';
import { gameLabel } from '../src/features/archive/format.ts';
import { SITE_NAME, SITE_DESCRIPTION, pageTitle } from '../src/config/site.ts';
import { gameYears } from '../src/features/game/game-register.ts';
import { EVIDENCE_LABELS, evidenceFor, type EvidenceRecord } from '../src/components/evidence.ts';
import type { District, GameFile, Person } from '../src/types/schema.ts';
import type { Theory } from '../src/data/theories/schema.ts';
import { fanTributeYearFromId } from '../src/data/fan-chronicle/ids.ts';
import type { RecordSummary } from '../src/features/archive/record-summary.ts';
import { buildMachineGuide, machineIndexSchema } from './machine-guide.ts';

type Selection =
  | { type: 'district'; id: string }
  | { type: 'game'; id: number }
  | { type: 'person'; id: string }
  | { type: 'tribute'; id: string }
  | { type: 'fan-tribute'; id: string };

const dist = resolve('dist');
const ssrDir = resolve('dist-ssr');
const site = siteOrigin(process.env.VITE_SITE_URL);
const staging = process.env.SEO_NOINDEX === '1';

const server = await import(pathToFileURL(join(ssrDir, 'entry-server.js')).href);
const { districts, games, people }: { districts: District[]; games: GameFile[]; people: Person[] } = server.getArchiveSnapshot();
const template = readFileSync(join(dist, 'index.html'), 'utf8');

const clip = (s: string, n = 160) => s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`;
const defaultCard = { image: '/og/default.png', imageAlt: `Interactive Hunger Games map of Panem and the ${SITE_NAME} archive.` };
const parent = { game: { label: 'Games', path: '/games/' }, district: { label: 'Districts', path: '/districts/' }, person: { label: 'People', path: '/people/' }, tribute: { label: 'People', path: '/people/' }, 'fan-tribute': { label: 'People', path: '/people/' } };

function selectionPage(selection: Selection, description: string, image: string, title?: string, noindex = false, extra: Partial<Page> = {}): Page {
  const label = server.selectionLabel(selection, games, districts, people);
  const identity = selection.type === 'person' || selection.type === 'tribute' || selection.type === 'fan-tribute';
  const fanYear = selection.type === 'fan-tribute' ? fanTributeYearFromId(selection.id) : null;
  const key = selection.type === 'fan-tribute' && fanYear != null ? `fan:${fanYear}:${selection.id}` : `${selection.type}:${selection.id}`;
  const illustration = identity ? { path: faceImageUrl(key), caption: `AI interpretation of ${label}; not an official likeness.` } : undefined;
  return { ...extra, illustration,
    path: server.selectionToPath(selection), label, title: pageTitle(title ?? label), description: clip(description), image,
    imageAlt: image === '/og/gaps.png' ? 'Missing Hunger Games record.' : `${title ?? label}, ${SITE_NAME} archive card.`,
    parent: parent[selection.type], article: true, noindex,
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
const personName = (id: string) => people.find((p) => p.id === id)?.name;
const list = (xs: string[]) => xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
/** Adds sentences of real record data while the description stays within 160 characters. */
function fit(base: string, ...extras: (string | false | undefined)[]) {
  let out = base;
  for (const extra of extras) if (extra && `${out} ${extra}`.length <= 160) out = `${out} ${extra}`;
  return out;
}

// Last commit date per data file; uncommitted or new files fall back to the build date.
const buildDate = new Date().toISOString().slice(0, 10);
const lastmods = new Map<string, string>();
try {
  let date = '';
  for (const line of execFileSync('git', ['log', '--format=@%cs', '--name-only', '--', 'src/data'], { encoding: 'utf8' }).split('\n')) {
    if (line.startsWith('@')) date = line.slice(1);
    else if (line && !lastmods.has(line)) lastmods.set(line, date);
  }
} catch { /* not a git checkout */ }
const dirty = new Set<string>();
try {
  for (const line of execFileSync('git', ['status', '--porcelain', '--', 'src/data'], { encoding: 'utf8' }).split('\n')) if (line) dirty.add(line.slice(3));
} catch { /* not a git checkout */ }
const lastmod = (file: string) => dirty.has(file) ? buildDate : lastmods.get(file) ?? buildDate;
const gameFile = (id: number) => `src/data/games/${String(id).padStart(3, '0')}.json`;
const fanFile = (id: number) => `src/data/fan-chronicle/${String(id).padStart(3, '0')}.json`;

type FanEdition = { year: number; title: string; label?: string; description: string; indexable: boolean };
const editions: FanEdition[] = server.getFanEditions();
const fanYearByPath = new Map(editions.map(e => [`/field-notes/${e.year}/`, e.year]));
const theories: Theory[] = server.getTheories();
const theoryIdByPath = new Map(theories.map(theory => [`/theories/${theory.id}/`, theory.id]));
const recordSummaries = server.getBuildRecordSummaries() as RecordSummary[];
const fanTributeRecords = server.getFanTributeRecords();
const summaryByKey = new Map(recordSummaries.map((summary) => [summary.key, summary]));
const summaryFor = (key: string) => {
  const summary = summaryByKey.get(key);
  if (!summary) throw new Error(`Missing record summary: ${key}`);
  return summary;
};
const summaryItems = (type: RecordSummary['type']) => recordSummaries.filter((summary) => summary.type === type)
  .map((summary) => ({ name: summary.title, path: summary.route }));

function sitePage(path: string, label: string, title: string, description: string, options: Partial<Page> = {}): Page {
  return { path, label, title: pageTitle(title), description, ...defaultCard, ...options };
}
const pages: Page[] = [
  sitePage('/', 'Home', 'Interactive Hunger Games map of Panem', SITE_DESCRIPTION),
  sitePage('/about/', 'About', 'Sources, maps and editorial notes', 'How this fan archive labels book canon, adaptations and theories, where the map comes from, how AI was used, and how to suggest a correction.'),
  sitePage('/timeline/', 'Timeline', 'Timeline of the Hunger Games', `Browse the first ${gameYears.length} Hunger Games in order, including the years with no surviving Games file.`, { collection: true, items: gameYears.map(year => ({ name: gameLabel(year), path: `/games/${year}/` })) }),
  sitePage('/search/', 'Search', 'Search the Hunger Games archive', 'Look up a tribute, victor, district or edition of the Hunger Games by name.', { noindex: true }),
  sitePage('/reading-room/', 'Reading room', 'Hunger Games reading room', 'Start with District 12, try the Daily Reaping, or open a record you haven’t read.'),
  sitePage('/arena/', 'Daily arena', 'Daily Hunger Games arena', 'Choose a fan-written tribute, send one sponsor gift, and reveal a generated Hunger Games what-if.', { noindex: true }),
  sitePage('/reaping/', 'Reaping Sixteen', 'Reaping Sixteen daily puzzle', 'Group sixteen canonical tribute and victor names into four hidden sets before the torches go out.', { noindex: true }),
  sitePage('/field-notes/', 'Fan archive', 'Fan-written Hunger Games chronology', 'Read the Hunger Games Archives Wiki’s own history of the Games, with its fan-created tributes and arenas kept separate from the novels and films.', { collection: true }),
  sitePage('/districts/', 'Districts', 'Districts of Panem in The Hunger Games', 'Browse the Capitol and all 13 districts of Panem. Open a Hunger Games district for its industry, map location, tributes, and victors.', { collection: true, items: summaryItems('district') }),
  sitePage('/games/', 'Games', 'The Hunger Games timeline by year', `Browse a timeline of the first ${gameYears.length} Hunger Games. Open a Games file to see what the books, films and other sources say about its tributes and outcome.`, { collection: true, items: games.map(g => ({ name: gameLabel(g.id), path: summaryFor(`game:${g.id}`).route })) }),
  sitePage('/people/', 'People', 'Hunger Games characters, tributes and victors', 'Look up Hunger Games characters, tributes, and victors by name or district, then follow their appearances across all 75 Games.', { collection: true, items: summaryItems('person') }),
  sitePage('/theories/', 'Theories', 'Hunger Games fan theories and open questions', 'Read evidence-reviewed Hunger Games theories, with book canon, film canon and inference kept separate.', { collection: true, items: summaryItems('theory') }),
  ...theories.map(theory => sitePage(`/theories/${theory.id}/`, theory.title, theory.title, clip(theory.summary), {
    parent: { path: '/theories/', label: 'Theories' }, article: true, lastmod: lastmod(`src/data/theories/${theory.id}.json`),
  })),
  ...editions.map(e => sitePage(`/field-notes/${e.year}/`, e.label ?? e.title, e.title, clip(e.description), {
    parent: { path: '/field-notes/', label: 'Fan archive' }, noindex: !e.indexable, article: true,
  })),
  ...districts.map((d) =>
    selectionPage(
      { type: 'district', id: d.id },
      (() => {
        const tributes = games.flatMap(g => g.tributes).filter(t => t.districtId === d.id).length;
        const victors = people.filter(p => p.districtId === d.id && p.gamesWon.length).map(p => p.name);
        return fit(describe(d, 'industry', `${d.name}: ${d.industry}.`), !/^unknown$/i.test(d.region) && `Region: ${d.region}.`,
          victors.length ? `${victors.length > 3 ? 'Victors include' : victors.length > 1 ? 'Victors:' : 'Victor:'} ${list(victors.slice(0, 3))}.` : undefined,
          tributes ? `${tributes} recorded tributes.` : undefined, 'Open the district map and its Games records.');
      })(),
      `/og/district/${d.id}.png`, d.id === 'capitol' ? 'The Capitol map | Hunger Games seat of government' : `${d.name} map | Hunger Games district of Panem`, false,
      { lastmod: lastmod(`src/data/districts/${d.id}.json`), entity: { '@type': 'Place', name: d.name,
        description: d.industry, containedInPlace: { '@type': 'Country', name: 'Panem' } } },
    ),
  ),
  ...games.map((g) => {
    const field = g.reaping ? 'reaping' : g.outcome ? 'outcome' : g.arenaAccount ? 'arenaAccount' : 'name';
    const primary = evidenceFor(g), detail = evidenceFor(g, field);
    const record = primary && primary !== detail ? `Games record: ${EVIDENCE_LABELS[primary]}. ` : '';
    const victors = g.victorIds.map(personName).filter((n): n is string => !!n);
    const arena = g.arena && evidenceFor(g, 'arena') ? g.arena : undefined;
    const facts = [victors.length ? `Victor: ${list(victors)}.` : undefined, arena ? `Arena: ${arena}.` : undefined,
      g.tributes.length ? `${g.tributes.length} tributes on record.` : undefined];
    const base = record + describe(g, field, g[field]!);
    const description = base.length > 160 ? fit(`${gameLabel(g.id)}.`, ...facts, clip(base, 160 - gameLabel(g.id).length - 2)) : fit(base, ...facts);
    return selectionPage({ type: 'game', id: g.id }, description, `/og/games/${g.id}.png`, undefined, false, {
      lastmod: lastmod(gameFile(g.id)),
      // The in-universe calendar is unknown, so the event carries no startDate.
      entity: { '@type': 'Event', name: gameLabel(g.id), ...(arena ? { location: { '@type': 'Place', name: arena } } : {}) },
    });
  }),
  ...gameYears
    .filter(id => !games.some((g: { id: number }) => g.id === id))
    .map(id => {
      const fan = editions.find(entry => entry.year === id);
      return selectionPage({ type: 'game', id }, fan?.description ?? `No sourced Games account is on file for the ${gameLabel(id)}.`, fan ? `/og/games/${id}.png` : '/og/gaps.png', undefined, true);
    }),
  ...people.map((p) =>
    selectionPage(
      { type: 'person', id: p.id },
      (() => {
        const reaped = games.filter(g => g.tributes.some(t => t.personId === p.id)).map(g => gameLabel(g.id));
        const facts = [`${p.name}, ${districtName(p.districtId)}.`,
          p.gamesWon.length ? `Victor of the ${list(p.gamesWon.map(gameLabel))}.` : reaped.length ? `Tribute in the ${list(reaped)}.` : undefined];
        const bio = describe(p, p.bio ? 'bio' : 'districtId', p.bio ?? `${p.name} of ${districtName(p.districtId)}.`);
        return p.bio ? fit(fit(facts.filter(Boolean).join(' ')), clip(bio, 158 - facts.filter(Boolean).join(' ').length)) : fit(bio, facts[1]);
      })(),
      `/og/person/${p.id}.png`, `${p.name} | Hunger Games character`, !p.bio && !p.gamesWon.length,
      { lastmod: lastmod(`src/data/people/${p.id}.json`), entity: { '@type': 'Person', name: p.name,
        homeLocation: { '@type': 'Place', name: districtName(p.districtId) } } },
    ),
  ),
  ...games.flatMap((g) =>
    g.tributes
      .filter((t) => !t.personId)
      .map((t) => {
        const title = `${t.name} | ${gameLabel(g.id)}`;
        // A roster-only entry repeats information already on the Games page. A biography
        // or a documented encounter gives this tribute an account of their own.
        const encounter = g.placements.some(p => p.killedBy === t.id || (p.tributeId === t.id && p.killedBy));
        return selectionPage({ type: 'tribute', id: t.id },
          describe(t, t.bio ? 'bio' : 'gameId', t.bio ?? `${t.name}, tribute from ${districtName(t.districtId)} in the ${gameLabel(g.id)}.`),
          `/og/tribute/${t.id}.png`, title, !t.bio && !encounter, { lastmod: lastmod(gameFile(g.id)),
            entity: { '@type': 'Person', name: t.name, homeLocation: { '@type': 'Place', name: districtName(t.districtId) } } });
      }),
  ),
  ...fanTributeRecords.map(({ entry, tribute }) => {
    const place = tribute.placement != null ? `${tribute.placement}` : tribute.placementRange?.join('–');
    const title = `${tribute.name} | ${gameLabel(entry.year)} fan account`;
    const standing = place ? `Placement: ${place}.` : 'Placement not listed.';
    const origin = tribute.district == null ? 'a fan-written tribute' : `a fan-written tribute from District ${tribute.district}`;
    return selectionPage({ type: 'fan-tribute', id: tribute.id },
      `${tribute.name}, ${origin} in the ${gameLabel(entry.year)}. ${standing}`,
      `/og/games/${entry.year}.png`, title, true, { lastmod: lastmod(fanFile(entry.year)),
        entity: { '@type': 'Person', name: tribute.name, ...(tribute.district == null ? {} : { homeLocation: { '@type': 'Place', name: `District ${tribute.district}` } }) } });
  }),
];

const machineGuide = buildMachineGuide({
  origin: site,
  summaries: recordSummaries,
  documentCount: pages.length,
  indexableDocumentCount: pages.filter((page) => !page.noindex).length,
  expectedCounts: {
    district: districts.length,
    game: gameYears.length,
    person: people.length,
    tribute: games.flatMap((game) => game.tributes).filter((tribute) => !tribute.personId).length,
    'fan-edition': editions.length,
    'fan-tribute': fanTributeRecords.length,
    theory: theories.length,
  },
});
writeFileSync(join(dist, 'llms.txt'), machineGuide.llmsTxt);
writeFileSync(join(dist, 'archive-index.json'), machineGuide.indexJson);
for (const file of machineGuide.summaryFiles) {
  const output = join(dist, file.path);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, file.content);
}
machineIndexSchema.parse(JSON.parse(readFileSync(join(dist, 'archive-index.json'), 'utf8')));

const baseTemplate = template
  .replace(/\s*<title\b[^>]*>[\s\S]*?<\/title>/i, '')
  .replace(/\s*<meta\s+(?:name="description"|property="og:[^"]+")[^>]*>/gi, '');
const staticTemplate = baseTemplate
  .replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*>[\s\S]*?<\/script>/gi, '')
  .replace(/<link\b[^>]*(?:rel="modulepreload"|\bdata-app-preload\b)[^>]*>/gi, '');

for (const page of pages) {
  if (!existsSync(join(dist, page.image))) throw new Error(`Missing share card: ${page.image}`);
  const head = renderHead(page, site, staging);
  const year = fanYearByPath.get(page.path);
  const theoryId = theoryIdByPath.get(page.path);
  const theoryIndex = page.path === '/theories/';
  const staticReading = year != null || theoryId != null || theoryIndex;
  if (!staticReading) {
    const metadata: PageHeadPayload = { head };
    const payloadFile = join(dist, pageHeadUrl(page.path));
    mkdirSync(dirname(payloadFile), { recursive: true });
    writeFileSync(payloadFile, JSON.stringify(metadata));
  }

  const initialFan = !staticReading && server.getInitialFanEdition(page.path);
  // Inert data outside the hydrated tree. Escape '<' so arbitrary story text
  // cannot terminate this element. No inline executable script or CSP exception.
  const fanSeed = initialFan ? `<script id="initial-fan-edition" type="application/json">${JSON.stringify(initialFan).replace(/</g, '\\u003c')}</script>` : '';
  const html = (staticReading ? staticTemplate : baseTemplate)
    .replace('</head>', () => `    ${head}\n  </head>`)
    .replace('<div id="root"></div>', () => year ? server.renderFanEdition(year)
      : theoryIndex ? server.renderTheoryIndex()
      : theoryId ? server.renderTheory(theoryId)
      : `<div id="root" data-page="${esc(page.path)}">${server.render(page.path)}</div>${fanSeed}`);
  const file = join(dist, page.path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

// A missing URL should never look like a valid archive record or load the atlas.
writeFileSync(join(dist, '404.html'), `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta name="theme-color" content="#101713"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="stylesheet" href="/not-found.css"><title>${esc(pageTitle('Page not found'))}</title></head><body><main><img src="/atlas-seal.svg" width="48" height="48" alt=""><p>${esc(SITE_NAME)} · 404</p><h1>Page not found</h1><p>There’s no archive record at this address.</p><nav><a href="/">Map</a><a href="/districts/">Districts</a><a href="/games/">Games</a><a href="/people/">People</a></nav></main></body></html>`);

const indexable = staging ? [] : pages.filter(p => !p.noindex && (!p.canonicalPath || p.path === p.canonicalPath));
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable.map(p => `  <url><loc>${esc(absoluteUrl(site, p.path))}</loc><lastmod>${p.lastmod ?? buildDate}</lastmod></url>`).join('\n')}\n</urlset>\n`);
// Let crawlers read noindex directives, including on a staging deployment.
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n${staging ? '' : `\nSitemap: ${absoluteUrl(site, '/sitemap.xml')}\n`}`);

writeFileSync(join(dist, 'apple-touch-icon.png'), new Resvg(readFileSync(resolve('public/favicon.svg'), 'utf8'), { fitTo: { mode: 'width', value: 180 } }).render().asPng());

// The worker is generated after the client build so its cache version and core
// asset list always describe this deployment. Runtime caching stays conservative:
// only pages and assets the reader actually uses are added after this core set.
const rootHtml = readFileSync(join(dist, 'index.html'), 'utf8');
const htmlAssets = Array.from(new Set(Array.from(rootHtml.matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g), (match) => match[1])));
const fontAssets = readdirSync(join(dist, 'assets')).filter((file) => file.endsWith('.woff2')).map((file) => `/assets/${file}`);
const coreUrls = Array.from(new Set(['/', '/atlas-seal.svg', '/favicon.svg', '/manifest.webmanifest', '/not-found.css', ...htmlAssets, ...fontAssets]));
let commit = 'build';
try { commit = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* not a git checkout */ }
const assetFingerprint = createHash('sha256').update(coreUrls.join('\n')).digest('hex').slice(0, 10);
const worker = readFileSync(resolve('scripts/service-worker-template.js'), 'utf8')
  .replace('__CACHE_VERSION__', `${commit}-${assetFingerprint}`.replace(/[^a-zA-Z0-9-]/g, '-'))
  .replace('__CORE_URLS__', JSON.stringify(coreUrls));
writeFileSync(join(dist, 'sw.js'), worker);

rmSync(ssrDir, { recursive: true, force: true });
console.log(`Prerendered ${pages.length} pages to dist/`);
