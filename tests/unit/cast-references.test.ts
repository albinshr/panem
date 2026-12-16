import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import { castByPerson, CAST_SOURCE, PHOTO_LICENSE } from '../../src/data/cast-references';
import { primaryArtUrl } from '../../src/features/character-art/urls';

test('cast references belong to existing people, with small local images and retained credits', () => {
  const files = new URL('../../public/cast-references/', import.meta.url);
  const credits = readFileSync(new URL('CREDITS.txt', files), 'utf8');
  assert.ok(credits.includes(CAST_SOURCE) && credits.includes(PHOTO_LICENSE.url));
  for (const [id, photo] of Object.entries(castByPerson)) {
    assert.ok(photo && photo.width > 0 && photo.height > 0, id);
    assert.ok(existsSync(new URL(`../../src/data/people/${id}.json`, import.meta.url)));
    const image = readFileSync(new URL(photo.image, files));
    assert.equal(image.readUInt16BE(0), 0xffd8);
    assert.ok(image.length < 128 * 1024);
    for (const credit of [photo.image, photo.photographer, photo.photographerUrl, String(photo.commonsRevision)]) assert.ok(credits.includes(credit), credit);
  }
});

test('only stable primary IDs generate downloadable primary art URLs', () => {
  assert.equal(primaryArtUrl('person:peeta-mellark'), '/images/characters/person/peeta-mellark.svg');
  assert.equal(primaryArtUrl('tribute:074-rue'), '/images/characters/tribute/074-rue.svg');
  for (const key of ['fan:1:fan-g001-d01-1', 'person:../katniss', 'Katniss Everdeen']) assert.throws(() => primaryArtUrl(key));
});
