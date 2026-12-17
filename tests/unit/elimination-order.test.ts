import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { FanChronicle } from '../../src/data/fan-chronicle/schema';
import type { GameFile } from '../../src/types/schema';
import { bandHeading, elapsedTime, fanOrder, fateLabel, primaryOrder } from '../../src/features/game/elimination-order';

const game = {
  id: 75, name: 'Test Games', era: 'Test', year: 75, source: 'canon', victorIds: [],
  tributes: Array.from('abcdefghijk', id => ({ id, name: id.toUpperCase(), gameId: 75, source: 'canon', districtId: '1', personId: id })),
  placements: [
    { tributeId: 'a', place: 10 }, { tributeId: 'b', placeMin: 7, placeMax: 9 }, { tributeId: 'c', placeMin: 7, placeMax: 9 },
    { tributeId: 'd', place: 5 }, { tributeId: 'e', place: 5 }, { tributeId: 'f', causeOfDeath: 'Survived; no victor was crowned.' },
    { tributeId: 'g', causeOfDeath: 'Died before the arena.' }, { tributeId: 'h', causeOfDeath: 'Died at the reaping.' },
    { tributeId: 'i', place: 1 }, { tributeId: 'j', place: 1 },
  ],
} satisfies GameFile;

test('orders pre-arena entries and ranked bands, groups tied/ranged ranks, and accounts for every tribute exactly once', () => {
  const groups = primaryOrder({ ...game, victorIds: ['i','j'] });
  assert.deepEqual(groups.map(g => [g.kind, g.low, g.high, g.entries.map(e => e.tribute.id).join('')]), [
    ['before', undefined, undefined, 'hg'], ['rank',10,10,'a'], ['rank',7,9,'bc'], ['rank',5,5,'de'],
    ['unknown',undefined,undefined,'k'], ['survivor',undefined,undefined,'f'], ['victor',undefined,undefined,'ij'],
  ]);
  assert.match(bandHeading(groups[2]), /within this range is unknown/);
  assert.match(bandHeading(groups[3]), /Shared place/);
  assert.equal(bandHeading(groups.at(-1)!), 'Victors');
  assert.equal(fateLabel({ tributeId: 'a', place: 10 }), 'Fate not listed');
  assert.equal(fateLabel({ tributeId: 'f', causeOfDeath: 'Survived the Games.' }), 'Survived');
  assert.equal(elapsedTime(5940), '1h 39m');
});

test('overlapping intervals do not imply an exact internal sequence', () => {
  const groups = primaryOrder({ ...game, placements: [
    { tributeId:'a', placeMin:15, placeMax:19 }, { tributeId:'b', placeMin:12, placeMax:15 }, { tributeId:'c', placeMin:10, placeMax:12 },
  ] });
  assert.deepEqual([groups[0].low,groups[0].high,groups[0].entries.length], [10,19,3]);
});

test('fan rankings do not import a survivor or victor from another account', () => {
  const fan = { roster: [
    { id:'a', name:'Alice', district:1, age:15, placement:null }, { id:'b', name:'Beth', district:2, age:16, placement:2 },
    { id:'c', name:'Cara', district:3, age:null, placement:null, placementRange:[3,4] },
  ], victors: [], year:75 } as FanChronicle;
  const groups = fanOrder(fan);
  assert.deepEqual(groups.map(g => g.kind), ['rank','rank','unknown']);
  assert.equal(groups[2].entries[0].name, 'Alice');
  // A similarly spelled victor in the index is not the same roster identity.
  assert(!fanOrder({ ...fan, victors:['Alyce'] }).some(g => g.kind === 'victor'));
});
