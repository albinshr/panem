import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { portraitNotes, portraitNotesFor, portraitNotesForKey } from '../../src/data/portrait-notes';
import type { GameFile, Person } from '../../src/types/schema';

function records<T>(folder: string): T[] {
  const dir = new URL(`../../src/data/${folder}/`, import.meta.url);
  return readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
}

test('every portrait note belongs to an actual reference record and pins its book evidence', () => {
  const ids = new Set([...records<Person>('people').map(p => p.id), ...records<GameFile>('games').flatMap(g => g.tributes.map(t => t.id))]);
  for (const [id, note] of Object.entries(portraitNotes)) {
    assert.ok(ids.has(id), id);
    assert.equal(note.basis, 'book');
    assert.ok(note.context.length && note.source.title.length);
    assert.equal(new URL(note.source.url).hostname, 'thehungergames.fandom.com');
    assert.ok(Number.isSafeInteger(note.source.revisionId) && note.source.revisionId > 0);
  }
});

test('portrait lookup never borrows book appearances for fan names, other namespaces, or unknown people', () => {
  for (const key of ['fan:katniss-everdeen', 'fan:074-rue', 'district:wiress', 'person:074-rue', 'tribute:wiress', 'game:50', 'person:titus', 'Katniss Everdeen', '__proto__']) {
    assert.equal(portraitNotesForKey(key), undefined, key);
  }
  assert.equal(portraitNotesFor('katniss-everdeen'), portraitNotesForKey('person:katniss-everdeen'));
  assert.equal(portraitNotesFor('074-rue'), portraitNotesForKey('tribute:074-rue'));
  assert.equal(portraitNotesFor('fan-g001-d02-1'), undefined);
});

test('notes respect life stage and leave unattested traits unspecified', () => {
  const young = portraitNotesForKey('tribute:065-finnick-odair')!;
  const older = portraitNotesForKey('tribute:075-finnick-odair')!;
  assert.equal(young.lifeStage, 'teen'); assert.equal(older.lifeStage, 'adult');
  assert.equal(young.skinTone, undefined); assert.equal(older.skinTone, 'tan');
  assert.equal(portraitNotesFor('050-haymitch-abernathy')?.lifeStage, 'teen');
  assert.equal(portraitNotesFor('haymitch-abernathy')?.lifeStage, 'middle-aged');
  assert.equal(portraitNotesFor('lucy-gray-baird')?.skinTone, undefined);
  assert.equal(portraitNotesFor('074-rue')?.hairStyle, undefined);
  assert.equal(portraitNotesFor('074-rue')?.hairVolume, 'thick');
  assert.equal(portraitNotesFor('074-rue')?.filmFill?.traits.hairStyle, 'curls');
  assert.equal(portraitNotesFor('peeta-mellark')?.build, 'broad');
  assert.equal(portraitNotesFor('coriolanus-snow')?.skinTone, undefined);
  assert.equal(portraitNotesFor('coriolanus-snow')?.filmFill?.traits.skinTone, 'fair');
  assert.equal(portraitNotesFor('coriolanus-snow')?.lipShape, 'full');
  assert.equal(portraitNotesFor('finnick-odair')?.hairStyle, undefined);
  assert.equal(portraitNotesFor('finnick-odair')?.filmFill?.traits.hairStyle, 'waves');
  assert.equal(portraitNotesFor('011-mags-flanagan'), undefined);
});

test('accessories belong to their documented scenes, not a district or all appearances', () => {
  assert.equal(portraitNotesFor('beetee-latier')?.accessory, 'glasses');
  assert.equal(portraitNotesFor('075-beetee-latier')?.accessory, 'glasses');
  assert.equal(portraitNotesFor('010-lucy-gray-baird')?.accessory, 'flowers');
  assert.equal(portraitNotesFor('075-wiress')?.accessory, undefined);
  assert.equal(portraitNotesFor('034-beetee-latier')?.accessory, undefined);
});

test('Beetee keeps the full physical description from Catching Fire', () => {
  const beetee = portraitNotesFor('beetee-latier')!;
  assert.equal(beetee.lifeStage, 'middle-aged');
  assert.equal(beetee.genderPresentation, 'male');
  assert.equal(beetee.build, 'slight');
  assert.equal(beetee.skinTone, 'ashen');
  assert.equal(beetee.hairTone, 'dark');
  assert.equal(beetee.accessory, 'glasses');
});
