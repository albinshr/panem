import type { Person } from '../../types/schema';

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
