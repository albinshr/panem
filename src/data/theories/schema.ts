import { z } from 'zod';
import { EvidenceBasisSchema, RecordSourceSchema } from '../../types/schema';

const idString = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id must be kebab-case lowercase');
const text = (max: number) => z.string().trim().min(1).max(max);

export const TheoryVerdictSchema = z.enum(['unresolved', 'supported', 'unsupported', 'contradicted', 'adaptation-dependent']);
export type TheoryVerdict = z.infer<typeof TheoryVerdictSchema>;

export const SpoilerScopeSchema = z.enum(['the-hunger-games', 'catching-fire', 'mockingjay', 'ballad', 'sunrise']);
export type SpoilerScope = z.infer<typeof SpoilerScopeSchema>;

export const TheoryReferenceSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('district'), id: idString, label: text(120) }),
  z.strictObject({ type: z.literal('game'), id: z.number().int().positive(), label: text(120) }),
  z.strictObject({ type: z.literal('person'), id: idString, label: text(120) }),
  z.strictObject({ type: z.literal('tribute'), id: idString, label: text(120) }),
]);
export type TheoryReference = z.infer<typeof TheoryReferenceSchema>;

export const TheoryCitationSchema = z.strictObject({
  label: text(160),
  basis: EvidenceBasisSchema,
  source: RecordSourceSchema.optional(),
});
export type TheoryCitation = z.infer<typeof TheoryCitationSchema>;

export const TheoryEvidenceSchema = z.strictObject({
  side: z.enum(['for', 'against', 'context']),
  text: text(650),
  citations: z.array(TheoryCitationSchema).min(1).max(4),
});
export type TheoryEvidence = z.infer<typeof TheoryEvidenceSchema>;

export const TheorySchema = z.strictObject({
  id: idString,
  title: text(140),
  question: text(180),
  verdict: TheoryVerdictSchema,
  spoilerScope: SpoilerScopeSchema,
  related: z.array(TheoryReferenceSchema).min(1).max(8),
  summary: text(260),
  analysis: z.array(text(700)).min(2).max(5),
  evidence: z.array(TheoryEvidenceSchema).min(2).max(8),
  sources: z.array(RecordSourceSchema).min(1).max(8),
  reviewedOn: z.iso.date(),
}).superRefine((theory, ctx) => {
  if (new Set(theory.related.map((ref) => `${ref.type}:${ref.id}`)).size !== theory.related.length) {
    ctx.addIssue({ code: 'custom', message: 'duplicate related record' });
  }
  const sourceKeys = new Set(theory.sources.map((source) => `${source.url}#${source.revisionId}`));
  for (const source of theory.sources) {
    if (!source.url.startsWith('https://')) ctx.addIssue({ code: 'custom', message: `source ${source.title} must use HTTPS` });
  }
  for (const item of theory.evidence) {
    for (const citation of item.citations) {
      if (citation.source && !sourceKeys.has(`${citation.source.url}#${citation.source.revisionId}`)) {
        ctx.addIssue({ code: 'custom', message: `citation source ${citation.source.title} is missing from sources` });
      }
    }
  }
});
export type Theory = z.infer<typeof TheorySchema>;
