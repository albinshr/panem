import type { District, GameFile, Person } from '../types/schema';
import type { FanChronicle } from './fan-chronicle/schema';
import archiveUrl from 'virtual:archive-url';

function all<T>(modules: Record<string, unknown>): T[] {
  return Object.values(modules) as T[];
}

let districts: District[] = [];
let games: GameFile[] = [];
let people: Person[] = [];
let districtById = new Map<string, District>();
let gameById = new Map<number, GameFile>();
let personById = new Map<string, Person>();

function index() {
  districts.sort((a, b) => {
    const aKey = a.id === 'capitol' ? 99 : Number(a.id);
    const bKey = b.id === 'capitol' ? 99 : Number(b.id);
    return aKey - bKey;
  });
  games.sort((a, b) => a.id - b.id);
  people.sort((a, b) => a.name.localeCompare(b.name));

  districtById = new Map(districts.map((d) => [d.id, d]));
  gameById = new Map(games.map((g) => [g.id, g]));
  personById = new Map(people.map((p) => [p.id, p]));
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

/** Client only: load the archive before the first render or hydration. */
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

export async function getGame(n: number): Promise<GameFile | undefined> {
  return gameById.get(n);
}

export async function getDistrict(id: string): Promise<District | undefined> {
  return districtById.get(id);
}

export async function getPerson(id: string): Promise<Person | undefined> {
  return personById.get(id);
}

export async function listDistricts(): Promise<District[]> {
  return districts;
}

export async function listGames(): Promise<GameFile[]> {
  return games;
}

export async function listPeople(): Promise<Person[]> {
  return people;
}

export async function listDistrictVictors(districtId: string): Promise<Person[]> {
  const victors = people.filter(
    (p) =>
      p.districtId === districtId &&
      (p.gamesWon.length > 0 || (p.uncertain ?? []).includes('gamesWon')),
  );
  return victors.sort((a, b) => {
    const aYear = a.gamesWon.length > 0 ? Math.min(...a.gamesWon) : Infinity;
    const bYear = b.gamesWon.length > 0 ? Math.min(...b.gamesWon) : Infinity;
    return aYear - bYear;
  });
}

/** Synchronous snapshot of all records, used for prerendering and hydration. */
export function getArchiveSnapshot(): { districts: District[]; games: GameFile[]; people: Person[] } {
  return { districts, games, people };
}

// This wiki tells an alternative history. Its records are loaded per year on
// demand, and never enter the official rosters, victory counts or daily quiz.
const fanFiles = import.meta.glob<FanChronicle>('./fan-chronicle/*.json', { import: 'default' });
const fanPath = (year: number) => `./fan-chronicle/${String(year).padStart(3, '0')}.json`;
export const hasFanChronicle = (year: number) => Object.hasOwn(fanFiles, fanPath(year));
export async function getFanChronicle(year: number): Promise<FanChronicle | undefined> {
  return fanFiles[fanPath(year)]?.();
}
