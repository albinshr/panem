import assert from 'node:assert/strict';
import test from 'node:test';
import { progressKeys, summarizeProgress, type FanIndexRow } from '../../src/features/engagement/progress';
import type { District, GameFile, Person, Tribute } from '../../src/types/schema';

function tribute(id: string, gameId: number, personId?: string): Tribute {
  return {
    id,
    name: `Tribute ${id}`,
    districtId: '1',
    gameId,
    ...(personId ? { personId } : {}),
    source: 'canon',
  };
}

function game(id: number, tributes: Tribute[] = []): GameFile {
  return {
    id,
    name: `Games ${id}`,
    era: 'Test era',
    year: id,
    victorIds: [],
    placements: [],
    tributes,
    source: 'canon',
  };
}

function district(id: string): District {
  return {
    id,
    name: `District ${id}`,
    industry: `Industry ${id}`,
    region: 'Test region',
    svgPathId: `district-${id}`,
    source: 'canon',
  };
}

function person(id: string): Person {
  return {
    id,
    name: `Person ${id}`,
    districtId: '1',
    gamesWon: [],
    source: 'canon',
  };
}

function count(keys: string[], wanted: string): number {
  return keys.filter((key) => key === wanted).length;
}

const fanRows: FanIndexRow[] = [
  ['Rostered Tribute', 1, 1, 0, 'fan-g001-d01-1'],
  ['Fallback Victor', 4, null, 1, 'fan-game-004-victor-1'],
];
const expectedFanKeys = ['fan-tribute:fan-g001-d01-1', 'fan-tribute:fan-game-004-victor-1'];

test('all 75 Games years appear once even when canonical files are missing', () => {
  const keys = progressKeys([game(1), game(1), game(75)], [], []);
  assert.deepEqual(keys, Array.from({ length: 75 }, (_, index) => `game:${index + 1}`));
});

test('record keys are deduplicated and linked tributes stay people', () => {
  const files = [
    game(10, [tribute('unlinked-tribute', 10), tribute('linked-tribute', 10, 'person-a')]),
    game(11, [tribute('unlinked-tribute', 11)]),
  ];
  const keys = progressKeys(files, [district('1'), district('1')], [person('person-a'), person('person-a')]);

  assert.equal(count(keys, 'district:1'), 1);
  assert.equal(count(keys, 'game:10'), 1);
  assert.equal(count(keys, 'person:person-a'), 1);
  assert.equal(count(keys, 'tribute:unlinked-tribute'), 1);
  assert(!keys.includes('tribute:linked-tribute'));
  assert.equal(new Set(keys).size, keys.length);

  const summary = summarizeProgress(['game:1', 'game:1'], ['game:1']);
  assert.deepEqual(
    { total: summary.total, opened: summary.opened, percent: summary.percent },
    { total: 1, opened: 1, percent: 100 },
  );
});

test('fan rows are included only when fan canon is enabled', () => {
  const enabledKeys = progressKeys([], [], [], fanRows, true);
  assert.deepEqual(enabledKeys.filter((key) => key.startsWith('fan-tribute:')), expectedFanKeys);

  for (const keys of [progressKeys([], [], [], fanRows), progressKeys([], [], [], fanRows, false)]) {
    assert(!keys.some((key) => key.startsWith('fan-tribute:')));
  }

  const enabledSummary = summarizeProgress(expectedFanKeys, expectedFanKeys, fanRows, true);
  assert.deepEqual(
    { total: enabledSummary.total, opened: enabledSummary.opened, percent: enabledSummary.percent },
    { total: 2, opened: 2, percent: 100 },
  );

  const disabledSummary = summarizeProgress(expectedFanKeys, expectedFanKeys, fanRows, false);
  assert.deepEqual(
    { total: disabledSummary.total, opened: disabledSummary.opened, percent: disabledSummary.percent },
    { total: 0, opened: 0, percent: 0 },
  );
});

test('malformed fan rows are skipped without throwing', () => {
  const rows = [
    null,
    undefined,
    [],
    ['Valid shape plus extra', 1, 1, 0, 'fan-g001-d01-1', 'extra'],
    ['', 1, 1, 0, 'fan-g001-d01-1'],
    ['Bad year', 0, 1, 0, 'fan-g001-d01-1'],
    ['Bad year', 76, 1, 0, 'fan-g001-d01-1'],
    ['Bad district', 1, 0, 0, 'fan-g001-d01-1'],
    ['Bad district', 1, 13, 0, 'fan-g001-d01-1'],
    ['Bad victor flag', 1, 1, Number.NaN, 'fan-g001-d01-1'],
    ['Mismatched year', 2, 1, 0, 'fan-g001-d01-1'],
    ['Bad id', 1, 1, 0, 'not-a-fan-id'],
    ['Missing id', 1, 1, 0, null],
    ['Valid Tribute', 1, 1, 0, 'fan-g001-d01-1'],
  ] as unknown as FanIndexRow[];

  const keys = progressKeys([], [], [], rows, true).filter((key) => key.startsWith('fan-tribute:'));
  assert.deepEqual(keys, ['fan-tribute:fan-g001-d01-1']);
});

test('stale and unknown visited keys do not count as opened', () => {
  const keys = ['district:1', 'game:1', 'person:person-a'];
  const summary = summarizeProgress(keys, [
    'game:1',
    'game:99',
    'tribute:missing',
    'fan-tribute:fan-g001-d01-1',
    'not-an-archive-key',
  ]);

  assert.equal(summary.total, 3);
  assert.equal(summary.opened, 1);
});

test('segments keep canonical tributes and fan tributes separate', () => {
  const files = [game(10, [
    tribute('unlinked-a', 10),
    tribute('unlinked-b', 10),
    tribute('linked-tribute', 10, 'person-a'),
  ])];
  const keys = progressKeys(files, [district('1'), district('2')], [person('person-a')], fanRows, true);
  const summary = summarizeProgress(keys, [
    'district:1',
    'game:10',
    'person:person-a',
    'tribute:unlinked-a',
    'fan-tribute:fan-g001-d01-1',
  ], fanRows, true);

  assert.deepEqual(summary.segments.map(({ id, total, opened }) => [id, total, opened]), [
    ['districts', 2, 1],
    ['games', 75, 1],
    ['people', 1, 1],
    ['tributes', 2, 1],
    ['fan-tributes', 2, 1],
  ]);
  assert.equal(summary.total, 82);
  assert.equal(summary.opened, 5);
});

test('percent rounds to the nearest integer and empty totals are zero', () => {
  const keys = ['game:1', 'game:2', 'game:3'];
  assert.equal(summarizeProgress(keys, ['game:1']).percent, 33);
  assert.equal(summarizeProgress(keys, ['game:1', 'game:2']).percent, 67);

  const empty = summarizeProgress([], ['game:1']);
  assert.deepEqual(
    { total: empty.total, opened: empty.opened, percent: empty.percent },
    { total: 0, opened: 0, percent: 0 },
  );
});
