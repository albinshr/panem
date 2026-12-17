import assert from 'node:assert/strict';
import test from 'node:test';
import { dateKey, previousDateKey } from '../../src/features/engagement/date';

test('dateKey formats local calendar dates with zero padding', () => {
  assert.equal(dateKey(new Date(2025, 0, 1)), '2025-01-01');
  assert.equal(dateKey(new Date(2024, 1, 9)), '2024-02-09');
});

test('previousDateKey crosses the year boundary', () => {
  assert.equal(previousDateKey('2025-01-01'), '2024-12-31');
});

test('previousDateKey respects leap and non-leap February lengths', () => {
  assert.equal(previousDateKey('2024-03-01'), '2024-02-29');
  assert.equal(previousDateKey('2025-03-01'), '2025-02-28');
});

test('previousDateKey crosses a daylight-saving change date by calendar day', () => {
  assert.equal(previousDateKey('2024-03-10'), '2024-03-09');
  assert.equal(previousDateKey('2024-11-03'), '2024-11-02');
});
