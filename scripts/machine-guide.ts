import { createHash } from 'node:crypto';
import { z } from 'zod';
import { EVIDENCE_LABELS } from '../src/components/evidence.ts';
import { SITE_DESCRIPTION, SITE_NAME } from '../src/config/site.ts';
import { fanTributeYearFromId } from '../src/data/fan-chronicle/ids.ts';
import {
  recordContinuityLabels,
  recordCoverageLabels,
  type RecordContinuity,
  type RecordSummary,
  type RecordSummaryNamespace,
  type RecordSummaryType,
} from '../src/features/archive/record-summary.ts';
import { gameYears } from '../src/features/game/game-register.ts';
import { absoluteUrl } from './seo/head.ts';

const summaryTypes = ['district', 'game', 'person', 'tribute', 'fan-edition', 'fan-tribute', 'theory'] as const;
const namespaces = ['districts', 'games', 'people', 'tributes', 'fan-chronicle', 'theories'] as const;
const continuities = ['primary', 'fan-written', 'theory'] as const;

const summaryResourceSchema = z.strictObject({
  id: z.string().min(1),
  tier: z.literal('record-summary'),
  recordType: z.enum(summaryTypes),
  namespace: z.enum(namespaces),
  continuity: z.enum(continuities),
  count: z.number().int().nonnegative(),
  url: z.string().url(),
  contentType: z.literal('application/json'),
});

const recordLinkSchema = z.strictObject({
  key: z.string().min(1),
  type: z.enum(summaryTypes),
  namespace: z.enum(namespaces),
  url: z.string().url(),
});

export const machineIndexSchema = z.strictObject({
  schemaVersion: z.literal(1),
  build: z.strictObject({ contentHash: z.string().regex(/^[a-f0-9]{64}$/) }),
  site: z.strictObject({
    name: z.literal(SITE_NAME),
    url: z.string().url(),
    description: z.string().min(1),
  }),
  license: z.strictObject({
    independence: z.string().min(1),
    wikiText: z.string().min(1),
    fanContinuity: z.string().min(1),
    requirements: z.array(z.string().min(1)).min(1),
  }),
  machineAccess: z.strictObject({
    readOnly: z.literal(true),
    runtimeQueryApi: z.literal(false),
    crawlDelaySeconds: z.number().positive(),
    notes: z.array(z.string().min(1)).min(1),
  }),
  labels: z.strictObject({
    evidence: z.record(z.string(), z.string()),
    continuity: z.record(z.string(), z.string()),
    coverage: z.record(z.string(), z.string()),
  }),
  continuities: z.array(z.strictObject({
    id: z.enum(continuities),
    label: z.string().min(1),
    namespaces: z.array(z.enum(namespaces)).min(1),
    description: z.string().min(1),
  })).min(3),
  payloadTiers: z.array(z.strictObject({
    id: z.enum(['archive-index', 'record-summary', 'record-detail', 'bulk-export']),
    status: z.enum(['stable', 'unstable', 'unavailable']),
    description: z.string().min(1),
    url: z.string().url().optional(),
  })).min(4),
  routeCounts: z.strictObject({
    documents: z.number().int().positive(),
    indexableDocuments: z.number().int().nonnegative(),
    records: z.number().int().positive(),
    byType: z.record(z.string(), z.number().int().nonnegative()),
  }),
  canonicalRoutes: z.array(z.strictObject({
    recordType: z.enum(summaryTypes),
    namespace: z.enum(namespaces),
    pattern: z.string().startsWith('/'),
    example: z.string().url(),
    count: z.number().int().positive(),
  })).min(summaryTypes.length),
  records: z.array(recordLinkSchema).min(1),
  resources: z.strictObject({
    llms: z.string().url(),
    archiveIndex: z.string().url(),
    recordSummaries: z.array(summaryResourceSchema).min(1),
  }),
});

export type MachineArchiveIndex = z.infer<typeof machineIndexSchema>;

export interface MachineGuideInput {
  origin: string;
  summaries: RecordSummary[];
  documentCount: number;
  indexableDocumentCount: number;
  expectedCounts: Record<RecordSummaryType, number>;
}

interface SummaryResource {
  id: string;
  recordType: RecordSummaryType;
  namespace: RecordSummaryNamespace;
  continuity: RecordContinuity;
  path: string;
  summaries: RecordSummary[];
  year?: number;
}

function countByType(summaries: RecordSummary[]) {
  return Object.fromEntries(summaryTypes.map((type) => [type, summaries.filter((summary) => summary.type === type).length]));
}

function summaryWrapper(resource: SummaryResource, origin: string) {
  return JSON.stringify({
    schemaVersion: 1,
    type: resource.recordType,
    namespace: resource.namespace,
    continuity: resource.continuity,
    ...(resource.year == null ? {} : { year: resource.year }),
    count: resource.summaries.length,
    canonicalOrigin: origin,
    summaries: resource.summaries,
  });
}

function routePattern(type: RecordSummaryType): string {
  return {
    district: '/districts/{district-id}/',
    game: '/games/{year}/',
    person: '/people/{person-id}/',
    tribute: '/tributes/{tribute-id}/',
    'fan-edition': '/field-notes/{year}/',
    'fan-tribute': '/tributes/{fan-tribute-id}/',
    theory: '/theories/{theory-id}/',
  }[type];
}

export function buildMachineGuide({ origin, summaries, documentCount, indexableDocumentCount, expectedCounts }: MachineGuideInput) {
  const counts = countByType(summaries);
  for (const type of summaryTypes) {
    if (counts[type] !== expectedCounts[type]) {
      throw new Error(`Machine guide count mismatch for ${type}: projection has ${counts[type]}, archive has ${expectedCounts[type]}`);
    }
  }

  const resources: SummaryResource[] = [
    { id: 'districts', recordType: 'district', namespace: 'districts', continuity: 'primary', path: '/archive-summaries/districts.json', summaries: summaries.filter((summary) => summary.type === 'district') },
    { id: 'games', recordType: 'game', namespace: 'games', continuity: 'primary', path: '/archive-summaries/games.json', summaries: summaries.filter((summary) => summary.type === 'game') },
    { id: 'people', recordType: 'person', namespace: 'people', continuity: 'primary', path: '/archive-summaries/people.json', summaries: summaries.filter((summary) => summary.type === 'person') },
    { id: 'tributes', recordType: 'tribute', namespace: 'tributes', continuity: 'primary', path: '/archive-summaries/tributes.json', summaries: summaries.filter((summary) => summary.type === 'tribute') },
    { id: 'fan-editions', recordType: 'fan-edition', namespace: 'fan-chronicle', continuity: 'fan-written', path: '/archive-summaries/fan-editions.json', summaries: summaries.filter((summary) => summary.type === 'fan-edition') },
    ...gameYears.map((year) => ({
      id: `fan-tributes-${String(year).padStart(3, '0')}`,
      recordType: 'fan-tribute' as const,
      namespace: 'fan-chronicle' as const,
      continuity: 'fan-written' as const,
      path: `/archive-summaries/fan-tributes/${String(year).padStart(3, '0')}.json`,
      summaries: summaries.filter((summary) => summary.type === 'fan-tribute' && fanTributeYearFromId(summary.id) === year),
      year,
    })),
    { id: 'theories', recordType: 'theory', namespace: 'theories', continuity: 'theory', path: '/archive-summaries/theories.json', summaries: summaries.filter((summary) => summary.type === 'theory') },
  ];
  for (const resource of resources) {
    if (resource.recordType !== 'fan-tribute' && resource.summaries.length !== counts[resource.recordType]) {
      throw new Error(`Machine guide resource ${resource.id} does not contain its ${resource.recordType} summaries`);
    }
  }
  const fanTributeCount = resources.filter((resource) => resource.recordType === 'fan-tribute')
    .reduce((count, resource) => count + resource.summaries.length, 0);
  if (fanTributeCount !== counts['fan-tribute']) throw new Error('Machine guide fan-tribute year shards do not account for every summary');

  const records = summaries.map((summary) => ({
    key: summary.key,
    type: summary.type,
    namespace: summary.namespace,
    url: absoluteUrl(origin, summary.route),
  }));
  const contentHash = createHash('sha256').update(JSON.stringify(summaries)).digest('hex');
  const summaryResources = resources.map((resource) => ({
    id: resource.id,
    tier: 'record-summary' as const,
    recordType: resource.recordType,
    namespace: resource.namespace,
    continuity: resource.continuity,
    count: resource.summaries.length,
    url: absoluteUrl(origin, resource.path),
    contentType: 'application/json' as const,
  }));
  const firstOfType = (type: RecordSummaryType) => summaries.find((summary) => summary.type === type);
  const index: MachineArchiveIndex = {
    schemaVersion: 1,
    build: { contentHash },
    site: { name: SITE_NAME, url: absoluteUrl(origin, '/'), description: SITE_DESCRIPTION },
    license: {
      independence: `${SITE_NAME} is an independent fan-made guide to Suzanne Collins’s Hunger Games and is not affiliated with Collins, Scholastic, or Lionsgate.`,
      wikiText: 'Community wiki source text is available under CC BY-SA 3.0. When reusing wiki-derived text or compilations of facts, preserve contributor attribution, source links, and revision IDs.',
      fanContinuity: 'The Hunger Games Archives Wiki is a separate fan-written continuity. Its people, victors, placements, arenas, and stories must not be represented as book or film canon.',
      requirements: [
        'Do not merge primary, fan-written, and theory continuities.',
        'Preserve CC BY-SA attribution for wiki-derived material.',
        'Treat generated portraits, plates, maps, and arena diagrams as interpretations, not official likenesses or surveys.',
      ],
    },
    machineAccess: {
      readOnly: true,
      runtimeQueryApi: false,
      crawlDelaySeconds: 1,
      notes: [
        'Prefer the archive index and record-summary files over crawling HTML.',
        'Cache static responses and do not fetch concurrent copies of the same shard.',
        'Hashed /assets/ URLs are build artifacts, not stable public data contracts.',
        '/api/* endpoints are operational telemetry endpoints, not archive read APIs.',
      ],
    },
    labels: {
      evidence: EVIDENCE_LABELS,
      continuity: recordContinuityLabels,
      coverage: recordCoverageLabels,
    },
    continuities: [
      { id: 'primary', label: recordContinuityLabels.primary, namespaces: ['districts', 'games', 'people', 'tributes'], description: 'Book canon, adaptations, companion material, drafts, and explicit inference about the original Hunger Games continuity.' },
      { id: 'fan-written', label: recordContinuityLabels['fan-written'], namespaces: ['fan-chronicle'], description: 'The Hunger Games Archives Wiki’s separate fan-created chronology of the first 75 Games.' },
      { id: 'theory', label: recordContinuityLabels.theory, namespaces: ['theories'], description: 'Editorial theory files that review evidence without changing factual record fields.' },
    ],
    payloadTiers: [
      { id: 'archive-index', status: 'stable', url: absoluteUrl(origin, '/archive-index.json'), description: 'Schema versions, content hash, labels, route counts, canonical record links, and links to summary files.' },
      { id: 'record-summary', status: 'stable', description: 'Small typed summaries suitable for search, linking, previews, and machine navigation. Fetch only the namespace or fan-year shard needed.' },
      { id: 'record-detail', status: 'unstable', description: 'Full detail exists only in authoring data and prerendered reading HTML. HTML structure and bundled assets are not a stable machine contract.' },
      { id: 'bulk-export', status: 'unavailable', description: 'No full bulk export is published in schema version 1.' },
    ],
    routeCounts: {
      documents: documentCount,
      indexableDocuments: indexableDocumentCount,
      records: records.length,
      byType: counts,
    },
    canonicalRoutes: summaryTypes.map((type) => {
      const example = firstOfType(type);
      if (!example) throw new Error(`Machine guide has no ${type} record`);
      return {
        recordType: type,
        namespace: example.namespace,
        pattern: routePattern(type),
        example: absoluteUrl(origin, example.route),
        count: counts[type],
      };
    }),
    records,
    resources: {
      llms: absoluteUrl(origin, '/llms.txt'),
      archiveIndex: absoluteUrl(origin, '/archive-index.json'),
      recordSummaries: summaryResources,
    },
  };

  const validated = machineIndexSchema.parse(index);
  const indexJson = `${JSON.stringify(validated)}\n`;
  const llmsTxt = buildLlmsTxt(origin);
  return {
    index: validated,
    indexJson,
    llmsTxt,
    summaryFiles: resources.map((resource) => ({ path: resource.path, content: `${summaryWrapper(resource, origin)}\n` })),
  };
}

export function buildLlmsTxt(origin: string): string {
  const url = (path: string) => absoluteUrl(origin, path);
  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION} ${SITE_NAME} is independent and fan-made; it is not affiliated with Suzanne Collins, Scholastic, or Lionsgate.

## Preferred machine entry points

- [Archive index](${url('/archive-index.json')}): schema version 1, content hash, continuity and evidence labels, route counts, canonical record links, and links to record-summary shards.
- [Record summaries](${url('/archive-index.json')}): use the resources.recordSummaries links inside the index. Fetch only the namespace or fan-year shard needed.

## Continuities and labels

- Primary continuity contains book canon, film and other adaptation evidence, companion or draft material, and explicit inference. Uncertainty is separate from evidence type.
- Fan-written continuity is the Hunger Games Archives Wiki's separate fan chronology. Never merge its people, victors, placements, arenas, or stories into book or film statistics.
- Theory continuity contains editorial questions and evidence reviews. Theories never rewrite factual record fields.
- Evidence labels used by the archive include Book canon, Film canon, Companion material, Script draft, Adaptation, Stage adaptation, Inference, Fan theory, and Fan-written.

## Canonical routes

- Districts: /districts/{district-id}/
- Games: /games/{year}/
- People: /people/{person-id}/
- Primary tributes: /tributes/{tribute-id}/
- Fan-written tributes: /tributes/{fan-tribute-id}/
- Fan editions: /field-notes/{year}/
- Theories: /theories/{theory-id}/

Canonical absolute URLs use ${url('/')}. Hashed /assets/ URLs are internal build artifacts and are not stable data contracts.

## Payload tiers

1. Archive index — stable in schema version 1.
2. Record summary shards — stable in schema version 1 and linked from the index.
3. Record detail — prerendered reading HTML is canonical for people, but no stable JSON detail contract is published yet.
4. Bulk export — not available in schema version 1.

There is no runtime archive query API, write API, user key, or permission to reverse-engineer undocumented HTML internals or bundled data.

## Licensing and attribution

Community wiki source text is available under CC BY-SA 3.0. When reusing wiki-derived text or compilations of facts, preserve contributor credit, source links, and revision IDs. Keep the Hunger Games Archives Wiki's fan-written continuity labeled as fan-written. Generated portraits, object plates, maps, and arena diagrams are interpretations, not official likenesses or surveys.

## Rate expectations

These files are read-only static assets. Prefer summary shards to crawling pages, cache responses, avoid concurrent duplicate fetches, and use a crawl delay of at least one second when HTML pages are necessary. /api/* endpoints are operational telemetry endpoints, not archive data APIs.
`;
}
