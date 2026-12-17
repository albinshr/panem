import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { curatedFanArena, fanArenaCoverage } from '../../src/data/fan-arena-studies';
import type { FanChronicle } from '../../src/data/fan-chronicle/schema';

function edition(year: number): FanChronicle {
  return JSON.parse(readFileSync(new URL(`../../src/data/fan-chronicle/${String(year).padStart(3, '0')}.json`, import.meta.url), 'utf8'));
}

test('every reviewed fan venue stays attached to its own revision and level of geographic detail', () => {
  const tally = { mapped: 0, illustrated: 0, 'name-only': 0, unavailable: 0 };
  for (let year = 1; year <= 75; year++) {
    const entry = edition(year), coverage = fanArenaCoverage(entry), study = curatedFanArena(entry);
    tally[coverage]++;
    if (!study) {
      assert.ok(entry.coverage === 'victor-index' || year === 16, `Unreviewed venue: ${year}`);
      continue;
    }
    assert.equal(study.continuity, 'fan');
    assert.equal(study.basis, 'fan-story');
    assert.equal(study.sources[0].url, entry.source.url);
    assert.equal(study.sources[0].revisionId, entry.source.revisionId);
    assert.equal(study.landmarks.length > 0, coverage === 'mapped');
    assert.equal(new Set(study.landmarks.map(pin => pin.label)).size, study.landmarks.length);
  }
  assert.deepEqual(tally, { mapped: 21, illustrated: 44, 'name-only': 1, unavailable: 9 });
});

test('a changed revision cannot inherit old pins, nor can conflicting descriptions produce a composite map', () => {
  const prison = edition(13);
  assert.deepEqual(curatedFanArena(prison)?.landmarks.map(p => p.label), ['Prison island', 'Sea']);
  assert.equal(curatedFanArena({ ...prison, source: { ...prison.source, revisionId: prison.source.revisionId + 1 } }), undefined);
  assert.equal(fanArenaCoverage(edition(16)), 'name-only');
  assert.equal(curatedFanArena(edition(16)), undefined);
});
