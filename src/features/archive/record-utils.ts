import type { Person } from '../../types/schema';
import { selectionKey, type ArchiveSelection } from './selection';

export interface RelatedRecordLink {
  selection: ArchiveSelection;
  label: string;
  meta?: string;
}

export function interleaveRecordLinks(groups: RelatedRecordLink[][]): RelatedRecordLink[] {
  const links: RelatedRecordLink[] = [];
  const length = Math.max(0, ...groups.map((group) => group.length));

  for (let index = 0; index < length; index += 1) {
    for (const group of groups) {
      const candidate = group[index];
      if (candidate) links.push(candidate);
    }
  }
  return links;
}

export function uniqueRecordLinks(
  candidates: Array<RelatedRecordLink | null | undefined>,
): RelatedRecordLink[] {
  const seen = new Set<string>();
  const links: RelatedRecordLink[] = [];

  for (const candidate of candidates) {
    if (!candidate) continue;
    const key = selectionKey(candidate.selection);
    if (seen.has(key)) continue;
    seen.add(key);
    links.push(candidate);
    if (links.length === 3) break;
  }
  return links;
}

export function uncertaintySummary(uncertain: string[] | undefined): string | null {
  const count = new Set(uncertain ?? []).size;
  if (count === 0) return null;
  return count === 1
    ? 'One detail is not directly confirmed in the books.'
    : 'Some details are not directly confirmed in the books.';
}

function hasUncertainty(person: Person, field: string): boolean {
  return (person.uncertain ?? []).includes(field);
}

function compareVictorMatches(a: Person, b: Person): number {
  const aUncertainYear = hasUncertainty(a, 'gamesWon') ? 1 : 0;
  const bUncertainYear = hasUncertainty(b, 'gamesWon') ? 1 : 0;
  if (aUncertainYear !== bUncertainYear) return aUncertainYear - bUncertainYear;

  const aUncertainName = hasUncertainty(a, 'name') ? 1 : 0;
  const bUncertainName = hasUncertainty(b, 'name') ? 1 : 0;
  if (aUncertainName !== bUncertainName) return aUncertainName - bUncertainName;

  const uncertaintyCount = (a.uncertain?.length ?? 0) - (b.uncertain?.length ?? 0);
  if (uncertaintyCount !== 0) return uncertaintyCount;
  return a.name.localeCompare(b.name);
}

export function victorByUnarchivedGameYear(
  people: Person[],
  archivedGameIds: ReadonlySet<number>,
): Map<number, Person> {
  const matchesByYear = new Map<number, Person[]>();

  for (const person of people) {
    for (const gameYear of person.gamesWon) {
      if (archivedGameIds.has(gameYear)) continue;
      const matches = matchesByYear.get(gameYear) ?? [];
      matches.push(person);
      matchesByYear.set(gameYear, matches);
    }
  }

  const victorByYear = new Map<number, Person>();
  for (const [gameYear, matches] of matchesByYear) {
    const bestMatch = [...matches].sort(compareVictorMatches)[0];
    if (bestMatch) victorByYear.set(gameYear, bestMatch);
  }
  return victorByYear;
}
