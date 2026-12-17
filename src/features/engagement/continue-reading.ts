import { fanTributeYearFromId } from '../../data/fan-chronicle/ids';
import type { District, GameFile, Person } from '../../types/schema';
import { selectionForTribute } from '../archive/derive';
import { archiveGraphFor, firstTributeAppearance } from '../archive/graph';
import { selectionKey, type ArchiveSelection } from '../archive/selection';
import type { FanIndexRow } from './progress';

function uniqueSelections(selections: ArchiveSelection[]): ArchiveSelection[] {
  const seen = new Set<string>();
  return selections.filter((selection) => {
    const key = selectionKey(selection);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Direct archive relationships used for continuation before random discovery. */
export function relatedSelections(
  selection: ArchiveSelection,
  games: GameFile[],
  districts: District[],
  people: Person[],
  fanRows: FanIndexRow[] = [],
): ArchiveSelection[] {
  if (selection.type === 'fan-tribute') {
    const year = fanTributeYearFromId(selection.id);
    if (year == null) return [];
    return uniqueSelections(fanRows.flatMap((row): ArchiveSelection[] => {
      const [, rowYear, , , id] = row;
      return rowYear === year && typeof id === 'string' && id !== selection.id
        ? [{ type: 'fan-tribute', id }]
        : [];
    }));
  }

  const graph = archiveGraphFor(districts, games, people);
  if (selection.type === 'game') {
    const game = graph.gamesById.get(selection.id);
    if (!game) {
      return uniqueSelections(people.filter((person) => person.gamesWon.includes(selection.id))
        .map((person): ArchiveSelection => ({ type: 'person', id: person.id })));
    }
    return uniqueSelections([
      ...(graph.victorsByGameId.get(game.id) ?? []).map((person): ArchiveSelection => ({ type: 'person', id: person.id })),
      ...game.tributes.map((tribute) => selectionForTribute(tribute)),
    ]);
  }

  if (selection.type === 'district') {
    const appearances = graph.appearancesByDistrictId.get(selection.id) ?? [];
    return uniqueSelections([
      ...(graph.peopleByDistrictId.get(selection.id) ?? []).map((person): ArchiveSelection => ({ type: 'person', id: person.id })),
      ...appearances.map((appearance) => selectionForTribute(appearance.tribute)),
      ...appearances.map((appearance): ArchiveSelection => ({ type: 'game', id: appearance.game.id })),
    ]);
  }

  if (selection.type === 'person') {
    const person = graph.peopleById.get(selection.id);
    const appearances = graph.appearancesByPersonId.get(selection.id) ?? [];
    return uniqueSelections([
      ...appearances.map((appearance): ArchiveSelection => ({ type: 'game', id: appearance.game.id })),
      ...(person ? [{ type: 'district', id: person.districtId } as ArchiveSelection] : []),
    ]);
  }

  const appearance = firstTributeAppearance(graph, selection.id);
  if (!appearance) return [];
  return uniqueSelections([
    selectionForTribute(appearance.tribute),
    { type: 'game', id: appearance.game.id },
    { type: 'district', id: appearance.tribute.districtId },
  ]);
}

export function continuationSelection(
  selection: ArchiveSelection | null,
  visited: readonly string[],
  games: GameFile[],
  districts: District[],
  people: Person[],
  fanRows: FanIndexRow[] = [],
): ArchiveSelection | null {
  if (!selection) return null;
  const visitedSet = new Set(visited);
  return relatedSelections(selection, games, districts, people, fanRows)
    .find((candidate) => !visitedSet.has(selectionKey(candidate))) ?? null;
}
