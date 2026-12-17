import assert from 'node:assert/strict';
import test from 'node:test';
import {
  READING_HISTORY_LIMIT,
  READING_HISTORY_STORAGE_KEY,
  addReadingHistoryEntry,
  loadReadingHistory,
  normalizeReadingHistory,
  saveReadingHistory,
} from '../../src/features/engagement/reading-history';

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

test('reading history prepends new records, collapses duplicates, and caps the list', () => {
  let entries: ReturnType<typeof addReadingHistoryEntry> = [];
  entries = addReadingHistoryEntry(entries, { type: 'game', id: 74 }, 100);
  entries = addReadingHistoryEntry(entries, { type: 'district', id: '12' }, 200);
  entries = addReadingHistoryEntry(entries, { type: 'game', id: 74 }, 300);
  assert.deepEqual(entries, [
    { key: 'game:74', openedAt: 300 },
    { key: 'district:12', openedAt: 200 },
  ]);

  for (let year = 1; year <= READING_HISTORY_LIMIT + 2; year += 1) {
    entries = addReadingHistoryEntry(entries, { type: 'game', id: year }, 400 + year);
  }
  assert.equal(entries.length, READING_HISTORY_LIMIT);
  assert.equal(entries[0].key, `game:${READING_HISTORY_LIMIT + 2}`);
  assert(!entries.some((entry) => entry.key === 'game:74'));
});

test('reading history normalization keeps newest valid rows and drops malformed or unknown keys', () => {
  assert.deepEqual(normalizeReadingHistory([
    { key: 'game:74', openedAt: 100 },
    { key: 'district:12', openedAt: 300 },
    { key: 'game:74', openedAt: 200 },
    { key: 'game:not-a-year', openedAt: 400 },
    { key: 'fan-tribute:not-a-fan-id', openedAt: 500 },
    { key: 'district:12' },
    'bad',
  ]), [
    { key: 'district:12', openedAt: 300 },
    { key: 'game:74', openedAt: 200 },
  ]);
});

test('reading history saves and reloads through local storage without passport data', () => {
  const storage = memoryStorage();
  const entries = [
    { key: 'person:katniss-everdeen', openedAt: 200 },
    { key: 'game:74', openedAt: 100 },
  ];
  assert.equal(saveReadingHistory(entries, storage), true);
  assert.deepEqual(loadReadingHistory(storage), entries);
  const saved = JSON.parse(storage.getItem(READING_HISTORY_STORAGE_KEY) ?? 'null');
  assert(!Object.prototype.hasOwnProperty.call(saved, 'visited'));
});
