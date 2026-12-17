import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allRecordSelections,
  buildProfile,
  findTributeAppearance,
  killsForTribute,
  placementFor,
  selectionForTribute,
  selectionForTributeId,
  selectionLabel,
  tributeById,
  tributeName,
  unlinkedTributes,
} from '../../src/features/archive/derive';
import type { District, GameFile, Person } from '../../src/types/schema';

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
const district: District = { id: '12', name: 'District 12', industry: 'Coal', region: 'Appalachia', svgPathId: 'd-12', source: 'canon' };

test('tribute lookup helpers find rows and fall back cleanly for missing ids', () => {
  assert.equal(tributeById(game, '074-rue'), rue);
  assert.equal(tributeById(game, 'missing'), undefined);
  assert.equal(placementFor(game, '074-rue')?.place, 7);
  assert.equal(placementFor(game, 'missing'), undefined);
  assert.equal(tributeName(game, '074-rue'), 'Rue');
  assert.equal(tributeName(game, 'missing'), 'missing');
});

test('killsForTribute returns only placements killed by that tribute', () => {
  assert.deepEqual(killsForTribute(game, '074-marvel'), [{ tributeId: '074-rue', place: 7, killedBy: '074-marvel' }]);
  assert.deepEqual(killsForTribute(game, 'missing'), []);
});

test('tribute selections prefer linked people and tolerate missing tribute rows', () => {
  assert.deepEqual(selectionForTribute(rue), { type: 'tribute', id: '074-rue' });
  assert.deepEqual(selectionForTribute(katnissTribute), { type: 'person', id: 'katniss-everdeen' });
  assert.deepEqual(selectionForTributeId(game, '074-katniss'), { type: 'person', id: 'katniss-everdeen' });
  assert.deepEqual(selectionForTributeId(game, 'missing'), { type: 'tribute', id: 'missing' });
});

test('findTributeAppearance returns game, tribute and placement, or nothing for empty input', () => {
  const appearance = findTributeAppearance([game], '074-rue');
  assert.equal(appearance?.game, game);
  assert.equal(appearance?.tribute, rue);
  assert.equal(appearance?.placement?.place, 7);
  assert.equal(findTributeAppearance([game], 'missing'), undefined);
  assert.equal(findTributeAppearance([], '074-rue'), undefined);
});

test('buildProfile combines person records with appearances and redirects linked tribute selections', () => {
  const profile = buildProfile({ type: 'person', id: 'katniss-everdeen' }, [game], [person]);
  assert.equal(profile?.key, 'katniss-everdeen');
  assert.equal(profile?.person, person);
  assert.deepEqual(profile?.gamesWon, [74]);
  assert.equal(profile?.appearances.length, 1);
  assert.equal(profile?.appearances[0].tribute, katnissTribute);
  assert.equal(buildProfile({ type: 'tribute', id: '074-katniss' }, [game], [person])?.key, 'katniss-everdeen');
  assert.equal(buildProfile({ type: 'person', id: 'missing' }, [game], [person]), undefined);
});

test('buildProfile creates standalone unlinked tribute profiles and fails empty archives cleanly', () => {
  const profile = buildProfile({ type: 'tribute', id: '074-rue' }, [game], []);
  assert.equal(profile?.key, '074-rue');
  assert.equal(profile?.tribute, rue);
  assert.equal(profile?.appearances.length, 1);
  assert.deepEqual(profile?.gamesWon, []);
  assert.equal(buildProfile({ type: 'tribute', id: '074-rue' }, [], []), undefined);
});

test('unlinkedTributes excludes person-linked rows and handles an empty games list', () => {
  const rows = unlinkedTributes([game]);
  assert.deepEqual(rows.map(row => row.tribute.id), ['074-rue', '074-marvel']);
  assert.equal(rows[0].placement?.place, 7);
  assert.deepEqual(unlinkedTributes([]), []);
});

test('allRecordSelections orders districts, games, people and unlinked tributes', () => {
  assert.deepEqual(allRecordSelections([game], [district], [person]), [
    { type: 'district', id: '12' },
    { type: 'game', id: 74 },
    { type: 'person', id: 'katniss-everdeen' },
    { type: 'tribute', id: '074-rue' },
    { type: 'tribute', id: '074-marvel' },
  ]);
  assert.deepEqual(allRecordSelections([], [], []), []);
});

test('selectionLabel uses archive names and stable fallbacks', () => {
  assert.equal(selectionLabel({ type: 'district', id: '12' }, [game], [district], [person]), 'District 12');
  assert.equal(selectionLabel({ type: 'game', id: 74 }, [game], [district], [person]), '74th Hunger Games');
  assert.equal(selectionLabel({ type: 'person', id: 'katniss-everdeen' }, [game], [district], [person]), 'Katniss Everdeen');
  assert.equal(selectionLabel({ type: 'tribute', id: '074-rue' }, [game], [district], [person]), 'Rue');
  assert.equal(selectionLabel({ type: 'game', id: 75 }, [], [], []), '75th Hunger Games');
  assert.equal(selectionLabel({ type: 'person', id: 'missing' }, [], [], []), 'missing');
  assert.equal(selectionLabel({ type: 'tribute', id: '074-rue' }, [], [], []), '074-rue');
});
