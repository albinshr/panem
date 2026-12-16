import type { GameFile, Person } from '../../types/schema';

export const gameYears = Array.from({ length: 75 }, (_, i) => i + 1);

// A named victor does not necessarily date their victory to this Games.
export function confirmedVictor(game: GameFile, person: Person | undefined): boolean {
  return Boolean(person && game.source === 'canon' && person.source === 'canon' &&
    game.victorIds.includes(person.id) && person.gamesWon.includes(game.id) &&
    !game.uncertain?.some(f => ['year', 'victorIds'].includes(f)) &&
    !person.uncertain?.some(f => ['gamesWon', 'name'].includes(f)));
}
