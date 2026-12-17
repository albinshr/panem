import assert from 'node:assert/strict';
import test from 'node:test';
import {
  interleaveRecordLinks,
  uncertaintySummary,
  uniqueRecordLinks,
  victorByUnarchivedGameYear,
  type RelatedRecordLink,
} from '../../src/features/archive/record-utils';
import type { Person } from '../../src/types/schema';

function link(type: 'district' | 'game' | 'person' | 'tribute', id: string | number, label = String(id)): RelatedRecordLink {
  return { selection: { type, id } as RelatedRecordLink['selection'], label };
}

test('interleaveRecordLinks round-robins groups and skips exhausted groups', () => {
  const a1 = link('person', 'a1');
  const a2 = link('person', 'a2');
  const b1 = link('district', 'b1');
  const c1 = link('game', 74);
  const c2 = link('game', 75);
  const c3 = link('game', 76);
  assert.deepEqual(interleaveRecordLinks([[a1, a2], [b1], [c1, c2, c3]]), [a1, b1, c1, a2, c2, c3]);
  assert.deepEqual(interleaveRecordLinks([]), []);
});

test('uniqueRecordLinks removes nullish and duplicate selections, preserving first order and cap', () => {
  const one = link('person', 'same', 'first');
  const duplicate = link('person', 'same', 'second');
  const two = link('district', '12');
  const three = link('game', 74);
  const four = link('tribute', '074-rue');
  assert.deepEqual(uniqueRecordLinks([one, null, duplicate, undefined, two, three, four]), [one, two, three]);
});

test('uncertaintySummary distinguishes none, one and several unique uncertain fields', () => {
  assert.equal(uncertaintySummary(undefined), null);
  assert.equal(uncertaintySummary([]), null);
  assert.equal(uncertaintySummary(['name']), 'One detail is not directly confirmed in the books.');
  assert.equal(uncertaintySummary(['name', 'name']), 'One detail is not directly confirmed in the books.');
  assert.equal(uncertaintySummary(['name', 'gamesWon']), 'Some details are not directly confirmed in the books.');
});

function person(id: string, gamesWon: number[], uncertain?: string[]): Person {
  return { id, name: id, districtId: '12', gamesWon, uncertain, source: 'canon' };
}

test('victorByUnarchivedGameYear skips archived games and prefers the least uncertain victor', () => {
  const uncertainYear = person('uncertain-year', [50, 74], ['gamesWon']);
  const uncertainName = person('uncertain-name', [50], ['name']);
  const alpha = person('alpha', [75]);
  const moreUncertain = person('more-uncertain', [75], ['districtId']);
  const result = victorByUnarchivedGameYear(
    [uncertainYear, uncertainName, alpha, moreUncertain],
    new Set([74]),
  );
  assert.equal(result.get(50), uncertainName);
  assert.equal(result.get(75), alpha);
  assert.equal(result.has(74), false);
});
