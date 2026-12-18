import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { buildMapQuizQuestions, chooseMapQuizQuestion } from '../../src/features/engagement/map-quiz';
import type { District } from '../../src/types/schema';

const districts = readdirSync('src/data/districts')
  .filter((file) => file.endsWith('.json'))
  .map((file) => JSON.parse(readFileSync(`src/data/districts/${file}`, 'utf8')) as District)
  .sort((a, b) => (a.id === 'capitol' ? 99 : Number(a.id)) - (b.id === 'capitol' ? 99 : Number(b.id)));

test('map quiz uses only book-evidenced district industries', () => {
  assert.deepEqual(buildMapQuizQuestions(districts).map((question) => question.districtId), [
    '1', '2', '3', '4', '7', '8', '9', '10', '11', '12', '13',
  ]);
  assert.equal(buildMapQuizQuestions(districts).some((question) => question.districtId === 'capitol'), false);
});

test('map quiz skips an uncertain industry and can avoid repeating a question', () => {
  const district12 = districts.find((district) => district.id === '12')!;
  const uncertain12: District = { ...district12, uncertain: [...(district12.uncertain ?? []), 'industry'] };
  const questions = buildMapQuizQuestions(districts.map((district) => district.id === '12' ? uncertain12 : district));
  assert.equal(questions.some((question) => question.districtId === '12'), false);

  const next = chooseMapQuizQuestion(districts, '1', () => 0);
  assert.equal(next?.districtId, '2');
});
