import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FanChronicleSchema, type FanChronicle } from '../src/data/fan-chronicle/schema';
import { TheorySchema, type Theory } from '../src/data/theories/schema';
import {
  DistrictSchema,
  GameFileSchema,
  PersonSchema,
  type District,
  type GameFile,
  type Person,
} from '../src/types/schema';

export interface ArchiveRecords<T> {
  file: string;
  data: T;
}

export interface CoverageInput {
  districts: ArchiveRecords<District>[];
  games: ArchiveRecords<GameFile>[];
  people: ArchiveRecords<Person>[];
  fanChronicle: ArchiveRecords<FanChronicle>[];
  theories: ArchiveRecords<Theory>[];
}

export interface CoverageGap {
  continuity: 'primary' | 'fan-written' | 'theory';
  namespace: 'districts' | 'games' | 'people' | 'tributes' | 'fan-chronicle' | 'theories';
  kind: string;
  recordId: string;
  file: string;
  message: string;
}

const countBy = <T>(items: T[], key: (item: T) => string) => {
  const counts: Record<string, number> = {};
  for (const item of items) {
    const name = key(item);
    counts[name] = (counts[name] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
};

const increment = (counts: Record<string, number>, key: string, amount = 1) => {
  counts[key] = (counts[key] ?? 0) + amount;
};

function uncertainty<T extends { uncertain?: string[] }>(records: T[]) {
  const fields: Record<string, number> = {};
  let uncertainRecords = 0;
  let uncertainFields = 0;
  for (const record of records) {
    const names = record.uncertain ?? [];
    if (names.length) uncertainRecords += 1;
    uncertainFields += names.length;
    for (const name of names) increment(fields, name);
  }
  return { uncertainRecords, uncertainFields, fields: Object.fromEntries(Object.entries(fields).sort()) };
}

function evidenceCounts(records: Array<{ basis?: string; fieldBasis?: Record<string, string> }>) {
  const fieldBasis: Record<string, number> = {};
  for (const record of records) {
    for (const basis of Object.values(record.fieldBasis ?? {})) increment(fieldBasis, basis);
  }
  return {
    byEvidenceBasis: countBy(records, (record) => record.basis ?? 'unlabeled'),
    fieldBasisOverrides: Object.fromEntries(Object.entries(fieldBasis).sort()),
  };
}

function gap(continuity: CoverageGap['continuity'], namespace: CoverageGap['namespace'], kind: string, recordId: string, file: string, message: string): CoverageGap {
  return { continuity, namespace, kind, recordId, file, message };
}

export function buildCoverageReport(input: CoverageInput) {
  const gaps: CoverageGap[] = [];
  const gameByYear = new Map(input.games.map(({ data }) => [data.id, data]));
  const gameFileByYear = new Map(input.games.map(({ file, data }) => [data.id, file]));
  const fanByYear = new Map(input.fanChronicle.map(({ data }) => [data.year, data]));
  const fanFileByYear = new Map(input.fanChronicle.map(({ file, data }) => [data.year, file]));
  const yearsWithVictorReference = new Set(input.people.flatMap(({ data }) => data.gamesWon));
  const primaryCoverage = { detailedFile: 0, victorReference: 0, noPrimaryAccount: 0 };
  const fanCoverage = { edition: 0, victorIndex: 0, noFanAccount: 0 };

  for (let year = 1; year <= 75; year += 1) {
    const padded = String(year).padStart(3, '0');
    const game = gameByYear.get(year);
    if (game) primaryCoverage.detailedFile += 1;
    else {
      if (yearsWithVictorReference.has(year)) primaryCoverage.victorReference += 1;
      else primaryCoverage.noPrimaryAccount += 1;
      gaps.push(gap(
        'primary',
        'games',
        'missing-game-file',
        `game-${padded}`,
        `src/data/games/${padded}.json`,
        yearsWithVictorReference.has(year)
          ? `Games ${year} has only a victor reference; create a detailed file or verify that none survives.`
          : `Games ${year} has no primary account; create a detailed file only when evidence exists.`,
      ));
    }

    const fan = fanByYear.get(year);
    if (!fan) {
      fanCoverage.noFanAccount += 1;
      gaps.push(gap(
        'fan-written',
        'fan-chronicle',
        'missing-fan-account',
        `fan-game-${padded}`,
        `src/data/fan-chronicle/${padded}.json`,
        `Games ${year} has no fan-written continuity record.`,
      ));
    } else if (fan.coverage === 'edition') fanCoverage.edition += 1;
    else fanCoverage.victorIndex += 1;
  }

  for (const { file, data: game } of input.games) {
    const missing = ['arena', 'reaping', 'arenaAccount', 'outcome'].filter((field) => !game[field as keyof GameFile]);
    if (missing.length) {
      gaps.push(gap('primary', 'games', 'sparse-game-record', String(game.id), file, `Games ${game.id} is missing ${missing.join(', ')}.`));
    }
    if (game.uncertain?.length) {
      gaps.push(gap('primary', 'games', 'uncertain-game-fields', String(game.id), file, `Games ${game.id} has uncertain fields: ${game.uncertain.join(', ')}.`));
    }
    const placements = new Map(game.placements.map((placement) => [placement.tributeId, placement]));
    for (const tribute of game.tributes) {
      if (!tribute.bio) {
        gaps.push(gap('primary', 'tributes', 'missing-tribute-biography', tribute.id, file, `${tribute.name} has no biography in Games ${game.id}.`));
      }
      if (!placements.has(tribute.id)) {
        gaps.push(gap('primary', 'tributes', 'tribute-without-placement', tribute.id, file, `${tribute.name} has no placement row in Games ${game.id}.`));
      }
      if (tribute.uncertain?.length) {
        gaps.push(gap('primary', 'tributes', 'uncertain-tribute-fields', tribute.id, file, `${tribute.name} has uncertain fields: ${tribute.uncertain.join(', ')}.`));
      }
    }
    for (const placement of game.placements) {
      if (placement.place === undefined && placement.placeMin === undefined && placement.placeMax === undefined) {
        gaps.push(gap('primary', 'tributes', 'placement-without-position', placement.tributeId, file, `${placement.tributeId} has a placement row with no exact or grouped position.`));
      }
    }
  }

  const appearingPeople = new Set(input.games.flatMap(({ data }) => data.tributes.map((tribute) => tribute.personId).filter(Boolean)));
  for (const { file, data: person } of input.people) {
    if (!person.bio) {
      gaps.push(gap('primary', 'people', 'missing-person-biography', person.id, file, `${person.name} has no biography.`));
    }
    if (!person.gamesWon.length && !appearingPeople.has(person.id)) {
      gaps.push(gap('primary', 'people', 'person-without-appearances', person.id, file, `${person.name} has no linked appearance or victory.`));
    }
    for (const year of person.gamesWon) {
      if (!gameByYear.has(year)) {
        gaps.push(gap('primary', 'people', 'victory-year-missing-game-file', person.id, file, `${person.name} is linked to Games ${year}, but no detailed game file exists.`));
      }
    }
    if (person.uncertain?.length) {
      const kind = person.uncertain.includes('gamesWon') ? 'uncertain-games-won' : 'uncertain-person-fields';
      gaps.push(gap('primary', 'people', kind, person.id, file, `${person.name} has uncertain fields: ${person.uncertain.join(', ')}.`));
    }
  }

  for (const { file, data: district } of input.districts) {
    if (!district.placementNote) {
      gaps.push(gap('primary', 'districts', 'incomplete-geography-notes', district.id, file, `${district.name} has no placement note.`));
    }
    if (district.uncertain?.some((field) => field === 'placementNote' || field === 'region')) {
      gaps.push(gap('primary', 'districts', 'uncertain-geography-notes', district.id, file, `${district.name} geography is uncertain: ${district.uncertain?.join(', ')}.`));
    } else if (district.uncertain?.length) {
      gaps.push(gap('primary', 'districts', 'uncertain-district-fields', district.id, file, `${district.name} has uncertain fields: ${district.uncertain.join(', ')}.`));
    }
  }

  for (const { file, data: fan } of input.fanChronicle) {
    if (fan.coverage === 'victor-index') {
      gaps.push(gap('fan-written', 'fan-chronicle', 'fan-victor-index-only', `fan-game-${String(fan.year).padStart(3, '0')}`, file, `Games ${fan.year} has only the fan victor index, not a full fan edition.`));
      continue;
    }
    if (!fan.summary) {
      gaps.push(gap('fan-written', 'fan-chronicle', 'missing-fan-summary', `fan-game-${String(fan.year).padStart(3, '0')}`, file, `Games ${fan.year} has no fan edition summary.`));
    }
    if (!fan.arena) {
      gaps.push(gap('fan-written', 'fan-chronicle', 'missing-fan-arena', `fan-game-${String(fan.year).padStart(3, '0')}`, file, `Games ${fan.year} has no fan arena description.`));
    }
    for (const entry of fan.roster) {
      if (entry.placement === null && !entry.placementRange) {
        gaps.push(gap('fan-written', 'fan-chronicle', 'fan-roster-placement-missing', entry.id, file, `${entry.name} has no fan placement or grouped placement.`));
      }
    }
  }

  let unsourcedTheoryCitations = 0;
  let theoryCitations = 0;
  for (const { file, data: theory } of input.theories) {
    theory.evidence.forEach((item, evidenceIndex) => {
      item.citations.forEach((citation, citationIndex) => {
        theoryCitations += 1;
        if (!citation.source) {
          unsourcedTheoryCitations += 1;
          gaps.push(gap('theory', 'theories', 'unsourced-theory-citation', theory.id, file, `${theory.title} evidence ${evidenceIndex + 1}.${citationIndex + 1} cites “${citation.label}” without a pinned source.`));
        }
      });
    });
  }

  const districts = input.districts.map(({ data }) => data);
  const games = input.games.map(({ data }) => data);
  const people = input.people.map(({ data }) => data);
  const tributes = games.flatMap((game) => game.tributes);
  const fanRoster = input.fanChronicle.flatMap(({ data }) => data.roster);

  return {
    schemaVersion: 1,
    counts: {
      primary: {
        districts: {
          total: districts.length,
          bySource: countBy(districts, (district) => district.source),
          ...evidenceCounts(districts),
          ...uncertainty(districts),
        },
        games: {
          total: games.length,
          coverage: primaryCoverage,
          bySource: countBy(games, (game) => game.source),
          ...evidenceCounts(games),
          ...uncertainty(games),
        },
        people: {
          total: people.length,
          bySource: countBy(people, (person) => person.source),
          ...evidenceCounts(people),
          ...uncertainty(people),
        },
        tributes: {
          total: tributes.length,
          bySource: countBy(tributes, (tribute) => tribute.source),
          ...evidenceCounts(tributes),
          ...uncertainty(tributes),
        },
      },
      fanWritten: {
        total: input.fanChronicle.length,
        coverage: fanCoverage,
        byCoverageState: countBy(input.fanChronicle, ({ data }) => data.coverage),
        rosterEntries: fanRoster.length,
        rosterPlacements: fanRoster.filter((entry) => entry.placement !== null || entry.placementRange).length,
      },
      theories: {
        total: input.theories.length,
        byVerdict: countBy(input.theories, ({ data }) => data.verdict),
        bySpoilerScope: countBy(input.theories, ({ data }) => data.spoilerScope),
        evidenceItems: input.theories.reduce((sum, { data }) => sum + data.evidence.length, 0),
        citations: theoryCitations,
        citationsByBasis: countBy(input.theories.flatMap(({ data }) => data.evidence.flatMap((item) => item.citations)), (citation) => citation.basis),
        unsourcedCitations: unsourcedTheoryCitations,
      },
    },
    gaps: gaps.sort((a, b) => a.continuity.localeCompare(b.continuity) || a.namespace.localeCompare(b.namespace) || a.kind.localeCompare(b.kind) || a.recordId.localeCompare(b.recordId)),
  };
}

function readJsonDir<T>(dataDir: string, dir: string, schema: { parse: (value: unknown) => T }): ArchiveRecords<T>[] {
  return readdirSync(join(dataDir, dir))
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => ({
      file: `src/data/${dir}/${file}`,
      data: schema.parse(JSON.parse(readFileSync(join(dataDir, dir, file), 'utf8'))),
    }));
}

export function loadCoverageInput(root = resolve(import.meta.dirname, '..')): CoverageInput {
  const dataDir = join(root, 'src', 'data');
  return {
    districts: readJsonDir(dataDir, 'districts', DistrictSchema),
    games: readJsonDir(dataDir, 'games', GameFileSchema),
    people: readJsonDir(dataDir, 'people', PersonSchema),
    fanChronicle: readJsonDir(dataDir, 'fan-chronicle', FanChronicleSchema),
    theories: readJsonDir(dataDir, 'theories', TheorySchema),
  };
}

export function summarizeCoverage(report: ReturnType<typeof buildCoverageReport>, outputFile: string) {
  const byKind = countBy(report.gaps, (item) => `${item.continuity}/${item.kind}`);
  const top = Object.entries(byKind).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12)
    .map(([kind, count]) => `  ${kind}: ${count}`);
  return [
    `Archive coverage report (schema ${report.schemaVersion})`,
    `Primary: ${report.counts.primary.districts.total} districts, ${report.counts.primary.games.total} detailed Games files, ${report.counts.primary.people.total} people, ${report.counts.primary.tributes.total} tribute appearances.`,
    `Primary Games coverage: ${report.counts.primary.games.coverage.detailedFile} detailed, ${report.counts.primary.games.coverage.victorReference} victor references, ${report.counts.primary.games.coverage.noPrimaryAccount} without a primary account.`,
    `Fan-written: ${report.counts.fanWritten.coverage.edition} editions, ${report.counts.fanWritten.coverage.victorIndex} victor-index records, ${report.counts.fanWritten.coverage.noFanAccount} missing; ${report.counts.fanWritten.rosterEntries} roster entries.`,
    `Theories: ${report.counts.theories.total}; ${report.counts.theories.unsourcedCitations}/${report.counts.theories.citations} citations need pinned sources.`,
    `Gaps: ${report.gaps.length} total.`,
    ...top,
    `Machine-readable report: ${outputFile}`,
  ].join('\n');
}

export function writeCoverageReport(root = resolve(import.meta.dirname, '..')) {
  const report = buildCoverageReport(loadCoverageInput(root));
  const outputFile = join(root, 'reports', 'archive-coverage.json');
  mkdirSync(dirname(outputFile), { recursive: true });
  writeFileSync(outputFile, `${JSON.stringify(report, null, 2)}\n`);
  console.log(summarizeCoverage(report, 'reports/archive-coverage.json'));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeCoverageReport();
}
