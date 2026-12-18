import type { District, GameFile, Person } from '../types/schema';
import { buildPrimaryRecordSummaries, type RecordSummary } from '../features/archive/record-summary';
import type { FanChronicle } from './fan-chronicle/schema';
import { getCachedFanChronicle, primeFanChronicle } from './fan-chronicle/cache';
import archiveUrl from 'virtual:archive-url';
import fanCoverageManifest from 'virtual:fan-coverage';

export { getCachedFanChronicle, primeFanChronicle, subscribeFanChronicle } from './fan-chronicle/cache';

function all<T>(modules: Record<string, unknown>): T[] {
  return Object.values(modules) as T[];
}

let districts: District[] = [];
let games: GameFile[] = [];
let people: Person[] = [];
let recordSummaries: RecordSummary[] = [];

function index() {
  districts.sort((a, b) => {
    const aKey = a.id === 'capitol' ? 99 : Number(a.id);
    const bKey = b.id === 'capitol' ? 99 : Number(b.id);
    return aKey - bKey;
  });
  games.sort((a, b) => a.id - b.id);
  people.sort((a, b) => a.name.localeCompare(b.name));

  recordSummaries = buildPrimaryRecordSummaries(districts, games, people);
}

// The data is validated against the zod schemas at build time (scripts/validate.ts),
// so no runtime parsing happens here. The server build (SSR/prerender) inlines the
// JSON; the client fetches one hashed, immutably cached JSON asset instead
// (see scripts/vite-archive-data.mjs).
if (import.meta.env.SSR) {
  districts = all<District>(import.meta.glob('./districts/*.json', { eager: true, import: 'default' }));
  games = all<GameFile>(import.meta.glob('./games/*.json', { eager: true, import: 'default' }));
  people = all<Person>(import.meta.glob('./people/*.json', { eager: true, import: 'default' }));
  index();
}

/** Primary archive API: load once, then read synchronous snapshots and projections. */
export async function loadArchive(): Promise<void> {
  if (import.meta.env.SSR) return;
  const response = await fetch(archiveUrl);
  if (!response.ok) throw new Error(`Archive data: HTTP ${response.status}`);
  const data = (await response.json()) as {
    districts: District[];
    games: GameFile[];
    people: Person[];
  };
  ({ districts, games, people } = data);
  index();
}

/** Synchronous snapshot of all records, used for prerendering and hydration. */
export function getArchiveSnapshot(): { districts: District[]; games: GameFile[]; people: Person[] } {
  return { districts, games, people };
}

/** Small routable-record projection compiled once with each archive load. */
export function getArchiveRecordSummaries(): RecordSummary[] {
  return recordSummaries;
}

// Fan-chronicle API: full fan rosters stay lazy per year.
// Only the build server has the full alternate history. The client gets a URL
// manifest, NOT imported rosters (including for tiny victor-index files).
// Object.keys(glob) lets Vite list files without importing any of them in dev.
const fanPaths = new Set(Object.keys(import.meta.glob('./fan-chronicle/*.json')));
const fanPath = (year: number) => `./fan-chronicle/${String(year).padStart(3, '0')}.json`;
export const hasFanChronicle = (year: number) => fanPaths.has(fanPath(year));
export type FanAccountCoverage = 'edition' | 'victor-index';
export const fanChronicleCoverage = (year: number): FanAccountCoverage | undefined => fanCoverageManifest[year];

const pendingFan = new Map<number, Promise<FanChronicle>>();
export async function getFanChronicle(year: number): Promise<FanChronicle | undefined> {
  const cached = getCachedFanChronicle(year);
  if (cached) return cached;
  if (import.meta.env.SSR || !hasFanChronicle(year)) return undefined;
  let pending = pendingFan.get(year);
  if (!pending) {
    // A plain JSON request, unlike a rejected ES module import, can be retried.
    pending = (async () => {
      // Dev serves raw JSON directly. Do not evaluate the production URL glob:
      // its 75 tiny wrapper modules otherwise become 75 separate dev requests.
      const path = fanPath(year);
      const url = import.meta.env.DEV ? new URL(/* @vite-ignore */ path, import.meta.url).href
        : (await import('./fan-asset-urls')).default[path];
      const response = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(`Fan account ${year}: HTTP ${response.status}`);
      return primeFanChronicle(year, await response.json());
    })().finally(() => { pendingFan.delete(year); });
    pendingFan.set(year, pending);
  }
  return pending;
}
