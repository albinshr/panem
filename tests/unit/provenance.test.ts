import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { GameFileSchema, DistrictSchema, PersonSchema, PlacementSchema, VersionNoteSchema } from '../../src/types/schema';
import { sourceBasis } from '../../src/types/source-basis';
import { parseInfobox, parseSource } from '../../scripts/scrape/wikitext';

function data(path: string) {
  return JSON.parse(readFileSync(new URL(`../../src/data/${path}.json`, import.meta.url), 'utf8'));
}
const game = (n: number) => GameFileSchema.parse(data(`games/${String(n).padStart(3, '0')}`));

test('legacy sources remain broad; referencing an adaptation does not make a film scene', () => {
  assert.equal(sourceBasis('canon'), 'book');
  assert.equal(sourceBasis('fanon'), 'inference');
  assert.equal(sourceBasis('theory'), 'theory');
  for (const title of ['Capitol Couture', 'The Hunger Games: Tribute Guide', 'The Hunger Games On Stage']) {
    const infobox = parseInfobox(`{{Games\n|mention=[[${title}]]\n}}`)!;
    assert.equal(sourceBasis(parseSource(infobox)), 'adaptation');
  }
});

test('basis overrides are limited to factual fields present on this kind of record', () => {
  const p = PersonSchema.parse(data('people/cashmere'));
  assert.equal(p.fieldBasis?.gamesWon, 'companion');
  for (const fieldBasis of [{ arena: 'film' }, { gamesWonn: 'book' }, { basis: 'film' }, { sources: 'film' }, { gamesWon: 'rumor' }]) {
    assert.equal(PersonSchema.safeParse({ ...p, fieldBasis }).success, false);
  }
  const id = { tributeId: '074-thresh' };
  assert.equal(PlacementSchema.safeParse({ ...id, fieldBasis: { killedBy: 'inference' } }).success, false);
  assert.equal(PlacementSchema.safeParse({ ...id, killedBy: '074-cato', fieldBasis: { killedBy: 'inference' } }).success, true);
});

test('book identities, screen ages, stage names and draft names can coexist on one roster', () => {
  const records = game(74).tributes;
  const fila = records.find(t => t.name === 'Fila')!;
  assert.deepEqual([fila.fieldBasis?.name, fila.fieldBasis?.age, fila.fieldBasis?.districtId], ['stage', 'film', 'book']);
  assert.equal(records.find(t => t.name === 'Bravura')?.fieldBasis?.name, 'draft');
  assert.equal(records.find(t => t.name === 'Jason')?.fieldBasis?.name, 'film');
  assert.equal(game(73).basis, 'film');
  assert.equal(game(73).tributes.find(t => t.name === 'Prospero')?.basis, 'draft');
  assert.equal(game(69).basis, 'companion');
  assert.equal(game(63).fieldBasis?.victorIds, 'inference');
});

test('district industry and a proposed real-world location have separate bases', () => {
  const d = DistrictSchema.parse(data('districts/12'));
  assert.deepEqual([d.fieldBasis?.industry, d.fieldBasis?.region, d.fieldBasis?.placementNote], ['book', 'book', 'theory']);
});

test('version comparisons are sourced, paired accounts rather than a shared summary', () => {
  for (const n of [10, 74]) {
    const note = game(n).versionNotes?.[0];
    assert.ok(note && note.book !== note.film && note.sources.length);
    assert.equal(VersionNoteSchema.safeParse({ ...note, sources: [] }).success, false);
    assert.equal(VersionNoteSchema.safeParse({ ...note, film: '' }).success, false);
    assert.equal(VersionNoteSchema.safeParse({ ...note, notes: 'unchecked' }).success, false);
  }
});
