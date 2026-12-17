import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { killEdges } from '../../src/features/game/kill-graph';
import type { GameFile } from '../../src/types/schema';

const game74 = JSON.parse(readFileSync(new URL('../../src/data/games/074.json', import.meta.url), 'utf8')) as GameFile;

test('derives the expected directed kill edges for the 74th Games', () => {
  assert.deepEqual(killEdges(game74).map((edge) => [edge.killer.name, edge.victim.name, edge.uncertain]), [
    ['Katniss Everdeen', 'Cato', false],
    ['Cato', 'Thresh', true],
    ['Thresh', 'Clove', false],
    ['Marvel', 'Rue', false],
    ['Katniss Everdeen', 'Marvel', false],
    ['Cato', 'Fila', false],
    ['Peeta Mellark', 'Heddle', false],
    ['Clove', 'District 9 male', false],
  ]);
});

test('ignores missing or unresolved kill relationships', () => {
  const game: GameFile = {
    id: 99,
    name: 'Test Games',
    era: 'Test',
    year: 99,
    victorIds: [],
    source: 'canon',
    tributes: [{ id: 'a', name: 'A', districtId: '1', gameId: 99, source: 'canon' }],
    placements: [
      { tributeId: 'a', place: 2 },
      { tributeId: 'missing-victim', place: 3, killedBy: 'a' },
      { tributeId: 'a', place: 4, killedBy: 'missing-killer' },
    ],
  };
  assert.deepEqual(killEdges(game), []);
});
