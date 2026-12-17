import assert from 'node:assert/strict';
import test from 'node:test';
import { continuationSelection, relatedSelections } from '../../src/features/engagement/continue-reading';
import type { FanIndexRow } from '../../src/features/engagement/progress';
import type { District, GameFile, Person } from '../../src/types/schema';

const district = (id: string): District => ({
  id,
  name: `District ${id}`,
  industry: 'Industry',
  region: 'Region',
  svgPathId: `d-${id}`,
  source: 'canon',
});
const districts = ['1', '12'].map(district);
const marvel = { id: '074-marvel', name: 'Marvel', districtId: '1', gameId: 74, source: 'canon' as const };
const katnissTribute = { id: '074-katniss', name: 'Katniss Everdeen', districtId: '12', gameId: 74, personId: 'katniss-everdeen', source: 'canon' as const };
const game: GameFile = {
  id: 74,
  name: '74th Hunger Games',
  era: 'Rebellion',
  year: 74,
  victorIds: ['katniss-everdeen'],
  placements: [
    { tributeId: '074-marvel', place: 2 },
    { tributeId: '074-katniss', place: 1 },
  ],
  tributes: [marvel, katnissTribute],
  source: 'canon',
};
const person: Person = {
  id: 'katniss-everdeen',
  name: 'Katniss Everdeen',
  districtId: '12',
  gamesWon: [74],
  source: 'canon',
};

test('game continuation starts with direct victor and roster relationships', () => {
  assert.deepEqual(relatedSelections({ type: 'game', id: 74 }, [game], districts, [person]).slice(0, 3), [
    { type: 'person', id: 'katniss-everdeen' },
    { type: 'tribute', id: '074-marvel' },
  ]);
  assert.deepEqual(
    continuationSelection({ type: 'game', id: 74 }, ['person:katniss-everdeen'], [game], districts, [person]),
    { type: 'tribute', id: '074-marvel' },
  );
});

test('person, tribute, and district continuation use archive relationships', () => {
  assert.deepEqual(relatedSelections({ type: 'person', id: 'katniss-everdeen' }, [game], districts, [person]), [
    { type: 'game', id: 74 },
    { type: 'district', id: '12' },
  ]);
  assert.deepEqual(relatedSelections({ type: 'tribute', id: '074-marvel' }, [game], districts, [person]), [
    { type: 'tribute', id: '074-marvel' },
    { type: 'game', id: 74 },
    { type: 'district', id: '1' },
  ]);
  assert.deepEqual(relatedSelections({ type: 'district', id: '12' }, [game], districts, [person]), [
    { type: 'person', id: 'katniss-everdeen' },
    { type: 'game', id: 74 },
  ]);
});

test('fan continuation stays within the same fan year namespace', () => {
  const rows: FanIndexRow[] = [
    ['Onyx Belcourt', 1, 1, 1, 'fan-g001-d01-1'],
    ['Other Tribute', 1, 2, 0, 'fan-g001-d02-1'],
    ['Next Year', 2, 1, 0, 'fan-g002-d01-1'],
  ];
  assert.deepEqual(relatedSelections({ type: 'fan-tribute', id: 'fan-g001-d01-1' }, [], [], [], rows), [
    { type: 'fan-tribute', id: 'fan-g001-d02-1' },
  ]);
});
