import type { District, GameFile, Person, Placement, Source, Tribute } from '../../types/schema';
import { getCachedFanChronicle } from '../../data/fan-chronicle/cache';
import { fanTributeYearFromId } from '../../data/fan-chronicle/ids';
import { findFanTributeRecord } from '../../data/fan-chronicle/records';
import { gameLabel } from './format';
import type { ArchiveSelection } from './selection';

export interface TributeAppearance {
  game: GameFile;
  tribute: Tribute;
  placement: Placement | undefined;
}

export interface ArchiveProfile {
  key: string;
  name: string;
  districtId: string;
  source: Source;
  person: Person | undefined;
  tribute: Tribute | undefined;
  appearances: TributeAppearance[];
  gamesWon: number[];
}

export function placementFor(game: GameFile, tributeId: string): Placement | undefined {
  return game.placements.find((placement) => placement.tributeId === tributeId);
}

export function tributeById(game: GameFile, tributeId: string): Tribute | undefined {
  return game.tributes.find((tribute) => tribute.id === tributeId);
}

export function tributeName(game: GameFile, tributeId: string): string {
  return tributeById(game, tributeId)?.name ?? tributeId;
}

export function killsForTribute(game: GameFile, tributeId: string): Placement[] {
  return game.placements.filter((placement) => placement.killedBy === tributeId);
}

export function selectionForTribute(tribute: Tribute): ArchiveSelection {
  return tribute.personId
    ? { type: 'person', id: tribute.personId }
    : { type: 'tribute', id: tribute.id };
}

export function selectionForTributeId(game: GameFile, tributeId: string): ArchiveSelection {
  const tribute = tributeById(game, tributeId);
  if (tribute) return selectionForTribute(tribute);
  return { type: 'tribute', id: tributeId };
}

function appearancesForPerson(games: GameFile[], personId: string): TributeAppearance[] {
  return games.flatMap((game) =>
    game.tributes
      .filter((tribute) => tribute.personId === personId)
      .map((tribute) => ({ game, tribute, placement: placementFor(game, tribute.id) })),
  );
}

export function findTributeAppearance(games: GameFile[], tributeId: string): TributeAppearance | undefined {
  for (const game of games) {
    const tribute = tributeById(game, tributeId);
    if (tribute) return { game, tribute, placement: placementFor(game, tributeId) };
  }
  return undefined;
}

export function buildProfile(
  selection: Extract<ArchiveSelection, { type: 'person' | 'tribute' }>,
  games: GameFile[],
  people: Person[],
): ArchiveProfile | undefined {
  if (selection.type === 'person') {
    const person = people.find((candidate) => candidate.id === selection.id);
    if (!person) return undefined;
    return {
      key: person.id,
      name: person.name,
      districtId: person.districtId,
      source: person.source,
      person,
      tribute: undefined,
      appearances: appearancesForPerson(games, person.id),
      gamesWon: person.gamesWon,
    };
  }

  const appearance = findTributeAppearance(games, selection.id);
  if (!appearance) return undefined;
  if (appearance.tribute.personId) {
    return buildProfile({ type: 'person', id: appearance.tribute.personId }, games, people);
  }
  return {
    key: appearance.tribute.id,
    name: appearance.tribute.name,
    districtId: appearance.tribute.districtId,
    source: appearance.tribute.source,
    person: undefined,
    tribute: appearance.tribute,
    appearances: [appearance],
    gamesWon: [],
  };
}

export function unlinkedTributes(games: GameFile[]): TributeAppearance[] {
  return games.flatMap((game) =>
    game.tributes
      .filter((tribute) => !tribute.personId)
      .map((tribute) => ({ game, tribute, placement: placementFor(game, tribute.id) })),
  );
}

export function allRecordSelections(
  games: GameFile[],
  districts: District[],
  people: Person[],
): ArchiveSelection[] {
  return [
    ...districts.map((district): ArchiveSelection => ({ type: 'district', id: district.id })),
    ...games.map((game): ArchiveSelection => ({ type: 'game', id: game.id })),
    ...people.map((person): ArchiveSelection => ({ type: 'person', id: person.id })),
    ...unlinkedTributes(games).map(
      (appearance): ArchiveSelection => ({ type: 'tribute', id: appearance.tribute.id }),
    ),
  ];
}

export function selectionLabel(
  selection: ArchiveSelection,
  games: GameFile[],
  districts: District[],
  people: Person[],
): string {
  if (selection.type === 'district') {
    return districts.find((district) => district.id === selection.id)?.name ?? selection.id;
  }
  if (selection.type === 'game') {
    return games.find((game) => game.id === selection.id)?.name ?? gameLabel(selection.id);
  }
  if (selection.type === 'person') {
    return people.find((person) => person.id === selection.id)?.name ?? selection.id;
  }
  if (selection.type === 'fan-tribute') {
    const year = fanTributeYearFromId(selection.id);
    const entry = year == null ? undefined : getCachedFanChronicle(year);
    return (entry && findFanTributeRecord(entry, selection.id)?.name) ?? selection.id;
  }
  return findTributeAppearance(games, selection.id)?.tribute.name ?? selection.id;
}
