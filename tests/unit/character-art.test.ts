import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { primaryArtUrl } from '../../src/features/character-art/urls';
import { characterArt, characterArtFor } from '../../src/data/character-art';
import { EvidenceBasisSchema, RecordSourceSchema, type GameFile, type Person, type RecordSource } from '../../src/types/schema';

function records<T>(folder: string): T[] {
  const dir = new URL(`../../src/data/${folder}/`, import.meta.url);
  return readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
}

const people = records<Person>('people');
const games = records<GameFile>('games');
const sourceKey = (s: RecordSource) => `${s.url}?oldid=${s.revisionId}`;

// A citation already pinned in the archive can be checked without live Fandom access.
const citations = new Set([
  ...people.flatMap(p => p.sources ?? []),
  ...games.flatMap(g => [...(g.sources ?? []), ...g.tributes.flatMap(t => t.sources ?? []),
    ...(g.versionNotes ?? []).flatMap(n => n.sources)]),
].map(sourceKey));

test('every narrative motif identifies one person or unlinked tribute in the reference archive', () => {
  const eligible = [ ...people.map(p => p.id), ...games.flatMap(g => g.tributes.filter(t => !t.personId).map(t => t.id)) ];
  for (const [id, art] of Object.entries(characterArt)) {
    assert.equal(eligible.filter(k => k === id).length, 1, id);
    assert.equal(characterArtFor(id), art);
    assert.ok(art.label.trim() && art.reason.trim(), id);
    assert.ok(EvidenceBasisSchema.safeParse(art.basis).success, id);
    assert.ok(RecordSourceSchema.safeParse(art.source).success, id);
    assert.ok(citations.has(sourceKey(art.source)), `${id}: ${sourceKey(art.source)}`);
  }
});

test('lookup cannot match fan characters, display names, inherited keys or an unsourced person', () => {
  assert.equal(characterArtFor('katniss-everdeen')?.motif, 'pin');
  assert.equal(characterArtFor('074-rue')?.motif, 'flowers');
  for (const id of ['fan:katniss-everdeen', 'Katniss Everdeen', 'constructor', '__proto__', 'titus']) {
    assert.equal(characterArtFor(id), undefined, id);
  }
});

test('only stable primary IDs generate downloadable primary art URLs', () => {
  assert.equal(primaryArtUrl('person:peeta-mellark'), '/images/characters/person/peeta-mellark.svg');
  assert.equal(primaryArtUrl('tribute:074-rue'), '/images/characters/tribute/074-rue.svg');
  for (const key of ['fan:1:fan-g001-d01-1', 'fan:1:../fan-g001-d01-1', 'person:../katniss', 'Katniss Everdeen']) assert.throws(() => primaryArtUrl(key));
});
