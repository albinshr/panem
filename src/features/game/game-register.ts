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
