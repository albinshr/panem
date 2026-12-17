import type { District, GameFile, Person, Placement, Tribute } from '../../types/schema';

export type ArchiveNodeNamespace = 'primary' | 'fan-written' | 'theory';
export type PrimaryArchiveNodeType = 'district' | 'game' | 'person' | 'tribute' | 'placement';
export type FanWrittenArchiveNodeType = 'fan-edition' | 'fan-tribute';
export type ArchiveNodeType = PrimaryArchiveNodeType | FanWrittenArchiveNodeType | 'theory';

interface ArchiveNodeBase {
  id: string | number;
  key: string;
}

export type ArchiveNodeRef =
  | (ArchiveNodeBase & { namespace: 'primary'; type: PrimaryArchiveNodeType })
  | (ArchiveNodeBase & { namespace: 'fan-written'; type: FanWrittenArchiveNodeType })
  | (ArchiveNodeBase & { namespace: 'theory'; type: 'theory' });

export function archiveNodeRef(namespace: 'primary', type: PrimaryArchiveNodeType, id: string | number): ArchiveNodeRef;
export function archiveNodeRef(namespace: 'fan-written', type: FanWrittenArchiveNodeType, id: string | number): ArchiveNodeRef;
export function archiveNodeRef(namespace: 'theory', type: 'theory', id: string | number): ArchiveNodeRef;
export function archiveNodeRef(namespace: ArchiveNodeNamespace, type: ArchiveNodeType, id: string | number): ArchiveNodeRef {
  return { namespace, type, id, key: `${namespace}:${type}:${id}` } as ArchiveNodeRef;
}

const primaryNode = (type: PrimaryArchiveNodeType, id: string | number) => archiveNodeRef('primary', type, id);

export interface ArchiveGraphDiagnostic {
  code: 'duplicate-node' | 'dangling-edge';
  namespace: 'primary';
  subject: ArchiveNodeRef;
  edge?: string;
  target?: ArchiveNodeRef;
  gameId?: number;
  message: string;
}

export interface ArchiveTributeAppearance {
  game: GameFile;
  tribute: Tribute;
  placement: Placement | undefined;
}

export interface ArchivePlacementEdge {
  key: string;
  gameId: number;
  placement: Placement;
  victim: Tribute | undefined;
  killer: Tribute | undefined;
}

export interface GameRelationshipIndex {
  game: GameFile;
  tributesById: ReadonlyMap<string, Tribute>;
  placementsByTributeId: ReadonlyMap<string, Placement>;
  killsByKillerId: ReadonlyMap<string, readonly Placement[]>;
  diagnostics: readonly ArchiveGraphDiagnostic[];
}

function duplicateDiagnostic(type: PrimaryArchiveNodeType, id: string | number, gameId?: number): ArchiveGraphDiagnostic {
  return {
    code: 'duplicate-node',
    namespace: 'primary',
    subject: primaryNode(type, id),
    gameId,
    message: `duplicate ${type} id "${id}"`,
  };
}

function danglingDiagnostic(subject: ArchiveNodeRef, edge: string, target: ArchiveNodeRef, message: string, gameId?: number): ArchiveGraphDiagnostic {
  return { code: 'dangling-edge', namespace: 'primary', subject, edge, target, gameId, message };
}

function buildGameIndex(game: GameFile): GameRelationshipIndex {
  const diagnostics: ArchiveGraphDiagnostic[] = [];
  const tributesById = new Map<string, Tribute>();
  for (const tribute of game.tributes) {
    if (tributesById.has(tribute.id)) diagnostics.push(duplicateDiagnostic('tribute', tribute.id, game.id));
    else tributesById.set(tribute.id, tribute);
  }

  const rowsByTributeId = new Map<string, Placement[]>();
  const placementsByTributeId = new Map<string, Placement>();
  for (const placement of game.placements) {
    const rows = rowsByTributeId.get(placement.tributeId) ?? [];
    rows.push(placement);
    rowsByTributeId.set(placement.tributeId, rows);
    if (!placementsByTributeId.has(placement.tributeId)) placementsByTributeId.set(placement.tributeId, placement);
  }
  for (const [tributeId, rows] of rowsByTributeId) {
    if (rows.length > 1) diagnostics.push({
      code: 'duplicate-node',
      namespace: 'primary',
      subject: primaryNode('placement', `${game.id}:${tributeId}`),
      gameId: game.id,
      message: `duplicate placement for tribute "${tributeId}"`,
    });
  }

  const killsByKillerId = new Map<string, Placement[]>();
  for (const placement of game.placements) {
    if (!placement.killedBy) continue;
    const kills = killsByKillerId.get(placement.killedBy) ?? [];
    kills.push(placement);
    killsByKillerId.set(placement.killedBy, kills);
  }
  return { game, tributesById, placementsByTributeId, killsByKillerId, diagnostics };
}

const gameIndexCache = new WeakMap<GameFile, GameRelationshipIndex>();

export function gameRelationshipIndex(game: GameFile): GameRelationshipIndex {
  let index = gameIndexCache.get(game);
  if (!index) {
    index = buildGameIndex(game);
    gameIndexCache.set(game, index);
  }
  return index;
}

export interface ArchiveGraph {
  namespace: 'primary';
  nodesByKey: ReadonlyMap<string, ArchiveNodeRef>;
  districtsById: ReadonlyMap<string, District>;
  gamesById: ReadonlyMap<number, GameFile>;
  peopleById: ReadonlyMap<string, Person>;
  gameIndexes: ReadonlyMap<number, GameRelationshipIndex>;
  appearancesByTributeId: ReadonlyMap<string, readonly ArchiveTributeAppearance[]>;
  appearancesByPersonId: ReadonlyMap<string, readonly ArchiveTributeAppearance[]>;
  unlinkedTributeAppearances: readonly ArchiveTributeAppearance[];
  peopleByDistrictId: ReadonlyMap<string, readonly Person[]>;
  appearancesByDistrictId: ReadonlyMap<string, readonly ArchiveTributeAppearance[]>;
  victorsByGameId: ReadonlyMap<number, readonly Person[]>;
  winsByPersonId: ReadonlyMap<string, readonly number[]>;
  placementEdges: readonly ArchivePlacementEdge[];
  diagnostics: readonly ArchiveGraphDiagnostic[];
}

function addNode(nodesByKey: Map<string, ArchiveNodeRef>, type: PrimaryArchiveNodeType, id: string | number) {
  const ref = primaryNode(type, id);
  if (!nodesByKey.has(ref.key)) nodesByKey.set(ref.key, ref);
}

function firstById<K extends string | number, T extends { id: K }>(records: T[], type: PrimaryArchiveNodeType, diagnostics: ArchiveGraphDiagnostic[]): Map<K, T> {
  const map = new Map<K, T>();
  for (const record of records) {
    if (map.has(record.id)) diagnostics.push(duplicateDiagnostic(type, record.id));
    else map.set(record.id, record);
  }
  return map;
}

function pushList<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key) ?? [];
  list.push(value);
  map.set(key, list);
}

export function buildArchiveGraph(districts: District[], games: GameFile[], people: Person[]): ArchiveGraph {
  const diagnostics: ArchiveGraphDiagnostic[] = [];
  const districtsById = firstById<string, District>(districts, 'district', diagnostics);
  const gamesById = firstById<number, GameFile>(games, 'game', diagnostics);
  const peopleById = firstById<string, Person>(people, 'person', diagnostics);
  const nodesByKey = new Map<string, ArchiveNodeRef>();
  for (const district of districts) addNode(nodesByKey, 'district', district.id);
  for (const game of games) addNode(nodesByKey, 'game', game.id);
  for (const person of people) addNode(nodesByKey, 'person', person.id);

  const gameIndexes = new Map<number, GameRelationshipIndex>();
  const appearancesByTributeId = new Map<string, ArchiveTributeAppearance[]>();
  const appearancesByPersonId = new Map<string, ArchiveTributeAppearance[]>();
  const appearancesByDistrictId = new Map<string, ArchiveTributeAppearance[]>();
  const peopleByDistrictId = new Map<string, Person[]>();
  const victorsByGameId = new Map<number, Person[]>();
  const winsByPersonId = new Map<string, number[]>();
  const placementEdges: ArchivePlacementEdge[] = [];
  const unlinkedTributeAppearances: ArchiveTributeAppearance[] = [];

  for (const game of games) {
    const gameIndex = gameRelationshipIndex(game);
    if (!gameIndexes.has(game.id)) gameIndexes.set(game.id, gameIndex);
    diagnostics.push(...gameIndex.diagnostics);
    for (const tribute of game.tributes) {
      addNode(nodesByKey, 'tribute', tribute.id);
      const appearance = { game, tribute, placement: gameIndex.placementsByTributeId.get(tribute.id) };
      pushList(appearancesByTributeId, tribute.id, appearance);
      pushList(appearancesByDistrictId, tribute.districtId, appearance);
      if (tribute.personId) pushList(appearancesByPersonId, tribute.personId, appearance);
      else unlinkedTributeAppearances.push(appearance);
    }
    for (const placement of game.placements) {
      addNode(nodesByKey, 'placement', `${game.id}:${placement.tributeId}`);
      placementEdges.push({
        key: primaryNode('placement', `${game.id}:${placement.tributeId}`).key,
        gameId: game.id,
        placement,
        victim: gameIndex.tributesById.get(placement.tributeId),
        killer: placement.killedBy ? gameIndex.tributesById.get(placement.killedBy) : undefined,
      });
    }
    victorsByGameId.set(game.id, game.victorIds.map((id) => peopleById.get(id)).filter((person): person is Person => Boolean(person)));
  }

  for (const [tributeId, appearances] of appearancesByTributeId) {
    if (appearances.length > 1 && new Set(appearances.map((appearance) => appearance.game.id)).size > 1) {
      diagnostics.push(duplicateDiagnostic('tribute', tributeId));
    }
  }
  for (const person of people) {
    pushList(peopleByDistrictId, person.districtId, person);
    winsByPersonId.set(person.id, [...person.gamesWon]);
  }

  for (const person of people) {
    if (!districtsById.has(person.districtId)) {
      diagnostics.push(danglingDiagnostic(
        primaryNode('person', person.id), 'person-district', primaryNode('district', person.districtId),
        `person "${person.id}" districtId "${person.districtId}" does not exist`,
      ));
    }
  }
  for (const game of games) {
    const gameIndex = gameRelationshipIndex(game);
    for (const tribute of game.tributes) {
      if (!districtsById.has(tribute.districtId)) {
        diagnostics.push(danglingDiagnostic(
          primaryNode('tribute', tribute.id), 'tribute-district', primaryNode('district', tribute.districtId),
          `tribute "${tribute.id}" districtId "${tribute.districtId}" does not exist`, game.id,
        ));
      }
      if (tribute.personId && !peopleById.has(tribute.personId)) {
        diagnostics.push(danglingDiagnostic(
          primaryNode('tribute', tribute.id), 'tribute-person', primaryNode('person', tribute.personId),
          `tribute "${tribute.id}" personId "${tribute.personId}" does not exist in people`, game.id,
        ));
      }
    }
    for (const placement of game.placements) {
      if (!gameIndex.tributesById.has(placement.tributeId)) {
        diagnostics.push(danglingDiagnostic(
          primaryNode('placement', `${game.id}:${placement.tributeId}`), 'placement-victim', primaryNode('tribute', placement.tributeId),
          `placement for unknown tribute "${placement.tributeId}"`, game.id,
        ));
      }
      if (placement.killedBy && !gameIndex.tributesById.has(placement.killedBy)) {
        diagnostics.push(danglingDiagnostic(
          primaryNode('placement', `${game.id}:${placement.tributeId}`), 'placement-killer', primaryNode('tribute', placement.killedBy),
          `placement of "${placement.tributeId}" killedBy unknown tribute "${placement.killedBy}"`, game.id,
        ));
      }
    }
    for (const victorId of game.victorIds) {
      if (!peopleById.has(victorId)) {
        diagnostics.push(danglingDiagnostic(
          primaryNode('game', game.id), 'game-victor', primaryNode('person', victorId),
          `victorId "${victorId}" does not exist in people`, game.id,
        ));
      }
    }
  }

  return {
    namespace: 'primary',
    nodesByKey,
    districtsById,
    gamesById,
    peopleById,
    gameIndexes,
    appearancesByTributeId,
    appearancesByPersonId,
    unlinkedTributeAppearances,
    peopleByDistrictId,
    appearancesByDistrictId,
    victorsByGameId,
    winsByPersonId,
    placementEdges,
    diagnostics,
  };
}

const archiveGraphCache = new WeakMap<District[], WeakMap<GameFile[], WeakMap<Person[], ArchiveGraph>>>();

export function archiveGraphFor(districts: District[], games: GameFile[], people: Person[]): ArchiveGraph {
  let byGames = archiveGraphCache.get(districts);
  if (!byGames) {
    byGames = new WeakMap();
    archiveGraphCache.set(districts, byGames);
  }
  let byPeople = byGames.get(games);
  if (!byPeople) {
    byPeople = new WeakMap();
    byGames.set(games, byPeople);
  }
  let graph = byPeople.get(people);
  if (!graph) {
    graph = buildArchiveGraph(districts, games, people);
    byPeople.set(people, graph);
  }
  return graph;
}

export function firstTributeAppearance(graph: ArchiveGraph, tributeId: string): ArchiveTributeAppearance | undefined {
  return graph.appearancesByTributeId.get(tributeId)?.[0];
}
