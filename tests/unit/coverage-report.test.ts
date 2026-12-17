import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCoverageReport, type CoverageInput } from '../../scripts/coverage-report';
import type { District, GameFile, Person } from '../../src/types/schema';
import type { FanChronicle } from '../../src/data/fan-chronicle/schema';
import type { Theory } from '../../src/data/theories/schema';

const district: District = {
  id: '12', name: 'District 12', industry: 'Coal', region: 'Appalachia', svgPathId: '12', source: 'canon', uncertain: ['placementNote'],
};
const sparseGame: GameFile = {
  id: 2,
  name: '2nd Hunger Games',
  era: 'Early Games',
  year: 2,
  victorIds: [],
  placements: [{ tributeId: '002-no-position' }],
  tributes: [
    { id: '002-no-position', name: 'No Position', districtId: '12', gameId: 2, source: 'canon', uncertain: ['age'] },
    { id: '002-unplaced', name: 'Unplaced Tribute', districtId: '12', gameId: 2, source: 'canon', bio: 'Named but not placed.' },
  ],
  source: 'canon',
  uncertain: ['arena'],
};
const uncertainVictor: Person = {
  id: 'uncertain-victor', name: 'Uncertain Victor', districtId: '12', gamesWon: [2, 4], source: 'canon', uncertain: ['gamesWon'],
};
const appearancelessPerson: Person = {
  id: 'appearanceless-person', name: 'Appearanceless Person', districtId: '12', gamesWon: [], source: 'canon',
};
const fanEdition: FanChronicle = {
  id: 'fan-game-002',
  year: 2,
  title: '2nd Hunger Games (fan)',
  source: { title: '2nd Hunger Games', url: 'https://the-hunger-games-archives.fandom.com/wiki/2nd_Hunger_Games?oldid=123', revisionId: 123, timestamp: '2026-01-01T00:00:00Z' },
  coverage: 'edition',
  arena: null,
  victors: ['Fan Victor'],
  roster: [{ id: 'fan-g002-d12-1', name: 'Fan Victor', district: 12, age: null, placement: null }],
  sections: [],
  summary: null,
};
const fanIndex: FanChronicle = {
  id: 'fan-game-003',
  year: 3,
  title: '3rd Hunger Games (fan index)',
  source: { title: 'List of Victors', url: 'https://the-hunger-games-archives.fandom.com/wiki/List_of_Victors?oldid=123', revisionId: 123, timestamp: '2026-01-01T00:00:00Z' },
  coverage: 'victor-index',
  arena: null,
  victors: ['Index Victor'],
  roster: [{ id: 'fan-g003-d12-1', name: 'Index Victor', district: 12, age: null, placement: 1 }],
  sections: [],
  summary: null,
};
const theory: Theory = {
  id: 'example-theory',
  title: 'Example theory',
  question: 'Is this claim evidenced?',
  verdict: 'unresolved',
  spoilerScope: 'the-hunger-games',
  related: [{ type: 'game', id: 2, label: '2nd Hunger Games' }],
  summary: 'A test theory.',
  analysis: ['First analysis paragraph.', 'Second analysis paragraph.'],
  evidence: [
    { side: 'for', text: 'A claim needing a citation.', citations: [{ label: 'Unpinned claim', basis: 'book' }] },
    { side: 'context', text: 'A pinned claim.', citations: [{ label: 'Pinned claim', basis: 'book', source: { title: 'Book', url: 'https://example.com/book', revisionId: 1 } }] },
  ],
  sources: [{ title: 'Book', url: 'https://example.com/book', revisionId: 1 }],
  reviewedOn: '2026-01-01',
};

const input: CoverageInput = {
  districts: [{ file: 'src/data/districts/12.json', data: district }],
  games: [{ file: 'src/data/games/002.json', data: sparseGame }],
  people: [
    { file: 'src/data/people/uncertain-victor.json', data: uncertainVictor },
    { file: 'src/data/people/appearanceless-person.json', data: appearancelessPerson },
  ],
  fanChronicle: [
    { file: 'src/data/fan-chronicle/002.json', data: fanEdition },
    { file: 'src/data/fan-chronicle/003.json', data: fanIndex },
  ],
  theories: [{ file: 'src/data/theories/example-theory.json', data: theory }],
};

test('coverage report separates continuities and counts uncertainty, evidence and fan states', () => {
  const report = buildCoverageReport(input);
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.counts.primary.games.coverage.detailedFile, 1);
  assert.equal(report.counts.primary.games.coverage.victorReference, 1);
  assert.equal(report.counts.primary.games.coverage.noPrimaryAccount, 73);
  assert.equal(report.counts.primary.games.uncertainFields, 1);
  assert.equal(report.counts.primary.tributes.uncertainFields, 1);
  assert.equal(report.counts.primary.people.fields.gamesWon, 1);
  assert.deepEqual(report.counts.fanWritten.byCoverageState, { edition: 1, 'victor-index': 1 });
  assert.equal(report.counts.fanWritten.coverage.noFanAccount, 73);
  assert.equal(report.counts.theories.citations, 2);
  assert.deepEqual(report.counts.theories.citationsByBasis, { book: 2 });
  assert.equal(report.counts.theories.unsourcedCitations, 1);
});

test('coverage gaps identify sparse, uncertain, fan and relationship work by file and record id', () => {
  const report = buildCoverageReport(input);
  const kinds = new Set(report.gaps.map((item) => item.kind));
  for (const kind of [
    'missing-game-file',
    'sparse-game-record',
    'uncertain-game-fields',
    'missing-tribute-biography',
    'tribute-without-placement',
    'placement-without-position',
    'uncertain-tribute-fields',
    'uncertain-games-won',
    'victory-year-missing-game-file',
    'person-without-appearances',
    'uncertain-geography-notes',
    'fan-victor-index-only',
    'missing-fan-summary',
    'missing-fan-arena',
    'fan-roster-placement-missing',
    'unsourced-theory-citation',
    'missing-fan-account',
  ]) {
    assert.ok(kinds.has(kind), `${kind} missing from ${[...kinds].join(', ')}`);
  }
  assert.ok(report.gaps.every((item) => item.file.startsWith('src/data/') && item.recordId.length > 0 && item.message.length > 0));
  assert.deepEqual(
    report.gaps.find((item) => item.kind === 'missing-game-file' && item.recordId === 'game-001'),
    {
      continuity: 'primary',
      namespace: 'games',
      kind: 'missing-game-file',
      recordId: 'game-001',
      file: 'src/data/games/001.json',
      message: 'Games 1 has no primary account; create a detailed file only when evidence exists.',
    },
  );
});
