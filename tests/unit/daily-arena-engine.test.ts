import assert from 'node:assert/strict';
import test from 'node:test';
import type { FanChronicle } from '../../src/data/fan-chronicle/schema';
import {
  ARENA_DISCLAIMER,
  canSimulateFanEdition,
  dailyArenaEdition,
  simulateArena,
  SPONSOR_GIFTS,
  type ArenaSimulation,
  type SponsorGift,
} from '../../src/features/daily-arena/engine';

function fixture(year = 32, size = 24, victors: string[] = ['Tribute 04']): FanChronicle {
  const code = String(year).padStart(3, '0');
  const title = `Fan Games ${year}`;
  return {
    id: `fan-game-${code}`,
    year,
    title,
    source: {
      title,
      url: `https://the-hunger-games-archives.fandom.com/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}?oldid=1`,
      revisionId: 1,
      timestamp: '2024-01-01T00:00:00Z',
    },
    coverage: 'edition',
    arena: 'Pine forest',
    victors,
    roster: Array.from({ length: size }, (_, index) => {
      const district = (index % 12) + 1;
      const slot = Math.floor(index / 12) + 1;
      const name = `Tribute ${String(index + 1).padStart(2, '0')}`;
      return {
        id: `fan-g${code}-d${String(district).padStart(2, '0')}-${slot}`,
        name,
        district,
        age: 12 + (index % 7),
        placement: victors.includes(name) ? 1 : null,
      };
    }),
    sections: [],
    summary: null,
  };
}

function assertIntegrity(entry: FanChronicle, sim: ArenaSimulation) {
  const size = entry.roster.length;
  assert.equal(sim.placements.length, size);
  assert.equal(new Set(sim.placements.map(placement => placement.id)).size, size);
  assert.deepEqual(sim.placements.map(placement => placement.id).sort(), entry.roster.map(tribute => tribute.id).sort());
  assert.deepEqual(sim.placements.map(placement => placement.place).sort((a, b) => a - b), Array.from({ length: size }, (_, index) => index + 1));
  const placeById = new Map(sim.placements.map(placement => [placement.id, placement.place]));
  assert.equal(placeById.get(sim.winnerId), 1);
  const deaths = sim.events.flatMap(event => event.deathIds);
  assert.equal(deaths.length, size - 1);
  assert.equal(new Set(deaths).size, size - 1);
  assert(!deaths.includes(sim.winnerId));
  for (const [index, id] of deaths.entries()) assert.equal(placeById.get(id), size - index);
  assert.equal(sim.events.at(-1)?.phase, 'finale');
}

test('daily edition selection is deterministic, order-insensitive, and rejects an empty year list', () => {
  const years = [50, 1, 9, 75, 1];
  const picked = dailyArenaEdition('2025-03-14', years);
  assert(years.includes(picked));
  assert.equal(picked, dailyArenaEdition('2025-03-14', years));
  assert.equal(picked, dailyArenaEdition('2025-03-14', [...years].reverse()));
  assert.throws(() => dailyArenaEdition('2025-03-14', []), /empty years array/);
});

test('simulation eligibility requires a full edition and at least eight unique roster rows', () => {
  assert.equal(canSimulateFanEdition(fixture(32, 8)), true);
  assert.equal(canSimulateFanEdition(fixture(32, 7)), false);
  assert.equal(canSimulateFanEdition({ ...fixture(32, 8), coverage: 'victor-index' }), false);
  const duplicate = fixture(32, 8);
  duplicate.roster[1] = { ...duplicate.roster[1], id: duplicate.roster[0].id };
  assert.equal(canSimulateFanEdition(duplicate), false);
});

test('identical input is deterministic and changed input changes the seed and event outcome', () => {
  const entry = fixture();
  const options = { dateKey: '2025-03-14', chosenTributeId: entry.roster[2].id, gift: 'water' as const };
  const first = simulateArena(entry, options);
  assert.deepEqual(simulateArena(fixture(), options), first);
  const fingerprint = (sim: ArenaSimulation) => sim.events.map(event => `${event.day}:${event.phase}:${event.text}:${event.deathIds.join('|')}`);
  const otherDate = simulateArena(entry, { ...options, dateKey: '2025-03-15' });
  assert.notEqual(otherDate.seed, first.seed);
  assert.notDeepEqual(fingerprint(otherDate), fingerprint(first));
  const otherGift = simulateArena(entry, { ...options, gift: 'weapon' });
  assert.notEqual(otherGift.seed, first.seed);
  assert.notDeepEqual(fingerprint(otherGift), fingerprint(first));
});

test('placements account for every tribute once and match the order of deaths', () => {
  const entry = fixture();
  const sim = simulateArena(entry, { dateKey: '2025-03-14', chosenTributeId: entry.roster[5].id, gift: 'food' });
  assertIntegrity(entry, sim);
  assert.equal(sim.winnerName, entry.roster.find(tribute => tribute.id === sim.winnerId)?.name);
});

test('the chosen tribute receives each sponsor gift and even the strongest gift does not guarantee victory', () => {
  const entry = fixture(33);
  assert.deepEqual(Object.fromEntries(SPONSOR_GIFTS.map(gift => [gift.id, gift.cost])), {
    rope: 1, water: 1, food: 1, medicine: 2, weapon: 2,
  });
  assert.match(ARENA_DISCLAIMER, /generated what-if/);
  for (const gift of SPONSOR_GIFTS) {
    const chosen = entry.roster[4];
    const first = simulateArena(entry, { dateKey: '2025-03-14', chosenTributeId: chosen.id, gift: gift.id });
    assert(first.events.some(event => event.giftUsed === gift.id && event.actorIds.includes(chosen.id)), gift.id);
    const placements: number[] = [];
    for (let day = 1; day <= 8; day++) {
      placements.push(simulateArena(entry, { dateKey: `2025-04-${String(day).padStart(2, '0')}`, chosenTributeId: chosen.id, gift: gift.id }).chosenPlacement);
    }
    assert(placements.some(place => place > 1), `${gift.id} guaranteed victory`);
  }
});

test('written victors map to roster IDs when present and comparison follows the generated winner', () => {
  const entry = fixture(34, 24, ['Tribute 04']);
  const sim = simulateArena(entry, { dateKey: '2025-03-14', chosenTributeId: entry.roster[0].id, gift: 'rope' });
  assert.deepEqual(sim.writtenVictorNames, ['Tribute 04']);
  assert.deepEqual(sim.writtenVictorIds, [entry.roster[3].id]);
  assert.equal(sim.writtenVictorMatched, sim.writtenVictorIds.includes(sim.winnerId));
  let matched: ArenaSimulation | undefined;
  for (let day = 1; day <= 100 && !matched; day++) {
    const candidate = simulateArena(entry, { dateKey: `2025-05-${String(day).padStart(3, '0')}`, chosenTributeId: entry.roster[0].id, gift: 'rope' });
    if (candidate.winnerId === entry.roster[3].id) matched = candidate;
  }
  assert(matched, 'expected a deterministic seed where the written victor wins');
  assert.equal(matched.writtenVictorMatched, true);
  const unmatched = simulateArena(fixture(34, 24, ['Missing Victor']), { dateKey: '2025-03-14', chosenTributeId: entry.roster[0].id, gift: 'rope' });
  assert.deepEqual(unmatched.writtenVictorNames, ['Missing Victor']);
  assert.deepEqual(unmatched.writtenVictorIds, []);
  assert.equal(unmatched.writtenVictorMatched, false);
  const absent = simulateArena(fixture(34, 24, []), { dateKey: '2025-03-14', chosenTributeId: entry.roster[0].id, gift: 'rope' });
  assert.deepEqual(absent.writtenVictorNames, []);
  assert.deepEqual(absent.writtenVictorIds, []);
  assert.equal(absent.writtenVictorMatched, false);
});

test('invalid editions, unknown tributes, and unknown gifts are rejected clearly', () => {
  const entry = fixture();
  const options = { dateKey: '2025-03-14', chosenTributeId: entry.roster[0].id, gift: 'medicine' as const };
  assert.throws(() => simulateArena(fixture(32, 7), options), /full edition with at least 8/);
  assert.throws(() => simulateArena({ ...entry, coverage: 'victor-index' }, options), /full edition with at least 8/);
  assert.throws(() => simulateArena(entry, { ...options, chosenTributeId: 'missing-tribute' }), /Unknown chosen tribute ID/);
  assert.throws(() => simulateArena(entry, { ...options, gift: 'jetpack' as SponsorGift }), /Unknown sponsor gift/);
});

test('a year 50-sized roster produces a complete ordered simulation', () => {
  const entry = fixture(50, 50, ['Tribute 07']);
  const sim = simulateArena(entry, { dateKey: '2025-03-14', chosenTributeId: entry.roster[25].id, gift: 'weapon' });
  assert.equal(sim.year, 50);
  assert.equal(sim.arena, 'Pine forest');
  assert(sim.events.length >= 50);
  assertIntegrity(entry, sim);
});
