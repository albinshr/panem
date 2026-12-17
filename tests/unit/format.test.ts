import assert from 'node:assert/strict';
import test from 'node:test';
import { gameLabel, ordinal, placementLabel } from '../../src/features/archive/format';

test('ordinal formats cardinal, teen and repeating hundred edge cases', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal), [
    '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th',
  ]);
});

test('placementLabel handles exact, ranged, surviving and missing placements', () => {
  assert.equal(placementLabel({ place: 2 }), '2nd');
  assert.equal(placementLabel({ placeMin: 5, placeMax: 8 }), '5th–8th');
  assert.equal(placementLabel({ placeMin: 6, placeMax: 6 }), '6th');
  assert.equal(placementLabel({ causeOfDeath: 'Survived the arena' }), 'survived');
  assert.equal(placementLabel({}), 'unplaced');
  assert.equal(placementLabel(undefined), 'unplaced');
});

test('gameLabel uses ordinal Hunger Games naming', () => {
  assert.equal(gameLabel(1), '1st Hunger Games');
  assert.equal(gameLabel(74), '74th Hunger Games');
});
