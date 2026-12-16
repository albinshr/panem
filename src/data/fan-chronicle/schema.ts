import { z } from 'zod';

const text = z.string().trim().min(1).max(180);
const source = z.strictObject({
  title: text, url: z.url(), revisionId: z.number().int().positive(), timestamp: z.iso.datetime(),
});
const entry = z.strictObject({
  id: z.string().regex(/^fan-g\d{3}-d\d{2}-[1-6]$/), name: text,
  district: z.number().int().min(1).max(12), age: z.number().int().positive().max(120).nullable(),
  placementRange: z.tuple([z.number().int().positive().max(50), z.number().int().positive().max(50)]).optional(),
  placement: z.number().int().min(1).max(50).nullable(),
});
export const FanChronicleSchema = z.strictObject({
  id: z.string().regex(/^fan-game-\d{3}$/), year: z.number().int().min(1).max(75), title: text,
  source, coverage: z.enum(['edition', 'victor-index']), arena: text.nullable(), victors: z.array(text).max(2), roster: z.array(entry).max(50),
  sections: z.array(z.strictObject({ title: text, url: z.url(),
    kind: z.enum(['reaping','narrative','placements','roster','arena','victor']), })),
  summary: z.string().trim().min(1).max(600).nullable(),
}).superRefine((v, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
  const code = String(v.year).padStart(3,'0');
  if (v.id !== `fan-game-${code}` || v.roster.some(r => !r.id.startsWith(`fan-g${code}-d${String(r.district).padStart(2,'0')}-`))) fail('year/district identity mismatch');
  if (v.roster.length > (v.year === 50 ? 50 : 24)) fail('roster outside edition bounds');
  if ((v.coverage === 'victor-index') !== (v.source.title === 'List of Victors')) fail('incorrect source type');
  if (v.coverage === 'victor-index' && (v.roster.length !== 1 || v.roster[0]?.name !== v.victors[0] || v.roster[0]?.placement !== 1 || v.sections.length !== 0)) fail('invalid index-only record');
  if (new Set(v.roster.map(r => r.id)).size !== v.roster.length) fail('duplicate roster ID');
  if (v.roster.some(r => (r.placement ?? 0) > (v.year === 50 ? 50 : 24) || (r.placementRange?.[1] ?? 0) > (v.year === 50 ? 50 : 24))) fail('placement outside edition bounds');
  if (v.roster.some(r => r.placementRange && (r.placement !== null || r.placementRange[0] >= r.placementRange[1]))) fail('invalid grouped placement');
  if (new Set(v.victors).size !== v.victors.length) fail('duplicate victor');
  const expectedUrl = `https://the-hunger-games-archives.fandom.com/wiki/${encodeURIComponent(v.source.title.replaceAll(' ', '_'))}?oldid=${v.source.revisionId}`;
  if (v.source.url !== expectedUrl || v.sections.some(s => !s.url.startsWith(expectedUrl+'#'))) fail('source must point to the exact attributed wiki revision');
  if (new Set(v.sections.map(s => s.url)).size !== v.sections.length) fail('duplicate section URL');
  const places = v.roster.map(r => r.placement).filter(p => p !== null && p !== 1);
  if (new Set(places).size !== places.length) fail('duplicate single placement');
});
export type FanChronicle = z.infer<typeof FanChronicleSchema>;
