import type { GameFile, Person } from '../../types/schema';

export const FIRST_GAME = 1;
export const LAST_GAME = 75;
export const gameYears = Array.from({ length: LAST_GAME - FIRST_GAME + 1 }, (_, i) => FIRST_GAME + i);

// A named victor does not necessarily date their victory to this Games.
export function confirmedVictor(game: GameFile, person: Person | undefined): boolean {
  return Boolean(person && game.source === 'canon' && person.source === 'canon' &&
    game.victorIds.includes(person.id) && person.gamesWon.includes(game.id) &&
    !game.uncertain?.some(f => ['year', 'victorIds'].includes(f)) &&
    !person.uncertain?.some(f => ['gamesWon', 'name'].includes(f)));
}

export type PrimaryCoverageState = 'detailed-file' | 'victor-reference' | 'no-primary-account';
export type FanCoverageState = 'edition' | 'victor-index' | 'no-fan-account';

export const primaryCoverageLabels: Record<PrimaryCoverageState, string> = {
  'detailed-file': 'Detailed file',
  'victor-reference': 'Victor reference',
  'no-primary-account': 'No primary account',
};

export const fanCoverageLabels: Record<FanCoverageState, string> = {
  edition: 'Fan edition',
  'victor-index': 'Fan victor index',
  'no-fan-account': 'No fan account',
};

export function primaryCoverageForYear(year: number, games: GameFile[], people: Person[]): PrimaryCoverageState {
  if (games.some((game) => game.id === year)) return 'detailed-file';
  if (people.some((person) => person.gamesWon.includes(year))) return 'victor-reference';
  return 'no-primary-account';
}

export function fanCoverageForYear(account: 'edition' | 'victor-index' | undefined): FanCoverageState {
  return account ?? 'no-fan-account';
}

export interface GameCoverage {
  primary: PrimaryCoverageState;
  fan: FanCoverageState;
}

export function gameCoverageForYear(year: number, games: GameFile[], people: Person[], account: 'edition' | 'victor-index' | undefined): GameCoverage {
  return { primary: primaryCoverageForYear(year, games, people), fan: fanCoverageForYear(account) };
}
