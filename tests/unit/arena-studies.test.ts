import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fanArenaStudy, referenceArenaStudy, type ArenaStudy } from '../../src/data/arena-studies';
import type { GameFile } from '../../src/types/schema';
import type { FanChronicle } from '../../src/data/fan-chronicle/schema';

function record<T>(type: 'games' | 'fan-chronicle', year: number): T {
  return JSON.parse(readFileSync(new URL(`../../src/data/${type}/${String(year).padStart(3, '0')}.json`, import.meta.url), 'utf8'));
}

function checkStudy(study: ArenaStudy, host: string) {
  assert.ok(study.title && study.caveat && study.description);
  assert.ok(study.sources.length);
  for (const s of study.sources) {
    const url = new URL(s.url);
    assert.equal(url.hostname, host);
    assert.equal(url.searchParams.get('oldid'), null, 'source links must not pin a revision');
  }
  if (study.mode === 'setting') assert.equal(study.landmarks.length, 0, 'a setting is not a diagram');
  else {
    assert.ok(study.landmarks.length > 0);
    for (const p of study.landmarks) {
      assert.ok(p.detail && p.label && p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100);
    }
  }
}

test('reference diagrams are distinct from landscape-only and undocumented years', () => {
  const diagrams: number[] = [];
  for (let n = 1; n <= 75; n++) {
    const study = referenceArenaStudy(n);
    if (!study) continue;
    assert.equal(study.year, n); assert.equal(study.continuity, 'reference');
    checkStudy(study, 'thehungergames.fandom.com');
    if (study.mode === 'diagram') diagrams.push(n);
  }
  assert.deepEqual(diagrams, [10, 50, 74, 75]);
  assert.equal(referenceArenaStudy(73)?.basis, 'film');
  assert.equal(referenceArenaStudy(69)?.basis, 'companion');
  assert.equal(referenceArenaStudy(49)?.mode, 'setting');
  assert.equal(referenceArenaStudy(13), undefined);
  assert.equal(referenceArenaStudy(0), undefined);
});

test('the arena field takes precedence over the primary evidence on a mixed file', () => {
  const eighth = record<GameFile>('games', 8);
  assert.equal(eighth.basis, 'film');
  assert.equal(referenceArenaStudy(8, eighth)?.basis, 'book');
  assert.equal(referenceArenaStudy(8, { ...eighth, fieldBasis: { arena: 'draft' } }), undefined);
  assert.equal(referenceArenaStudy(10, eighth), undefined);
});

test('fan studies require the matching loaded edition; index-only entries never get invented geography', () => {
  for (let year = 1; year <= 75; year++) {
    const entry = record<FanChronicle>('fan-chronicle', year);
    const study = fanArenaStudy(year, entry);
    if (entry.coverage !== 'edition' || !entry.arena) assert.equal(study, undefined);
    if (!study) continue;
    assert.equal(study.year, year); assert.equal(study.basis, 'fan-story'); assert.equal(study.continuity, 'fan');
    checkStudy(study, 'the-hunger-games-archives.fandom.com');
  }
  const prison = record<FanChronicle>('fan-chronicle', 13);
  assert.equal(fanArenaStudy(13, prison)?.scene, 'island');
  assert.equal(fanArenaStudy(74, prison), undefined);
  assert.equal(fanArenaStudy(13), undefined);
});
