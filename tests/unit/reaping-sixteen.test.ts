import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  MAX_MISTAKES,
  REAPING_SIXTEEN_PUZZLES,
  dateSerial,
  effectiveStreak,
  evaluateGuess,
  puzzleForDate,
  puzzleItems,
  puzzleLost,
  puzzleWon,
  selectionsMatchingRule,
  shareResultText,
  streakAfterLoss,
  streakAfterWin,
  tilesForDate,
  validatePuzzleData,
  validatePuzzleDefinition,
  validatePuzzleShape,
  type PuzzleDefinition,
} from '../../src/features/reaping-sixteen/puzzles';
import { REAPING_SIXTEEN_STORAGE_KEY } from '../../src/features/reaping-sixteen/useReapingSixteen';
import { selectionKey } from '../../src/features/archive/selection';
import { GameFileSchema, PersonSchema } from '../../src/types/schema';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function readJsonDirectory(directory: string): unknown[] {
  return fs.readdirSync(directory)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')));
}

const games = readJsonDirectory(path.join(repoRoot, 'src/data/games')).map((record) => GameFileSchema.parse(record));
const people = readJsonDirectory(path.join(repoRoot, 'src/data/people')).map((record) => PersonSchema.parse(record));

function keysForGroup(puzzle: PuzzleDefinition, groupIndex: number): string[] {
  return puzzle.groups[groupIndex].items.map((item) => selectionKey(item.selection));
}

function addDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

test('the bank has at least seven distinct puzzles', () => {
  assert.ok(REAPING_SIXTEEN_PUZZLES.length >= 7);
  assert.equal(new Set(REAPING_SIXTEEN_PUZZLES.map((puzzle) => puzzle.id)).size, REAPING_SIXTEEN_PUZZLES.length);
});

test('every puzzle has sixteen unique selections in four labeled groups of four', () => {
  for (const puzzle of REAPING_SIXTEEN_PUZZLES) {
    assert.deepEqual(validatePuzzleShape(puzzle), [], puzzle.id);
    assert.equal(puzzle.groups.length, 4, puzzle.id);
    assert.equal(puzzleItems(puzzle).length, 16, puzzle.id);
    assert.equal(new Set(puzzleItems(puzzle).map((item) => selectionKey(item.selection))).size, 16, puzzle.id);
    assert.equal(new Set(puzzle.groups.map((puzzleGroup) => puzzleGroup.label.trim().toLowerCase())).size, 4, puzzle.id);
    for (const puzzleGroup of puzzle.groups) assert.equal(puzzleGroup.items.length, 4, `${puzzle.id}/${puzzleGroup.id}`);
  }
});

test('every selection, book-or-film display name, and rule matches the canonical archive data', () => {
  for (const puzzle of REAPING_SIXTEEN_PUZZLES) {
    assert.deepEqual(validatePuzzleDefinition(puzzle, games, people), [], puzzle.id);
    assert.deepEqual(validatePuzzleData(puzzle, games, people), [], puzzle.id);

    for (const puzzleGroup of puzzle.groups) {
      const expected = selectionsMatchingRule(puzzleGroup.rule, games, people).map(selectionKey).sort();
      const actual = puzzleGroup.items.map((item) => selectionKey(item.selection)).sort();
      assert.deepEqual(actual, expected, `${puzzle.id}/${puzzleGroup.id}`);
    }
  }
});

test('puzzle selections never use fan-chronicle ids', () => {
  for (const puzzle of REAPING_SIXTEEN_PUZZLES) {
    for (const item of puzzleItems(puzzle)) {
      assert.ok(!item.selection.id.startsWith('fan-'), item.selection.id);
    }
  }
});

test('group rules ignore inference and companion evidence', () => {
  const game = GameFileSchema.parse({
    id: 99,
    name: '99th Hunger Games',
    era: 'Test',
    year: 99,
    victorIds: [],
    placements: [],
    source: 'canon',
    tributes: [
      { id: '099-book', name: 'Book Name', districtId: '1', gameId: 99, source: 'canon' },
      { id: '099-inferred', name: 'Inferred Name', districtId: '1', gameId: 99, source: 'canon', fieldBasis: { districtId: 'inference' } },
    ],
  });
  assert.deepEqual(
    selectionsMatchingRule({ kind: 'game-districts', gameId: 99, districtIds: ['1'] }, [game], []).map(selectionKey),
    ['tribute:099-book'],
  );

  const companionVictor = PersonSchema.parse({
    id: 'companion-victor',
    name: 'Companion Victor',
    districtId: '3',
    gamesWon: [99],
    source: 'canon',
    fieldBasis: { gamesWon: 'companion' },
  });
  assert.deepEqual(
    selectionsMatchingRule({ kind: 'people-victor-districts', districtIds: ['3'] }, [], [companionVictor]),
    [],
  );
});

test('shape validation catches duplicate selections and duplicate labels', () => {
  const duplicateSelection = structuredClone(REAPING_SIXTEEN_PUZZLES[0]);
  duplicateSelection.groups[1].items[0].selection = duplicateSelection.groups[0].items[0].selection;
  assert.ok(validatePuzzleShape(duplicateSelection).some((error) => error.includes('duplicate selection')));

  const duplicateLabel = structuredClone(REAPING_SIXTEEN_PUZZLES[0]);
  duplicateLabel.groups[1].label = duplicateLabel.groups[0].label;
  assert.ok(validatePuzzleShape(duplicateLabel).some((error) => error.includes('duplicate group label')));
});

test('data validation catches missing ids and stale display names', () => {
  const missing = structuredClone(REAPING_SIXTEEN_PUZZLES[0]);
  missing.groups[0].items[0].selection = { type: 'person', id: 'missing-person' };
  assert.ok(validatePuzzleData(missing, games, people).some((error) => error.includes('missing person')));

  const staleName = structuredClone(REAPING_SIXTEEN_PUZZLES[0]);
  staleName.groups[0].items[0].name = 'Not the archive name';
  assert.ok(validatePuzzleData(staleName, games, people).some((error) => error.includes('is named')));
});

test('daily rotation is deterministic and does not repeat within seven consecutive days', () => {
  const firstKey = '2026-03-12';
  const first = puzzleForDate(firstKey, games, people);
  const second = puzzleForDate(firstKey, games, people);
  assert.ok(first);
  assert.equal(second?.id, first.id);

  const rotatingIds = Array.from({ length: 7 }, (_, index) => puzzleForDate(addDays(firstKey, index), games, people)?.id);
  assert.equal(new Set(rotatingIds).size, 7);
  assert.notEqual(dateSerial('2024-02-29'), null);
  assert.equal(dateSerial('2026-02-29'), null);
});

test('daily selection skips puzzles that reference unavailable data', () => {
  assert.equal(puzzleForDate('2026-03-12'), null);
  const withoutHaymitch = people.filter((person) => person.id !== 'haymitch-abernathy');
  const selected = puzzleForDate('2026-03-12', games, withoutHaymitch);
  assert.ok(selected);
  assert.deepEqual(validatePuzzleDefinition(selected, games, withoutHaymitch), []);
  assert.ok(!puzzleItems(selected).some((item) => item.selection.type === 'person' && item.selection.id === 'haymitch-abernathy'));
});

test('tile order is deterministic for a puzzle and date', () => {
  const puzzle = puzzleForDate('2026-03-12', games, people);
  assert.ok(puzzle);
  const first = tilesForDate(puzzle, '2026-03-12');
  const second = tilesForDate(puzzle, '2026-03-12');
  assert.deepEqual(second, first);
  assert.equal(first.length, 16);
  assert.equal(new Set(first.map((tile) => tile.key)).size, 16);
});

test('guess evaluation accepts an exact group in any order and rejects other sets', () => {
  const puzzle = puzzleForDate('2026-03-12', games, people);
  assert.ok(puzzle);
  const correctKeys = keysForGroup(puzzle, 0).reverse();
  const correct = evaluateGuess(puzzle, correctKeys);
  assert.equal(correct.kind, 'correct');
  if (correct.kind === 'correct') assert.equal(correct.group.id, puzzle.groups[0].id);

  const wrongKeys = [
    ...keysForGroup(puzzle, 0).slice(0, 3),
    keysForGroup(puzzle, 1)[0],
  ];
  assert.equal(evaluateGuess(puzzle, wrongKeys).kind, 'wrong');
  assert.equal(evaluateGuess(puzzle, correctKeys.slice(0, 3)).kind, 'incomplete');
});

test('win, loss, and streak helpers follow the daily rules', () => {
  const puzzle = REAPING_SIXTEEN_PUZZLES[0];
  assert.equal(puzzleWon(puzzle, puzzle.groups.map((puzzleGroup) => puzzleGroup.id)), true);
  assert.equal(puzzleWon(puzzle, puzzle.groups.slice(0, 3).map((puzzleGroup) => puzzleGroup.id)), false);
  assert.equal(puzzleLost(MAX_MISTAKES), true);
  assert.equal(puzzleLost(MAX_MISTAKES - 1), false);

  const record = { streak: 3, lastSolvedDate: '2026-03-11' };
  assert.equal(effectiveStreak(record, '2026-03-12'), 3);
  assert.equal(effectiveStreak(record, '2026-03-14'), 0);
  assert.deepEqual(streakAfterWin(record, '2026-03-12'), { streak: 4, lastSolvedDate: '2026-03-12' });
  assert.deepEqual(streakAfterWin(record, '2026-03-14'), { streak: 1, lastSolvedDate: '2026-03-14' });
  assert.deepEqual(streakAfterLoss(record), { streak: 0, lastSolvedDate: '2026-03-11' });
});

test('share text is spoiler-safe and summarizes the result grid', () => {
  const puzzle = puzzleForDate('2026-03-12', games, people);
  assert.ok(puzzle);
  const wrongGuess = [
    ...keysForGroup(puzzle, 0).slice(0, 3),
    keysForGroup(puzzle, 1)[0],
  ];
  const correctGuesses = puzzle.groups.map((_, index) => keysForGroup(puzzle, index));
  const text = shareResultText({
    puzzle,
    dateKey: '2026-03-12',
    guesses: [wrongGuess, ...correctGuesses],
    status: 'won',
    mistakes: 1,
    streak: 2,
  });

  assert.ok(text);
  assert.match(text, /Reaping Sixteen 2026-03-12/);
  assert.match(text, /Solved with 3 of 4 torches left/);
  assert.match(text, /Streak: 2 days/);
  assert.match(text, /⬛⬛⬛⬛/);
  for (const puzzleGroup of puzzle.groups) {
    assert.ok(!text.includes(puzzleGroup.label), puzzleGroup.label);
    for (const item of puzzleGroup.items) {
      const escapedName = item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wholeName = new RegExp(`(^|[^A-Za-z])${escapedName}([^A-Za-z]|$)`);
      assert.ok(!wholeName.test(text), item.name);
    }
  }

  const lossText = shareResultText({
    puzzle,
    dateKey: '2026-03-12',
    guesses: [wrongGuess],
    status: 'lost',
    mistakes: 4,
    streak: 0,
  });
  assert.match(lossText ?? '', /Not solved; no torches left/);
});

test('the local storage key is stable', () => {
  assert.equal(REAPING_SIXTEEN_STORAGE_KEY, 'panem-reaping-sixteen-v1');
});
