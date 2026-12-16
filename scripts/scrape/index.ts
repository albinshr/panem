import { mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import {
  parseInfobox,
  parseVictorLinks,
  parseDistrict,
  parseSource,
  parseTributeTable,
  parseListedTributes,
  knownValue,
  victorIdentity,
  plainText,
  slugify,
  eraFor,
  pageUrl,
  ordinal,
  tributeIsLocal,
} from './wikitext.ts';

// Usage: npm run scrape -- [--dry-run] [--update] [--refresh]
//   default   create new person/game files; never edit existing ones
//   --update  write nothing to src/data; only report diffs vs the wiki
//   --dry-run write nothing to src/data
//   --refresh ignore the response cache
// Every run writes scripts/scrape/report.json.

const API = 'https://thehungergames.fandom.com/api.php';
const UA = 'panem-archives-scraper/1.0 (https://github.com/albinshr/panem; manual runs only)';
const THROTTLE_MS = 1100;
const cacheDir = join(import.meta.dirname, 'cache');
const reportFile = join(import.meta.dirname, 'report.json');
const dataDir = join(import.meta.dirname, '..', '..', 'src', 'data');
const peopleDir = join(dataDir, 'people');
const gamesDir = join(dataDir, 'games');

const args = process.argv.slice(2);
const refresh = args.includes('--refresh');
const update = args.includes('--update');
const write = !args.includes('--dry-run') && !update;

interface PageObject {
  title?: string;
  missing?: boolean;
  revisions?: Array<{ revid: number; slots: { main: { content: string } } }>;
}
interface BatchResponse {
  query?: { pages?: PageObject[]; redirects?: Array<{ from: string; to: string }> };
}
interface Src {
  title: string;
  url: string;
  revisionId: number;
}

let lastRequest = 0;
async function fetchBatch(titles: string[]): Promise<BatchResponse> {
  mkdirSync(cacheDir, { recursive: true });
  const key = createHash('md5').update(titles.join('|')).digest('hex').slice(0, 12);
  const cacheFile = join(cacheDir, `rev-${key}.json`);
  if (!refresh && existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, 'utf8'));
  const wait = lastRequest + THROTTLE_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequest = Date.now();
  const url =
    `${API}?action=query&prop=revisions&rvprop=ids|content&rvslots=main&format=json` +
    `&formatversion=2&redirects=1&titles=${encodeURIComponent(titles.join('|'))}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`API request failed: ${res.status} ${res.statusText}`);
  const json = (await res.json()) as BatchResponse;
  if (!Array.isArray(json.query?.pages)) throw new Error('MediaWiki returned no pages array; refusing to cache an incomplete response');
  writeFileSync(cacheFile, JSON.stringify(json));
  return json;
}

// Fetch pages by title; returns a map keyed by requested title (redirects resolved).
async function fetchPages(titles: string[]): Promise<Map<string, PageObject>> {
  const out = new Map<string, PageObject>();
  const unique = [...new Set(titles)];
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    const json = await fetchBatch(batch);
    const redirects = new Map((json.query?.redirects ?? []).map((r) => [r.from, r.to]));
    const byTitle = new Map((json.query?.pages ?? []).map((p) => [p.title, p]));
    for (const t of batch) {
      const page = byTitle.get(redirects.get(t) ?? t) ?? byTitle.get(t[0].toUpperCase() + t.slice(1));
      if (page?.revisions) out.set(t, page);
    }
  }
  return out;
}

const srcOf = (page: PageObject): Src => ({
  title: page.title!,
  url: pageUrl(page.title!),
  revisionId: page.revisions![0].revid,
});
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

const report = {
  generatedAt: new Date().toISOString(),
  mode: update ? 'update' : write ? 'create' : 'dry-run',
  created: { people: [] as string[], games: [] as string[] },
  diffs: [] as Array<{ file: string; field: string; local: unknown; wiki: unknown; source?: string }>,
  conflicts: [] as string[],
  skipped: [] as string[],
  missingPages: [] as number[],
  // Redirects and missing pages are gaps in the API, not proof a Games is undocumented.
  editorialYearsWithoutPage: [] as number[],
};
const diff = (file: string, field: string, local: unknown, wiki: unknown, source?: Src) =>
  report.diffs.push({ file, field, local, wiki, source: source?.url });

// ---- Games pages ----------------------------------------------------------
const N = 75;
const gameTitles = Array.from({ length: N }, (_, i) => `${ordinal(i + 1)} Hunger Games`);
const gamePages = await fetchPages(gameTitles);

interface VictorEntry {
  id: string;
  name: string;
  target: string;
  districtId: string;
  source: ReturnType<typeof parseSource>;
  uncertainName: boolean;
  years: Set<number>;
}
interface GameInfo {
  n: number;
  src: Src;
  params: Map<string, string>;
  victorIds: string[];
  roster: ReturnType<typeof parseTributeTable>;
}

const victors = new Map<string, VictorEntry>();
const games: GameInfo[] = [];
const missingPages: number[] = [];

for (let n = 1; n <= N; n++) {
  const page = gamePages.get(gameTitles[n - 1]);
  if (!page) {
    missingPages.push(n);
    report.missingPages.push(n);
    continue;
  }
  if (page.title !== gameTitles[n - 1]) {
    report.skipped.push(`${ordinal(n)}: no own page (redirects to "${page.title}")`);
    continue;
  }
  const content = page.revisions![0].slots.main.content;
  const params = parseInfobox(content);
  if (!params) {
    report.skipped.push(`${ordinal(n)}: no Games/Quell infobox found`);
    continue;
  }
  const info: GameInfo = { n, src: srcOf(page), params, victorIds: [], roster: parseTributeTable(content) };
  if (!info.roster.tributes.length) info.roster.tributes = parseListedTributes(content);
  games.push(info);
  const links = parseVictorLinks(params.get('victor') ?? '');
  if (links.length === 0) continue;
  const districtId = parseDistrict(params.get('district') ?? '');
  if (!districtId) {
    report.skipped.push(`${ordinal(n)}: victor(s) present but no District N link in district param`);
    continue;
  }
  const source = parseSource(params);
  for (const link of links) {
    const identity = victorIdentity(link);
    info.victorIds.push(identity.id);
    const existing = victors.get(identity.id);
    if (existing) existing.years.add(n);
    else
      victors.set(identity.id, {
        ...identity,
        target: link.target,
        districtId,
        source,
        years: new Set([n]),
      });
  }
}

// Victor pages, for per-person attribution.
const victorPages = await fetchPages([...victors.values()].map((v) => v.target));

// ---- People ---------------------------------------------------------------
interface ExistingPerson {
  file: string;
  id: string;
  name: string;
  districtId: string;
  gamesWon: number[];
}
const existingPeople: ExistingPerson[] = readdirSync(peopleDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: `src/data/people/${f}`, ...JSON.parse(readFileSync(join(peopleDir, f), 'utf8')) }));
const peopleById = new Map(existingPeople.map((p) => [p.id, p]));
const peopleByName = new Map(existingPeople.map((p) => [p.name.toLowerCase(), p]));
const personIds = new Set(peopleById.keys());
const resolvedId = new Map<string, string>(); // wiki victor id -> local person id

for (const v of [...victors.values()].sort((a, b) => Math.min(...a.years) - Math.min(...b.years))) {
  const years = [...v.years].sort((x, y) => x - y);
  const page = victorPages.get(v.target);
  const src = page ? srcOf(page) : games.find((g) => g.n === years[0])!.src;
  const local = peopleById.get(v.id) ?? peopleByName.get(v.name.toLowerCase());
  if (local) {
    resolvedId.set(v.id, local.id);
    if (local.id !== v.id) report.conflicts.push(`${v.id}: wiki victor matches existing person "${local.id}" by name only`);
    if (local.districtId !== v.districtId) diff(local.file, 'districtId', local.districtId, v.districtId, src);
    const missing = years.filter((y) => !local.gamesWon.includes(y));
    if (missing.length) diff(local.file, 'gamesWon', local.gamesWon, years, src);
    continue;
  }
  resolvedId.set(v.id, v.id);
  personIds.add(v.id);
  report.created.people.push(`${v.id} (${years.map(ordinal).join(', ')}, district ${v.districtId}, ${v.source})`);
  if (write) {
    const record: Record<string, unknown> = {
      id: v.id,
      name: v.name,
      districtId: v.districtId,
      gamesWon: years,
      source: v.source,
      sources: [src],
    };
    if (v.uncertainName) record.uncertain = ['name'];
    writeFileSync(join(peopleDir, `${v.id}.json`), JSON.stringify(record, null, 2) + '\n');
  }
}

// Existing people with gamesWon that the wiki does not list as victors there.
for (const p of existingPeople) {
  for (const y of p.gamesWon) {
    const g = games.find((x) => x.n === y);
    if (g && g.victorIds.length && !g.victorIds.some((id) => resolvedId.get(id) === p.id)) {
      report.conflicts.push(`${p.id}: local gamesWon includes ${ordinal(y)}, wiki victor(s) are ${g.victorIds.join(', ')}`);
    }
  }
}

// ---- Games ----------------------------------------------------------------
function mentorsOf(g: GameInfo) {
  return g.roster.mentors.map((m) => {
    const id = slugify(m.link.target);
    const personId = personIds.has(id) ? id : peopleByName.get((m.link.text ?? m.link.target).toLowerCase())?.id;
    const mentor: Record<string, unknown> = { name: m.link.text ?? m.link.target, districtId: m.districtId };
    if (personId) mentor.personId = personId;
    if (m.uncertain) mentor.uncertain = true;
    return mentor as { name: string; districtId: string; personId?: string; uncertain?: boolean };
  });
}

function notesOf(params: Map<string, string>): string | undefined {
  const parts: string[] = [];
  const type = plainText(params.get('type') ?? '');
  if (type && type.toLowerCase() !== 'regular') parts.push(type + '.');
  const gm = plainText(params.get('gamemaker') ?? '');
  if (gm) parts.push(`Head Gamemaker: ${gm}.`);
  const duration = plainText(params.get('duration') ?? '');
  if (duration) parts.push(`Duration: ${duration}.`);
  return parts.length ? parts.join(' ') : undefined;
}

for (const g of games) {
  const fileName = `${String(g.n).padStart(3, '0')}.json`;
  const path = join(gamesDir, fileName);
  const arena = knownValue(g.params.get('arena') ?? '');
  const victorIds = g.victorIds.map((id) => resolvedId.get(id)).filter((id): id is string => !!id && personIds.has(id));
  const mentors = mentorsOf(g);

  if (existsSync(path)) {
    const local = JSON.parse(readFileSync(path, 'utf8'));
    const file = `src/data/games/${fileName}`;
    if (arena && (!local.arena || norm(local.arena) !== norm(arena))) diff(file, 'arena', local.arena, arena, g.src);
    if (victorIds.length && [...victorIds].sort().join() !== [...local.victorIds].sort().join())
      diff(file, 'victorIds', local.victorIds, victorIds, g.src);
    const missingTributes = g.roster.tributes
      .filter((t) => !tributeIsLocal(t.link, t.districtId, local.tributes, norm))
      .map((t) => `${t.link.text ?? t.link.target} (D${t.districtId})`);
    if (missingTributes.length) diff(file, 'tributes (missing names)', null, missingTributes, g.src);
    if (mentors.length && !local.mentors) diff(file, 'mentors', undefined, mentors, g.src);
    if (!local.sources) diff(file, 'sources', undefined, [g.src], g.src);
    continue;
  }

  if (!victorIds.length && !arena && !g.roster.tributes.length) {
    report.skipped.push(`${ordinal(g.n)}: prose needs editorial review; no supported structured result`);
    continue;
  }
  report.created.games.push(`${fileName} (${victorIds.join(', ') || 'no victor'})`);
  if (write) {
    const record: Record<string, unknown> = {
      id: g.n,
      name: `${ordinal(g.n)} Hunger Games`,
      era: eraFor(g.n),
      year: g.n,
    };
    if (arena) record.arena = arena;
    record.victorIds = victorIds;
    // Each victor gets a winning tribute entry so the game links back to the person.
    const pad = String(g.n).padStart(3, '0');
    const tributes = victorIds.map((pid) => {
      const v = [...victors.values()].find((x) => resolvedId.get(x.id) === pid);
      const districtId = peopleById.get(pid)?.districtId ?? v!.districtId;
      const name = peopleById.get(pid)?.name ?? v!.name;
      return { id: `${pad}-${pid}`, name, districtId, gameId: g.n, personId: pid, source: parseSource(g.params) };
    });
    const placements: Array<{ tributeId: string; place?: number }> = tributes.map((t) => ({ tributeId: t.id, place: 1 }));
    const roster: Array<Record<string, unknown>> = [...tributes];
    for (const row of g.roster.tributes) {
      const name = row.link.text ?? row.link.target;
      const id = `${pad}-${slugify(row.link.target)}`;
      if (roster.some(t => t.id === id || (norm(String(t.name)) === norm(name) && t.districtId === row.districtId))) continue;
      // Roster tables combine book, draft and stage names. Never promote a newly
      // scraped name to book canon or assign a death or a placing from row order.
      roster.push({ id, name, gameId: g.n, districtId: row.districtId, source: 'fanon', uncertain: ['name'] });
      placements.push({ tributeId: id });
    }
    record.placements = placements;
    const notes = notesOf(g.params);
    if (notes) record.notes = notes;
    if (mentors.length) record.mentors = mentors;
    record.source = parseSource(g.params);
    record.sources = [g.src];
    record.tributes = roster;
    writeFileSync(path, JSON.stringify(record, null, 2) + '\n');
  }
}

// Existing people files without attribution.
for (const p of existingPeople) {
  const v = [...victors.values()].find((x) => resolvedId.get(x.id) === p.id);
  const page = v && victorPages.get(v.target);
  const data = JSON.parse(readFileSync(join(peopleDir, `${p.id}.json`), 'utf8'));
  if (page && !data.sources) diff(p.file, 'sources', undefined, [srcOf(page)], srcOf(page));
}

const parsedYearSet = new Set(games.map(g => g.n));
report.editorialYearsWithoutPage = readdirSync(gamesDir).filter(f => /^\d{3}\.json$/.test(f))
  .map(f => Number(f.slice(0, 3))).filter(n => !parsedYearSet.has(n)).sort((a,b) => a-b);

writeFileSync(reportFile, JSON.stringify(report, null, 2) + '\n');
console.log(`pages: ${games.length} games parsed, ${missingPages.length} missing (${missingPages.map(ordinal).join(', ')})`);
console.log(`created people (${report.created.people.length}):`);
for (const c of report.created.people) console.log(`  ${c}`);
console.log(`created games (${report.created.games.length}):`);
for (const c of report.created.games) console.log(`  ${c}`);
console.log(`diffs on existing files: ${report.diffs.length}`);
console.log(`conflicts (${report.conflicts.length}):`);
for (const c of report.conflicts) console.log(`  ${c}`);
console.log(`skipped (${report.skipped.length}):`);
for (const s of report.skipped) console.log(`  ${s}`);
console.log(`report: scripts/scrape/report.json${write ? '' : ' (nothing written to src/data)'}`);
