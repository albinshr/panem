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

test('explicit non-book sources on an otherwise canonical winner, name or year exclude the disputed attribution', () => {
  const files = Array.from({ length: 10 }, (_, i) => file(i + 1));
  const people = profiles(files);
  files[4].fieldBasis = { victorIds: 'film' };
  people[5].fieldBasis = { gamesWon: 'companion' };
  files[6].tributes[0].fieldBasis = { name: 'draft' };
  files[7].fieldBasis = { year: 'inference' };
  files[8].tributes[0].basis = 'stage';
  files[9].tributes[0].fieldBasis = { bio: 'film' };
  files[9].tributes[0].bio = 'A film-only detail.';
  const wins = buildDailyQuestions(files, districts, people).filter(q => q.id.startsWith('victor-winner-'));
  assert.deepEqual(wins.map(q => q.answer), ['Name 1', 'Name 2', 'Name 3', 'Name 4', 'Name 10']);
  assert(wins.every(q => q.options.every(name => !/^Name [5-9]$/.test(name))));
});

test('ages, placements, killings and districts use the source of the individual field', () => {
  const game = file(10, false);
  for (let n = 1; n <= 7; n++) {
    game.tributes.push({ id: `tribute-${n}`, name: `Name ${n}`, gameId: 10, districtId: '1', age: n + 10, source: 'canon' });
    game.placements.push({ tributeId: `tribute-${n}`, place: n, killedBy: 'tribute-1' });
  }
  game.tributes[4].fieldBasis = { age: 'companion', districtId: 'inference' };
  game.placements[4].fieldBasis = { place: 'film', killedBy: 'draft' };
  game.placements[5].basis = 'adaptation';
  const ids = buildDailyQuestions([game], districts).map(q => q.id);
  for (const id of ['tribute-age-tribute-5', 'tribute-district-tribute-5', 'tribute-place-tribute-5', 'killer-tribute-5', 'tribute-place-tribute-6']) assert(!ids.includes(id), id);
  for (const id of ['tribute-age-tribute-1', 'tribute-place-tribute-2', 'killer-tribute-3', 'tribute-district-tribute-4', 'tribute-age-tribute-6']) assert(ids.includes(id), id);
});

test('a companion-only full name is not reused as a book quiz prompt for a returning tribute', () => {
  const game = file(75, false);
  game.tributes = [{ id: 'returning-victor', gameId: 75, districtId: '4', name: 'Example Fullname', personId: 'example', source: 'canon' }];
  const person: Person = { id: 'example', districtId: '4', name: 'Example Fullname', gamesWon: [11], source: 'canon', fieldBasis: { name: 'companion' } };
  assert(!buildDailyQuestions([game], districts, [person]).some(q => q.prompt.includes('Example Fullname')));
  game.tributes[0].name = 'Example';
  assert(buildDailyQuestions([game], districts, [person]).some(q => q.prompt.includes('Example represent')));
});
