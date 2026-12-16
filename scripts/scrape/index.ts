import { mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import {
  parseInfobox,
  parseVictorLinks,
  parseDistrict,
  parseSource,
  victorIdentity,
  ordinal,
} from './wikitext.ts';

const API = 'https://thehungergames.fandom.com/api.php';
const UA = 'panem-archives-scraper (https://github.com/albinshr/panem)';
const cacheDir = join(import.meta.dirname, 'cache');
const peopleDir = join(import.meta.dirname, '..', '..', 'src', 'data', 'people');

const args = process.argv.slice(2);
const refresh = args.includes('--refresh');
const dryRun = args.includes('--dry-run');

interface PageObject {
  title?: string;
  missing?: boolean;
  revisions?: Array<{ slots: { main: { content: string } } }>;
}

interface BatchResponse {
  query?: { pages?: PageObject[] };
}

async function fetchBatch(titles: string[]): Promise<BatchResponse> {
  mkdirSync(cacheDir, { recursive: true });
  const key = createHash('md5').update(titles.join('|')).digest('hex').slice(0, 12);
  const cacheFile = join(cacheDir, `batch-${key}.json`);
  if (!refresh && existsSync(cacheFile)) {
    return JSON.parse(readFileSync(cacheFile, 'utf8'));
  }
  const url =
    `${API}?action=query&prop=revisions&rvprop=content&rvslots=main&format=json` +
    `&formatversion=2&redirects=1&titles=${encodeURIComponent(titles.join('|'))}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`API request failed: ${res.status} ${res.statusText}`);
  const json = (await res.json()) as BatchResponse;
  writeFileSync(cacheFile, JSON.stringify(json, null, 2));
  return json;
}

interface VictorEntry {
  id: string;
  name: string;
  districtId: string;
  source: 'canon' | 'fanon';
  uncertainName: boolean;
  years: Set<number>;
}

interface ExistingPerson {
  file: string;
  id: string;
  name: string;
  gamesWon: number[];
  uncertain?: string[];
}

const titles = Array.from({ length: 75 }, (_, i) => `${ordinal(i + 1)} Hunger Games`);
const batches: string[][] = [];
for (let i = 0; i < titles.length; i += 50) batches.push(titles.slice(i, i + 50));

const pages: PageObject[] = [];
for (const batch of batches) {
  const json = await fetchBatch(batch);
  pages.push(...(json.query?.pages ?? []));
}

const found: Array<{ n: number; page: PageObject }> = [];
const missing: number[] = [];
for (let n = 1; n <= 75; n++) {
  const title = `${ordinal(n)} Hunger Games`;
  const page = pages.find((p) => p.title === title);
  if (page && page.revisions) found.push({ n, page });
  else missing.push(n);
}

const victors = new Map<string, VictorEntry>();
const skipped: string[] = [];

for (const { n, page } of found) {
  const content = page.revisions![0].slots.main.content;
  const params = parseInfobox(content);
  if (!params) {
    skipped.push(`${ordinal(n)}: no Games/Quell infobox found`);
    continue;
  }
  const victorValue = params.get('victor') ?? '';
  const links = parseVictorLinks(victorValue);
  if (links.length === 0) {
    skipped.push(`${ordinal(n)}: no victor (value: ${JSON.stringify(victorValue.slice(0, 60))})`);
    continue;
  }
  const districtId = parseDistrict(params.get('district') ?? '');
  if (!districtId) {
    skipped.push(`${ordinal(n)}: victor(s) present but no District N link in district param`);
    continue;
  }
  const source = parseSource(params);
  for (const link of links) {
    const identity = victorIdentity(link);
    const existing = victors.get(identity.id);
    if (existing) {
      existing.years.add(n);
    } else {
      victors.set(identity.id, {
        id: identity.id,
        name: identity.name,
        districtId,
        source,
        uncertainName: identity.uncertainName,
        years: new Set([n]),
      });
    }
  }
}

// merge/compare with existing people files
const existing: ExistingPerson[] = readdirSync(peopleDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => {
    const data = JSON.parse(readFileSync(join(peopleDir, f), 'utf8'));
    return { file: f, id: data.id, name: data.name, gamesWon: data.gamesWon, uncertain: data.uncertain };
  });
const existingById = new Map(existing.map((p) => [p.id, p]));
const existingByName = new Map(existing.map((p) => [p.name.toLowerCase(), p]));

const created: string[] = [];
const unchanged: string[] = [];
const conflicts: string[] = [];

for (const victor of [...victors.values()].sort((a, b) => Math.min(...a.years) - Math.min(...b.years))) {
  const years = [...victor.years].sort((x, y) => x - y);
  const byId = existingById.get(victor.id);
  if (byId) {
    const missingYears = years.filter((y) => !byId.gamesWon.includes(y));
    if (missingYears.length === 0) {
      unchanged.push(`${victor.id} (${years.map(ordinal).join(', ')})`);
    } else {
      conflicts.push(
        `${victor.id}: exists with gamesWon=${JSON.stringify(byId.gamesWon)} uncertain=${JSON.stringify(byId.uncertain ?? [])}, wiki says won ${missingYears.map(ordinal).join(', ')}`,
      );
    }
    continue;
  }
  const byName = existingByName.get(victor.name.toLowerCase());
  if (byName) {
    conflicts.push(
      `${victor.id}: name "${victor.name}" already used by existing person "${byName.id}" — not created`,
    );
    continue;
  }
  for (const year of years) {
    created.push(`${victor.id} (${ordinal(year)}, district ${victor.districtId}, ${victor.source})`);
  }
  if (!dryRun) {
    const record: Record<string, unknown> = {
      id: victor.id,
      name: victor.name,
      districtId: victor.districtId,
      gamesWon: years,
    };
    record.source = victor.source;
    if (victor.uncertainName) record.uncertain = ['name'];
    writeFileSync(join(peopleDir, `${victor.id}.json`), JSON.stringify(record, null, 2) + '\n');
  }
}

console.log(`pages: ${found.length} found, ${missing.length} missing (${missing.map(ordinal).join(', ')})`);
console.log(`\ncreated (${created.length}):`);
for (const c of created) console.log(`  ${c}`);
console.log(`\nunchanged (${unchanged.length}):`);
for (const u of unchanged) console.log(`  ${u}`);
console.log(`\nconflicts (${conflicts.length}):`);
for (const c of conflicts) console.log(`  ${c}`);
console.log(`\nskipped (${skipped.length}):`);
for (const s of skipped) console.log(`  ${s}`);
if (dryRun) console.log('\n(dry run — nothing written)');
