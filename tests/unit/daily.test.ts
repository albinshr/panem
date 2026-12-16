import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDailyQuestions } from '../../src/features/engagement/daily';
import type { District, GameFile, Person } from '../../src/types/schema';

// Synthetic inputs exercise the field contract without assuming today's archive coverage.
function file(id: number, hasVictor = true): GameFile {
  const personId = `person-${id}`;
  return {
    id, year: id, era: 'Test', name: `Games ${id}`, source: 'canon',
    victorIds: hasVictor ? [personId] : [], placements: [],
    tributes: hasVictor ? [{ id: `tribute-${id}`, name: `Name ${id}`, personId, districtId: '1', gameId: id, source: 'canon' }] : [],
  };
}
const districts: District[] = [1, 2, 3, 4].map(n => ({ id: String(n), name: `District ${n}`, industry: `Industry ${n}`, region: 'test', svgPathId: `d-${n}`, source: 'canon' }));
function profiles(files: GameFile[]): Person[] {
  return files.flatMap(g => g.tributes.map(t => ({ id: t.personId!, name: t.name, districtId: t.districtId, gamesWon: [g.id], source: 'canon' as const })));
}

test('an unknown victor is not a Games without a victor', () => {
  const files = [9, 25, 51, 75].map(n => file(n, false));
  const questions = buildDailyQuestions(files, districts, []);
  assert.deepEqual(questions.filter(q => q.id.includes('no-victor')).map(q => q.id), ['game-history-no-victor-75']);
});

test('a victor quiz needs a confirmed year in both records, including for district and tribute questions', () => {
  const files = [1, 2, 3, 4, 5, 6, 7, 8].map(n => file(n));
  const people = profiles(files);
  people[4].uncertain = ['gamesWon'];
  files[5].source = 'adaptation';
  files[6].uncertain = ['victorIds'];
  people[7].gamesWon = [];
  const questions = buildDailyQuestions(files, districts, people);
  assert.deepEqual(questions.filter(q => q.id.startsWith('victor-winner')).map(q => q.answer), ['Name 1', 'Name 2', 'Name 3', 'Name 4']);
  assert(!questions.some(q => /\bName [5678]\b/.test(`${q.fact} ${q.options.join(' ')}`)));
});
