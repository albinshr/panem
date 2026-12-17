import assert from 'node:assert/strict';
import test from 'node:test';
import {
  archiveGraphFor,
  archiveNodeRef,
  buildArchiveGraph,
  firstTributeAppearance,
  gameRelationshipIndex,
} from '../../src/features/archive/graph';
import type { District, GameFile, Person } from '../../src/types/schema';

const district = (id: string): District => ({
  id,
  name: `District ${id}`,
  industry: 'Industry',
  region: 'Region',
  svgPathId: `d-${id}`,
  source: 'canon',
});
const districts = ['1', '11', '12'].map(district);
const rue = { id: '074-rue', name: 'Rue', districtId: '11', gameId: 74, source: 'canon' as const };
const katnissTribute = { id: '074-katniss', name: 'Katniss Everdeen', districtId: '12', gameId: 74, personId: 'katniss-everdeen', source: 'canon' as const };
const marvel = { id: '074-marvel', name: 'Marvel', districtId: '1', gameId: 74, source: 'canon' as const };
const game: GameFile = {
  id: 74,
  name: '74th Hunger Games',
  era: 'Rebellion',
  year: 74,
  victorIds: ['katniss-everdeen'],
  placements: [
    { tributeId: '074-katniss', place: 1 },
    { tributeId: '074-rue', place: 7, killedBy: '074-marvel' },
    { tributeId: '074-marvel', place: 8, killedBy: '074-katniss' },
  ],
  tributes: [rue, katnissTribute, marvel],
  source: 'canon',
};
const person: Person = {
  id: 'katniss-everdeen',
  name: 'Katniss Everdeen',
  districtId: '12',
  gamesWon: [74],
  source: 'canon',
};

test('archive graph indexes representative district, game, person, tribute, and placement edges', () => {
  const graph = buildArchiveGraph(districts, [game], [person]);
  const gameIndex = gameRelationshipIndex(game);

  assert.deepEqual(graph.diagnostics, []);
  assert.equal(graph.namespace, 'primary');
  assert.equal(graph.gamesById.get(74), game);
  assert.equal(gameIndex.tributesById.get('074-rue'), rue);
  assert.equal(gameIndex.placementsByTributeId.get('074-rue')?.place, 7);
  assert.deepEqual(gameIndex.killsByKillerId.get('074-marvel')?.map((placement) => placement.tributeId), ['074-rue']);

  assert.equal(firstTributeAppearance(graph, '074-katniss')?.tribute, katnissTribute);
  assert.deepEqual(graph.appearancesByPersonId.get('katniss-everdeen')?.map((appearance) => appearance.game.id), [74]);
  assert.deepEqual(graph.unlinkedTributeAppearances.map((appearance) => appearance.tribute.id), ['074-rue', '074-marvel']);
  assert.deepEqual(graph.peopleByDistrictId.get('12'), [person]);
  assert.deepEqual(graph.appearancesByDistrictId.get('11')?.map((appearance) => appearance.tribute.id), ['074-rue']);
  assert.deepEqual(graph.victorsByGameId.get(74), [person]);
  assert.deepEqual(graph.winsByPersonId.get('katniss-everdeen'), [74]);

  const rueDeath = graph.placementEdges.find((edge) => edge.placement.tributeId === '074-rue');
  assert.equal(rueDeath?.victim, rue);
  assert.equal(rueDeath?.killer, marvel);
});

test('archiveGraphFor reuses one indexed graph for the same archive arrays', () => {
  const games = [game];
  const people = [person];
  assert.equal(archiveGraphFor(districts, games, people), archiveGraphFor(districts, games, people));
});

test('archive graph reports duplicate nodes while preserving first-record lookups', () => {
  const duplicatePerson = { ...person, name: 'Duplicate Katniss' };
  const duplicateGame: GameFile = {
    ...game,
    tributes: [rue, rue],
    placements: [
      { tributeId: '074-rue', place: 1 },
      { tributeId: '074-rue', place: 2 },
    ],
  };
  const graph = buildArchiveGraph(districts, [duplicateGame], [person, duplicatePerson]);

  const duplicates = graph.diagnostics.filter((diagnostic) => diagnostic.code === 'duplicate-node');
  assert(duplicates.some((diagnostic) => diagnostic.subject.type === 'person' && diagnostic.subject.id === person.id));
  assert(duplicates.some((diagnostic) => diagnostic.subject.type === 'tribute' && diagnostic.subject.id === rue.id));
  assert(duplicates.some((diagnostic) => diagnostic.subject.type === 'placement'));
  assert.equal(graph.peopleById.get(person.id)?.name, 'Katniss Everdeen');
  assert.equal(gameRelationshipIndex(duplicateGame).placementsByTributeId.get(rue.id)?.place, 1);
});

test('archive graph reports unresolved relationship references', () => {
  const brokenTribute = { ...rue, districtId: 'missing-district', personId: 'missing-person' };
  const brokenGame: GameFile = {
    ...game,
    victorIds: ['missing-victor'],
    tributes: [brokenTribute],
    placements: [{ tributeId: 'missing-victim', killedBy: 'missing-killer' }],
  };
  const brokenPerson = { ...person, districtId: 'missing-district' };
  const graph = buildArchiveGraph(districts, [brokenGame], [brokenPerson]);
  const edges = new Set(graph.diagnostics.filter((diagnostic) => diagnostic.code === 'dangling-edge').map((diagnostic) => diagnostic.edge));

  assert(edges.has('person-district'));
  assert(edges.has('tribute-district'));
  assert(edges.has('tribute-person'));
  assert(edges.has('placement-victim'));
  assert(edges.has('placement-killer'));
  assert(edges.has('game-victor'));
});

test('primary graph nodes remain namespaced away from fan-written and theory nodes', () => {
  const graph = buildArchiveGraph(districts, [game], [person]);
  assert([...graph.nodesByKey.values()].every((node) => node.namespace === 'primary'));

  const primaryTribute = archiveNodeRef('primary', 'tribute', 'shared-id');
  const fanTribute = archiveNodeRef('fan-written', 'tribute', 'shared-id');
  const theory = archiveNodeRef('theory', 'theory', 'shared-id');
  assert.notEqual(primaryTribute.key, fanTribute.key);
  assert.notEqual(primaryTribute.key, theory.key);
  assert(!graph.nodesByKey.has(fanTribute.key));
  assert(!graph.nodesByKey.has(theory.key));
  assert.deepEqual(graph.victorsByGameId.get(74), [person]);
});
