import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import {
  parseTourPosition,
  resolveActiveTour,
  storyTours,
  tourStartPath,
  validateStoryTours,
  withTourQuery,
} from '../../src/features/tours/tours';
import type { District, GameFile, Person } from '../../src/types/schema';

const readRecords = <T>(directory: string) => readdirSync(directory)
  .filter((file) => file.endsWith('.json'))
  .map((file) => JSON.parse(readFileSync(`${directory}/${file}`, 'utf8')) as T);

const records = {
  districts: readRecords<District>('src/data/districts'),
  games: readRecords<GameFile>('src/data/games'),
  people: readRecords<Person>('src/data/people'),
};

test('every guided tour stop resolves to an existing primary record', () => {
  assert.deepEqual(validateStoryTours(records), []);
  assert.equal(storyTours.length >= 3, true);
  for (const tour of storyTours) assert.equal(tour.stops.length >= 2, true);
});

test('tour positions round-trip through shareable record URLs', () => {
  const first = storyTours[0];
  const path = tourStartPath(first);
  assert.match(path, /^\/districts\/12\/\?/);
  const query = path.slice(path.indexOf('?'));
  assert.deepEqual(parseTourPosition(query), { tourId: first.id, stopIndex: 0 });

  const next = withTourQuery('/games/74/', '?atlas=geography&scale=1.5&x=2&y=3&layers=rail', first.id, 1);
  assert.match(next, /^\/games\/74\/\?/);
  const params = new URLSearchParams(next.slice(next.indexOf('?') + 1));
  assert.equal(params.get('atlas'), 'geography');
  assert.equal(params.get('scale'), '1.5');
  assert.equal(params.get('tour'), first.id);
  assert.equal(params.get('stop'), '2');
  assert.deepEqual(parseTourPosition(next.slice(next.indexOf('?'))), { tourId: first.id, stopIndex: 1 });
});

test('active tours require the current record to match the stop', () => {
  const position = { tourId: storyTours[0].id, stopIndex: 0 };
  assert.equal(resolveActiveTour(position, { type: 'district', id: '12' })?.stop.title, 'District 12');
  assert.equal(resolveActiveTour(position, { type: 'district', id: '11' }), null);
  assert.equal(resolveActiveTour({ tourId: 'missing', stopIndex: 0 }, { type: 'district', id: '12' }), null);
});

test('malformed tour query values fail closed', () => {
  for (const query of ['', '?tour=missing&stop=1', '?tour=katniss-district-12', '?tour=katniss-district-12&stop=0', '?tour=katniss-district-12&stop=99', '?tour=katniss-district-12&stop=1.5']) {
    assert.equal(parseTourPosition(query), null, query);
  }
});
