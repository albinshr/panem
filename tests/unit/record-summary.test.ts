import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  buildFanRecordSummaries,
  buildPrimaryRecordSummaries,
  buildTheoryRecordSummaries,
} from '../../src/features/archive/record-summary';
import { FanChronicleSchema, type FanChronicle } from '../../src/data/fan-chronicle/schema';
import { fanTributeRecords } from '../../src/data/fan-chronicle/records';
import { TheorySchema, type Theory } from '../../src/data/theories/schema';
import { DistrictSchema, GameFileSchema, PersonSchema, type District, type GameFile, type Person } from '../../src/types/schema';

const dataDir = join(import.meta.dirname, '../../src/data');
function readRecords<T>(dir: string, schema: { parse: (value: unknown) => T }): T[] {
  return readdirSync(join(dataDir, dir)).filter((file) => file.endsWith('.json')).sort()
    .map((file) => schema.parse(JSON.parse(readFileSync(join(dataDir, dir, file), 'utf8'))));
}

const districts = readRecords<District>('districts', DistrictSchema);
const games = readRecords<GameFile>('games', GameFileSchema);
const people = readRecords<Person>('people', PersonSchema);
const fanEditions = readRecords<FanChronicle>('fan-chronicle', FanChronicleSchema);
const theories = readRecords<Theory>('theories', TheorySchema);
const primary = buildPrimaryRecordSummaries(districts, games, people);
const fan = buildFanRecordSummaries(fanEditions);
const theorySummaries = buildTheoryRecordSummaries(theories);
const primaryByKey = new Map(primary.map((summary) => [summary.key, summary]));

test('primary summaries cover every routable Game year and representative district facts', () => {
  const gameSummaries = primary.filter((summary) => summary.type === 'game');
  assert.equal(gameSummaries.length, 75);
  assert.equal(new Set(gameSummaries.map((summary) => summary.id)).size, 75);

  const source = districts.find((district) => district.id === '12')!;
  const summary = primaryByKey.get('district:12')!;
  assert.equal(summary.title, source.name);
  assert.equal(summary.route, '/districts/12/');
  assert.equal(summary.continuity, 'primary');
  assert.equal(summary.namespace, 'districts');
  assert.equal(summary.evidence.recordLabel, 'Book canon');
  assert.deepEqual(summary.uncertainFields, source.uncertain);
  assert.equal(summary.description.includes(source.industry), true);
  assert.equal(summary.coverage.state, 'not-applicable');
  assert.equal(summary.portraitKey, null);
  assert.equal(summary.fallbacks.includes('no-portrait-for-record-type'), true);
  assert.equal(summary.relationshipCounts.tributes, games.reduce((count, game) => count + game.tributes.filter((tribute) => tribute.districtId === '12').length, 0));
});

test('detailed and missing Game summaries keep evidence, coverage, and fallback states separate', () => {
  const game = games.find((entry) => entry.id === 74)!;
  const detailed = primaryByKey.get('game:74')!;
  assert.equal(detailed.title, game.name);
  assert.equal(detailed.route, '/games/74/');
  assert.equal(detailed.coverage.state, 'detailed-file');
  assert.equal(detailed.coverage.label, 'Detailed file');
  assert.equal(detailed.evidence.recordLabel, 'Book canon');
  assert.equal(detailed.relationshipCounts.tributes, game.tributes.length);
  assert.equal(detailed.relationshipCounts.victors, game.victorIds.length);
  assert.equal(detailed.fallbacks.includes('no-detailed-record'), false);

  const missingYear = Array.from({ length: 75 }, (_, index) => index + 1).find((year) => !games.some((entry) => entry.id === year))!;
  const missing = primaryByKey.get(`game:${missingYear}`)!;
  assert.equal(missing.route, `/games/${missingYear}/`);
  assert.equal(['victor-reference', 'no-primary-account'].includes(missing.coverage.state), true);
  assert.equal(missing.sparse, true);
  assert.equal(missing.fallbacks.includes('no-detailed-record'), true);
});

test('person and tribute summaries expose media keys and cheap relationship counts', () => {
  const katniss = people.find((person) => person.id === 'katniss-everdeen')!;
  const person = primaryByKey.get('person:katniss-everdeen')!;
  assert.equal(person.title, katniss.name);
  assert.equal(person.route, '/people/katniss-everdeen/');
  assert.equal(person.portraitKey, 'person:katniss-everdeen');
  assert.equal(person.plateKey, 'person:katniss-everdeen');
  assert.equal(person.relationshipCounts.victors, katniss.gamesWon.length);

  const game74 = games.find((game) => game.id === 74)!;
  const rue = game74.tributes.find((tribute) => tribute.id === '074-rue')!;
  const tribute = primaryByKey.get('tribute:074-rue')!;
  assert.equal(tribute.title, rue.name);
  assert.equal(tribute.route, '/tributes/074-rue/');
  assert.equal(tribute.portraitKey, 'tribute:074-rue');
  assert.equal(tribute.plateKey, 'tribute:074-rue');
  assert.equal(tribute.relationshipCounts.kills, game74.placements.filter((placement) => placement.killedBy === rue.id).length);
});

test('fan summaries use a separate namespace with parent coverage and no roster payload', () => {
  const entry = fanEditions.find((edition) => edition.year === 74)!;
  const edition = fan.find((summary) => summary.key === 'fan-edition:74')!;
  assert.equal(edition.namespace, 'fan-chronicle');
  assert.equal(edition.continuity, 'fan-written');
  assert.equal(edition.continuityLabel, 'Fan-written continuity');
  assert.equal(edition.route, '/field-notes/74/');
  assert.equal(edition.evidence.record, 'fan-story');
  assert.equal(edition.coverage.state, entry.coverage);
  assert.equal(edition.relationshipCounts.rosterEntries, entry.roster.length);
  assert.equal('roster' in edition, false);

  const indexEntry = fanEditions.find((edition) => edition.coverage === 'victor-index')!;
  const indexSummary = fan.find((summary) => summary.key === `fan-edition:${indexEntry.year}`)!;
  assert.equal(indexSummary.coverage.state, 'victor-index');
  assert.equal(indexSummary.fallbacks.includes('fan-index-only'), true);

  const tributeRecord = fanTributeRecords(entry)[0];
  const tribute = fan.find((summary) => summary.key === `fan-tribute:${tributeRecord.id}`)!;
  assert.equal(tribute.portraitKey, `fan:74:${tributeRecord.id}`);
  assert.equal(tribute.coverage.state, entry.coverage);
  assert.equal(tribute.continuity, 'fan-written');
});

test('theory summaries use question text, evidence labels, and relationship counts without article prose', () => {
  const source = theories.find((theory) => theory.id === 'foxface-nightlock')!;
  const summary = theorySummaries.find((entry) => entry.key === 'theory:foxface-nightlock')!;
  assert.equal(summary.title, source.title);
  assert.equal(summary.route, '/theories/foxface-nightlock/');
  assert.equal(summary.description, source.question);
  assert.equal(summary.continuity, 'theory');
  assert.equal(summary.namespace, 'theories');
  assert.equal(summary.evidence.recordLabel, 'Fan theory');
  assert.equal(summary.relationshipCounts.relatedRecords, source.related.length);
  assert.equal(summary.relationshipCounts.evidenceItems, source.evidence.length);
  assert.equal(summary.relationshipCounts.citations, source.evidence.reduce((count, item) => count + item.citations.length, 0));
  assert.equal('analysis' in summary, false);
});

test('summary payloads omit long narrative and full roster fields', () => {
  for (const summary of [...primary, ...fan, ...theorySummaries]) {
    assert.equal(summary.description.length <= 180, true, `${summary.key} description stays small`);
    for (const field of ['bio', 'arenaAccount', 'outcome', 'analysis', 'sections', 'roster', 'tributes', 'placements'] as const) {
      assert.equal(field in summary, false, `${summary.key} must not contain ${field}`);
    }
  }
});
