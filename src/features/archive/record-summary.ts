import { EVIDENCE_LABELS, evidenceFor, type EvidenceKind, type EvidenceRecord } from '../../components/evidence';
import { characterArtFor } from '../../data/character-art';
import { fanTributeRecords } from '../../data/fan-chronicle/records';
import type { FanChronicle } from '../../data/fan-chronicle/schema';
import type { Theory } from '../../data/theories/schema';
import type { District, GameFile, Person, Tribute } from '../../types/schema';
import { fanCoverageLabels, gameYears, primaryCoverageLabels } from '../game/game-register';
import { gameLabel } from './format';
import { victorByUnarchivedGameYear } from './record-utils';
import { selectionToPath } from './selection';

export type RecordSummaryType = 'district' | 'game' | 'person' | 'tribute' | 'fan-edition' | 'fan-tribute' | 'theory';
export type RecordSummaryNamespace = 'districts' | 'games' | 'people' | 'tributes' | 'fan-chronicle' | 'theories';
export type RecordContinuity = 'primary' | 'fan-written' | 'theory';
export type RecordCoverageState = 'detailed-file' | 'victor-reference' | 'no-primary-account' | 'edition' | 'victor-index' | 'no-fan-account' | 'not-applicable';
export type RecordSummaryFallback = 'sparse-record' | 'no-confident-evidence' | 'no-portrait-for-record-type' | 'no-documented-plate' | 'no-detailed-record' | 'fan-index-only' | 'unsourced-theory-citations';

export const recordContinuityLabels: Record<RecordContinuity, string> = {
  primary: 'Primary continuity',
  'fan-written': 'Fan-written continuity',
  theory: 'Theory continuity',
};

export const recordCoverageLabels: Record<RecordCoverageState, string> = {
  ...primaryCoverageLabels,
  ...fanCoverageLabels,
  'not-applicable': 'Coverage not applicable',
};

export interface RecordSummary {
  key: string;
  id: string;
  type: RecordSummaryType;
  namespace: RecordSummaryNamespace;
  title: string;
  route: string;
  description: string;
  continuity: RecordContinuity;
  continuityLabel: string;
  evidence: {
    record: EvidenceKind | null;
    recordLabel: string | null;
    title: EvidenceKind | null;
    titleLabel: string | null;
  };
  uncertainFields: string[];
  coverage: {
    state: RecordCoverageState;
    label: string;
  };
  portraitKey: string | null;
  plateKey: string | null;
  relationshipCounts: Partial<Record<'districts' | 'games' | 'people' | 'tributes' | 'victors' | 'placements' | 'kills' | 'rosterEntries' | 'sections' | 'relatedRecords' | 'evidenceItems' | 'citations', number>>;
  sparse: boolean;
  fallbacks: RecordSummaryFallback[];
}

function evidenceSummary(record: EvidenceRecord, titleField = 'name') {
  const recordEvidence = evidenceFor(record) ?? null;
  const titleEvidence = evidenceFor(record, titleField) ?? null;
  return {
    record: recordEvidence,
    recordLabel: recordEvidence ? EVIDENCE_LABELS[recordEvidence] : null,
    title: titleEvidence,
    titleLabel: titleEvidence ? EVIDENCE_LABELS[titleEvidence] : null,
  };
}

function fixedEvidence(kind: EvidenceKind) {
  return { record: kind, recordLabel: EVIDENCE_LABELS[kind], title: kind, titleLabel: EVIDENCE_LABELS[kind] };
}

function finish(summary: Omit<RecordSummary, 'continuityLabel' | 'coverage' | 'fallbacks'> & {
  continuity: RecordContinuity;
  coverageState?: RecordCoverageState;
  detailedRecordMissing?: boolean;
  indexOnly?: boolean;
  unsourcedTheoryCitations?: boolean;
}): RecordSummary {
  const fallbacks = new Set<RecordSummaryFallback>();
  if (summary.sparse) fallbacks.add('sparse-record');
  if (!summary.evidence.record && !summary.evidence.title) fallbacks.add('no-confident-evidence');
  if (!summary.portraitKey) fallbacks.add('no-portrait-for-record-type');
  if (summary.portraitKey && !summary.plateKey && summary.namespace !== 'fan-chronicle') fallbacks.add('no-documented-plate');
  if (summary.detailedRecordMissing) fallbacks.add('no-detailed-record');
  if (summary.indexOnly) fallbacks.add('fan-index-only');
  if (summary.unsourcedTheoryCitations) fallbacks.add('unsourced-theory-citations');
  const state = summary.coverageState ?? 'not-applicable';
  const { detailedRecordMissing: _detailedRecordMissing, indexOnly: _indexOnly, unsourcedTheoryCitations: _unsourcedTheoryCitations, coverageState: _coverageState, ...rest } = summary;
  return {
    ...rest,
    continuityLabel: recordContinuityLabels[summary.continuity],
    coverage: { state, label: recordCoverageLabels[state] },
    fallbacks: [...fallbacks],
  };
}

function previewField<T extends District | GameFile>(record: T, field: keyof T & string, headline?: EvidenceKind): string {
  const value = record[field];
  if (typeof value !== 'string' || value === 'Unknown') return '';
  const basis = evidenceFor(record, field);
  return basis && basis !== headline ? `${value} (${EVIDENCE_LABELS[basis]})` : value;
}

export function buildPrimaryRecordSummaries(districts: District[], games: GameFile[], people: Person[]): RecordSummary[] {
  const districtName = (id: string) => districts.find((district) => district.id === id)?.name ?? `District ${id}`;
  const appearanceGames = new Map<string, Set<number>>();
  for (const game of games) {
    for (const tribute of game.tributes) {
      if (!tribute.personId) continue;
      if (!appearanceGames.has(tribute.personId)) appearanceGames.set(tribute.personId, new Set());
      appearanceGames.get(tribute.personId)!.add(game.id);
    }
  }
  const archivedGameIds = new Set(games.map((game) => game.id));
  const victorByMissingYear = victorByUnarchivedGameYear(people, archivedGameIds);

  return [
    ...districts.map((district) => {
      const titleBasis = evidenceFor(district, 'name');
      return finish({
        key: `district:${district.id}`,
        id: district.id,
        type: 'district',
        namespace: 'districts',
        title: district.name,
        route: selectionToPath({ type: 'district', id: district.id }),
        description: [previewField(district, 'industry', titleBasis), previewField(district, 'region', titleBasis)].filter(Boolean).join(' · '),
        continuity: 'primary',
        evidence: evidenceSummary(district),
        uncertainFields: [...district.uncertain ?? []],
        portraitKey: null,
        plateKey: null,
        relationshipCounts: {
          tributes: games.reduce((count, game) => count + game.tributes.filter((tribute) => tribute.districtId === district.id).length, 0),
          victors: people.filter((person) => person.districtId === district.id && (person.gamesWon.length > 0 || person.uncertain?.includes('gamesWon'))).length,
        },
        sparse: !district.placementNote,
      });
    }),
    ...games.map((game) => {
      const recordBasis = evidenceFor(game);
      return finish({
        key: `game:${game.id}`,
        id: String(game.id),
        type: 'game',
        namespace: 'games',
        title: game.name,
        route: selectionToPath({ type: 'game', id: game.id }),
        description: [previewField(game, 'era', recordBasis), previewField(game, 'arena', recordBasis)].filter(Boolean).join(' · '),
        continuity: 'primary',
        evidence: evidenceSummary(game),
        uncertainFields: [...game.uncertain ?? []],
        coverageState: 'detailed-file',
        portraitKey: null,
        plateKey: null,
        relationshipCounts: {
          tributes: game.tributes.length,
          victors: game.victorIds.length,
          placements: game.placements.length,
        },
        sparse: !game.arena || !game.reaping || !game.arenaAccount || !game.outcome,
      });
    }),
    ...gameYears.filter((year) => !games.some((game) => game.id === year)).map((year) => {
      const victor = victorByMissingYear.get(year);
      const basis = victor ? evidenceFor(victor, 'gamesWon') ?? null : null;
      return finish({
        key: `game:${year}`,
        id: String(year),
        type: 'game',
        namespace: 'games',
        title: gameLabel(year),
        route: selectionToPath({ type: 'game', id: year }),
        description: victor ? `Only a victor reference to ${victor.name} is on file.` : 'No book or film account is on file.',
        continuity: 'primary',
        evidence: {
          record: basis,
          recordLabel: basis ? EVIDENCE_LABELS[basis] : null,
          title: null,
          titleLabel: null,
        },
        uncertainFields: victor?.uncertain?.filter((field) => field === 'gamesWon') ?? [],
        coverageState: victor ? 'victor-reference' : 'no-primary-account',
        portraitKey: null,
        plateKey: null,
        relationshipCounts: { victors: victor ? 1 : 0 },
        sparse: true,
        detailedRecordMissing: true,
      });
    }),
    ...people.map((person) => {
      const gamesAppeared = appearanceGames.get(person.id) ?? new Set<number>();
      const distinctGames = new Set([...gamesAppeared, ...person.gamesWon]);
      return finish({
        key: `person:${person.id}`,
        id: person.id,
        type: 'person',
        namespace: 'people',
        title: person.name,
        route: selectionToPath({ type: 'person', id: person.id }),
        description: `${districtName(person.districtId)} · ${person.gamesWon.length || person.uncertain?.includes('gamesWon') ? 'victor' : 'person'}`,
        continuity: 'primary',
        evidence: evidenceSummary(person),
        uncertainFields: [...person.uncertain ?? []],
        portraitKey: `person:${person.id}`,
        plateKey: characterArtFor(person.id) ? `person:${person.id}` : null,
        relationshipCounts: {
          games: distinctGames.size,
          victors: person.gamesWon.length,
        },
        sparse: !person.bio || distinctGames.size === 0,
      });
    }),
    ...games.flatMap((game) => game.tributes.filter((tribute) => !tribute.personId).map((tribute) => tributeSummary(game, tribute, districtName))),
  ];
}

function tributeSummary(game: GameFile, tribute: Tribute, districtName: (id: string) => string): RecordSummary {
  return finish({
    key: `tribute:${tribute.id}`,
    id: tribute.id,
    type: 'tribute',
    namespace: 'tributes',
    title: tribute.name,
    route: selectionToPath({ type: 'tribute', id: tribute.id }),
    description: `${districtName(tribute.districtId)} · ${gameLabel(game.id)}`,
    continuity: 'primary',
    evidence: evidenceSummary(tribute),
    uncertainFields: [...tribute.uncertain ?? []],
    portraitKey: `tribute:${tribute.id}`,
    plateKey: characterArtFor(tribute.id) ? `tribute:${tribute.id}` : null,
    relationshipCounts: {
      games: 1,
      kills: game.placements.filter((placement) => placement.killedBy === tribute.id).length,
    },
    sparse: !tribute.bio || !game.placements.some((placement) => placement.tributeId === tribute.id),
  });
}

export function buildFanRecordSummaries(entries: FanChronicle[]): RecordSummary[] {
  return entries.flatMap((entry) => [
    finish({
      key: `fan-edition:${entry.year}`,
      id: entry.id,
      type: 'fan-edition',
      namespace: 'fan-chronicle',
      title: entry.title,
      route: `/field-notes/${entry.year}/`,
      description: entry.coverage === 'edition' ? `Fan-written edition of the ${entry.title}.` : `Fan victor-index entry for the ${entry.title}.`,
      continuity: 'fan-written',
      evidence: fixedEvidence('fan-story'),
      uncertainFields: [],
      coverageState: entry.coverage,
      portraitKey: null,
      plateKey: null,
      relationshipCounts: {
        rosterEntries: entry.roster.length,
        victors: entry.victors.length,
        sections: entry.sections.length,
      },
      sparse: entry.coverage === 'victor-index' || !entry.summary || !entry.arena,
      indexOnly: entry.coverage === 'victor-index',
    }),
    ...fanTributeRecords(entry).map((tribute) => finish({
      key: `fan-tribute:${tribute.id}`,
      id: tribute.id,
      type: 'fan-tribute',
      namespace: 'fan-chronicle',
      title: tribute.name,
      route: selectionToPath({ type: 'fan-tribute', id: tribute.id }),
      description: `Fan-written ${tribute.placement === 1 ? 'victor' : 'tribute'}${tribute.district == null ? '' : ` from District ${tribute.district}`} in the ${gameLabel(entry.year)}.`,
      continuity: 'fan-written',
      evidence: fixedEvidence('fan-story'),
      uncertainFields: [],
      coverageState: entry.coverage,
      portraitKey: `fan:${entry.year}:${tribute.id}`,
      plateKey: null,
      relationshipCounts: { games: 1 },
      sparse: tribute.district == null || (tribute.placement == null && !tribute.placementRange),
      indexOnly: entry.coverage === 'victor-index',
    })),
  ]);
}

export function buildTheoryRecordSummaries(theories: Theory[]): RecordSummary[] {
  return theories.map((theory) => {
    const citations = theory.evidence.reduce((count, item) => count + item.citations.length, 0);
    const unsourcedTheoryCitations = theory.evidence.some((item) => item.citations.some((citation) => !citation.source));
    return finish({
      key: `theory:${theory.id}`,
      id: theory.id,
      type: 'theory',
      namespace: 'theories',
      title: theory.title,
      route: `/theories/${theory.id}/`,
      description: theory.question,
      continuity: 'theory',
      evidence: fixedEvidence('theory'),
      uncertainFields: [],
      portraitKey: null,
      plateKey: null,
      relationshipCounts: {
        relatedRecords: theory.related.length,
        evidenceItems: theory.evidence.length,
        citations,
      },
      sparse: unsourcedTheoryCitations,
      unsourcedTheoryCitations,
    });
  });
}
