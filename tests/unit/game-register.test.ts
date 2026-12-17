import assert from 'node:assert/strict';
import test from 'node:test';
import { fanCoverageForYear, primaryCoverageForYear } from '../../src/features/game/game-register';
import type { GameFile, Person } from '../../src/types/schema';

const detailedGame = {
  id: 10,
  name: '10th Hunger Games',
  era: 'Early Games',
  year: 10,
  victorIds: [],
  placements: [],
  tributes: [],
  source: 'canon' as const,
} satisfies GameFile;

const victor = {
  id: 'example-victor',
  name: 'Example Victor',
  districtId: '1',
  gamesWon: [20],
  source: 'canon' as const,
} satisfies Person;

test('primary coverage derives detailed files, victor references, and empty years', () => {
  assert.equal(primaryCoverageForYear(10, [detailedGame], [victor]), 'detailed-file');
  assert.equal(primaryCoverageForYear(20, [], [victor]), 'victor-reference');
  assert.equal(primaryCoverageForYear(30, [], [victor]), 'no-primary-account');
});

test('detailed files take precedence over victor references for the same year', () => {
  const winner = { ...victor, gamesWon: [10] };
  assert.equal(primaryCoverageForYear(10, [detailedGame], [winner]), 'detailed-file');
});

test('fan coverage is explicit for editions, index-only records, and missing accounts', () => {
  assert.equal(fanCoverageForYear('edition'), 'edition');
  assert.equal(fanCoverageForYear('victor-index'), 'victor-index');
  assert.equal(fanCoverageForYear(undefined), 'no-fan-account');
});
