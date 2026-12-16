import {
  DistrictSchema,
  GameFileSchema,
  PersonSchema,
  type District,
  type GameFile,
  type Person,
} from '../types/schema';

function parseAll<T>(modules: Record<string, unknown>, schema: { parse: (v: unknown) => T }): T[] {
  return Object.values(modules).map((raw) => schema.parse(raw));
}

const districts = parseAll(
  import.meta.glob('./districts/*.json', { eager: true, import: 'default' }),
  DistrictSchema,
);
const games = parseAll(
  import.meta.glob('./games/*.json', { eager: true, import: 'default' }),
  GameFileSchema,
);
const people = parseAll(
  import.meta.glob('./people/*.json', { eager: true, import: 'default' }),
  PersonSchema,
);

districts.sort((a, b) => {
  const aKey = a.id === 'capitol' ? 99 : Number(a.id);
  const bKey = b.id === 'capitol' ? 99 : Number(b.id);
  return aKey - bKey;
});
games.sort((a, b) => a.id - b.id);
people.sort((a, b) => a.name.localeCompare(b.name));

const districtById = new Map(districts.map((d) => [d.id, d]));
const gameById = new Map(games.map((g) => [g.id, g]));
const personById = new Map(people.map((p) => [p.id, p]));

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
