import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { FanChronicle } from '../../src/data/fan-chronicle/schema';
import { fanTributeDistrictFromId, fanTributeYearFromId } from '../../src/data/fan-chronicle/ids';
import { fanTributeRecords, fanVictorFallbackId } from '../../src/data/fan-chronicle/records';

const editions: FanChronicle[] = readdirSync('src/data/fan-chronicle')
  .filter(file => /^\d{3}\.json$/.test(file))
  .map(file => JSON.parse(readFileSync(join('src/data/fan-chronicle', file), 'utf8')));

test('fan tribute IDs expose only the year and rostered district encoded in them', () => {
  assert.equal(fanTributeYearFromId('fan-g001-d01-1'), 1);
  assert.equal(fanTributeYearFromId('fan-g075-d12-6'), 75);
  assert.equal(fanTributeYearFromId('fan-game-004-victor-1'), 4);
  assert.equal(fanTributeYearFromId('fan-game-075-victor-2'), 75);
  assert.equal(fanTributeDistrictFromId('fan-g013-d02-1'), '2');
  assert.equal(fanTributeDistrictFromId('fan-game-004-victor-1'), null);
  for (const id of [
    'fan-g000-d01-1', 'fan-g076-d01-1', 'fan-g001-d00-1', 'fan-g001-d13-1',
    'fan-g001-d01-0', 'fan-game-000-victor-1', 'fan-game-004-victor-3', '../fan-g001-d01-1',
  ]) {
    assert.equal(fanTributeYearFromId(id), null, id);
    assert.equal(fanTributeDistrictFromId(id), null, id);
  }
});

test('normalized fan records cover every rostered tribute and named victor exactly once', () => {
  assert.equal(editions.length, 75);
  const ids = new Set<string>();
  let total = 0;
  for (const entry of editions) {
    const records = fanTributeRecords(entry);
    const fallbacks = entry.victors.filter(name => !entry.roster.some(tribute => tribute.name === name));
    assert.equal(records.length, entry.roster.length + fallbacks.length, `Games ${entry.year}`);
    for (const tribute of entry.roster) {
      const record = records.find(candidate => candidate.id === tribute.id);
      assert.equal(record?.name, tribute.name);
      assert.equal(record?.district, tribute.district);
      assert.equal(record?.age, tribute.age ?? null);
      assert.equal(record?.placement, tribute.placement ?? null);
    }
    for (const [index, name] of entry.victors.entries()) {
      const rostered = entry.roster.find(tribute => tribute.name === name);
      const expectedId = rostered?.id ?? fanVictorFallbackId(entry, index);
      const record = records.find(candidate => candidate.id === expectedId);
      assert.equal(record?.name, name, `Games ${entry.year} victor ${name}`);
      if (!rostered) assert.deepEqual({ district: record?.district, age: record?.age, placement: record?.placement }, { district: null, age: null, placement: 1 });
    }
    for (const record of records) {
      assert.equal(fanTributeYearFromId(record.id), entry.year, record.id);
      assert(!ids.has(record.id), `duplicate fan tribute ID ${record.id}`);
      ids.add(record.id);
      total++;
    }
  }
  assert.equal(total, ids.size);
  assert(total > 0);
});
