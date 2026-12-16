import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FanChronicleSchema } from '../../src/data/fan-chronicle/schema';

const record = (year: number) => FanChronicleSchema.parse(JSON.parse(readFileSync(
  new URL(`../../src/data/fan-chronicle/${String(year).padStart(3,'0')}.json`, import.meta.url), 'utf8',
)));

test('each requested year has a separately attributed and namespaced record', () => {
  for (let year = 1; year <= 75; year++) assert.equal(record(year).year, year);
});

test('first edition, winner-only fallback, pre-arena rankings and co-victors', () => {
  const first = record(1);
  assert.equal(first.roster.length,24);
  assert.equal(first.roster.find(p => p.name === 'Semel Hunt')?.placement,1);
  assert.equal(first.sections.find(s => s.kind === 'reaping')?.url, `${first.source.url}#The_Reaping`);
  assert.equal(record(26).coverage, 'victor-index');
  assert.equal(record(50).roster.find(p => p.name === 'Woodbine Chance')?.placement,50);
  assert.deepEqual(record(74).victors, ['Katniss Everdeen','Peeta Mellark']);
  assert.deepEqual(record(75).victors, []);
});

test('rejects namespace collisions, invalid rank, mislabeled source, and links off-revision', () => {
  const src = record(1);
  for (const bad of [
    {...src, year: 2}, {...src, source: {...src.source, url: src.source.url.replace('the-hunger-games-archives.', '')}},
    {...src, coverage: 'victor-index'}, {...src, roster: [src.roster[0], src.roster[0]]},
    {...src, roster: [{...src.roster[0], id: 'canon-g001-d01-1'}]},
    {...src, roster: [{...src.roster[0], placement: 50}]},
    {...src, roster: [{...src.roster[0], placement: 1, placementRange: [2,3]}]},
  ]) assert.equal(FanChronicleSchema.safeParse(bad).success, false);
});
