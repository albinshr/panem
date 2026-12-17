import type { District, GameFile, Person } from '../../types/schema';
import { fanTributeYearFromId } from '../../data/fan-chronicle/ids';
import { selectionKey } from '../archive/selection';
import { FIRST_GAME, LAST_GAME, gameYears } from '../game/game-register';

export interface ProgressSegment {
  id: 'districts' | 'games' | 'people' | 'tributes' | 'fan-tributes';
  label: string;
  total: number;
  opened: number;
}

export interface ArchiveProgress {
  total: number;
  opened: number;
  percent: number;
  segments: ProgressSegment[];
}

export type FanIndexRow = [name: string, year: number, district: number | null, victor: number, id: string | null];

const segmentDefinitions = [
  { id: 'districts', label: 'Districts', prefix: 'district:' },
  { id: 'games', label: 'Games', prefix: 'game:' },
  { id: 'people', label: 'People', prefix: 'person:' },
  { id: 'tributes', label: 'Tributes', prefix: 'tribute:' },
  { id: 'fan-tributes', label: 'Fan tributes', prefix: 'fan-tribute:' },
] as const;

function addKey(keys: string[], seen: Set<string>, key: string): void {
  if (seen.has(key)) return;
  seen.add(key);
  keys.push(key);
}

function fanRowKey(row: FanIndexRow): string | null {
  if (!Array.isArray(row) || row.length !== 5) return null;
  const [name, year, district, victor, id] = row;
  if (typeof name !== 'string' || name.trim().length === 0) return null;
  if (!Number.isInteger(year) || year < FIRST_GAME || year > LAST_GAME) return null;
  if (district !== null && (!Number.isInteger(district) || district < 1 || district > 12)) return null;
  if (typeof victor !== 'number' || !Number.isFinite(victor)) return null;
  if (typeof id !== 'string' || fanTributeYearFromId(id) !== year) return null;
  return selectionKey({ type: 'fan-tribute', id });
}

function fanKeys(fanRows: FanIndexRow[] | undefined): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  if (!Array.isArray(fanRows)) return keys;
  for (const row of fanRows) {
    const key = fanRowKey(row);
    if (key) addKey(keys, seen, key);
  }
  return keys;
}

export function progressKeys(
  games: GameFile[],
  districts: District[],
  people: Person[],
  fanRows?: FanIndexRow[],
  fanCanonEnabled = false,
): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();

  for (const district of districts) {
    addKey(keys, seen, selectionKey({ type: 'district', id: district.id }));
  }
  for (const year of gameYears) {
    addKey(keys, seen, selectionKey({ type: 'game', id: year }));
  }
  for (const person of people) {
    addKey(keys, seen, selectionKey({ type: 'person', id: person.id }));
  }
  for (const game of games) {
    for (const tribute of game.tributes) {
      if (!tribute.personId) addKey(keys, seen, selectionKey({ type: 'tribute', id: tribute.id }));
    }
  }
  if (fanCanonEnabled) {
    for (const key of fanKeys(fanRows)) addKey(keys, seen, key);
  }
  return keys;
}

// Supplied fan rows define the current fan keys; full fan chronicles stay unloaded.
export function summarizeProgress(
  keys: string[],
  visited: string[],
  fanRows?: FanIndexRow[],
  fanCanonEnabled = false,
): ArchiveProgress {
  const validFanKeys = fanRows ? new Set(fanKeys(fanRows)) : null;
  const denominator: string[] = [];
  const denominatorSeen = new Set<string>();
  for (const key of keys) {
    if (typeof key !== 'string') continue;
    if (key.startsWith('fan-tribute:')) {
      if (!fanCanonEnabled) continue;
      if (validFanKeys && !validFanKeys.has(key)) continue;
    }
    addKey(denominator, denominatorSeen, key);
  }

  const visitedSet = new Set(visited);
  const counts = segmentDefinitions.map(() => ({ total: 0, opened: 0 }));
  for (const key of denominator) {
    const segmentIndex = segmentDefinitions.findIndex((segment) => key.startsWith(segment.prefix));
    if (segmentIndex < 0) continue;
    counts[segmentIndex].total += 1;
    if (visitedSet.has(key)) counts[segmentIndex].opened += 1;
  }

  const segments = segmentDefinitions.map((segment, index) => ({
    id: segment.id,
    label: segment.label,
    total: counts[index].total,
    opened: counts[index].opened,
  }));
  const total = segments.reduce((sum, segment) => sum + segment.total, 0);
  const opened = segments.reduce((sum, segment) => sum + segment.opened, 0);
  return {
    total,
    opened,
    percent: total === 0 ? 0 : Math.round((opened / total) * 100),
    segments,
  };
}
