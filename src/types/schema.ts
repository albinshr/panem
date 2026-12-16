import { z } from 'zod';

// `uncertain` lists fields whose value comes from fandom inference rather than
// the books; `year` is the Games number (the in-universe calendar is unknown).

export const SourceSchema = z.enum(['canon', 'adaptation', 'fanon', 'theory']);
export type Source = z.infer<typeof SourceSchema>;

const idString = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id must be kebab-case lowercase');

const uncertainField = z.array(z.string()).optional();

// Wiki page a record was imported from, kept for CC BY-SA attribution.
export const RecordSourceSchema = z.strictObject({
  title: z.string().min(1),
  url: z.string().url(),
  revisionId: z.number().int().positive(),
});
export type RecordSource = z.infer<typeof RecordSourceSchema>;
const sourcesField = z.array(RecordSourceSchema).optional();

export const MentorSchema = z.strictObject({
  name: z.string().min(1),
  districtId: idString,
  personId: idString.optional(),
  uncertain: z.boolean().optional(),
});
export type Mentor = z.infer<typeof MentorSchema>;

type Shape = z.ZodRawShape;

function strictWithUncertain<T extends Shape>(shape: T) {
  const keys = new Set(Object.keys(shape));
  return z
    .strictObject(shape)
    .refine(
      (obj) => ((obj as { uncertain?: string[] }).uncertain ?? []).every((k) => keys.has(k)),
      { message: 'every uncertain entry must be a field of the object' },
    );
}

const placementShape = {
  tributeId: idString,
  place: z.number().int().min(1).max(48).optional(),
  placeMin: z.number().int().min(1).max(48).optional(),
  placeMax: z.number().int().min(1).max(48).optional(),
  killedBy: idString.optional(),
  causeOfDeath: z.string().optional(),
  timeOfDeath: z.number().optional(),
  uncertain: uncertainField,
};
export const PlacementSchema = strictWithUncertain(placementShape);
export type Placement = z.infer<typeof PlacementSchema>;

const tributeShape = {
  id: idString,
  name: z.string().min(1),
  districtId: idString,
  gameId: z.number().int().positive(),
  age: z.number().int().positive().optional(),
  bio: z.string().optional(),
  personId: idString.optional(),
  source: SourceSchema,
  sources: sourcesField,
  uncertain: uncertainField,
};
export const TributeSchema = strictWithUncertain(tributeShape);
export type Tribute = z.infer<typeof TributeSchema>;

const gameShape = {
  id: z.number().int().positive(),
  name: z.string().min(1),
  era: z.string().min(1),
  year: z.number().int().positive(),
  arena: z.string().min(1).optional(),
  reaping: z.string().min(1).optional(),
  arenaAccount: z.string().min(1).optional(),
  outcome: z.string().min(1).optional(),
  // A sourced conjecture; do not mix interpretations into the factual outcome.
  theory: z.string().min(1).optional(),
  victorIds: z.array(idString),
  placements: z.array(PlacementSchema),
  notes: z.string().optional(),
  mentors: z.array(MentorSchema).optional(),
  source: SourceSchema,
  sources: sourcesField,
  uncertain: uncertainField,
};
export const GameSchema = strictWithUncertain(gameShape);
export type Game = z.infer<typeof GameSchema>;

export const GameFileSchema = strictWithUncertain({
  ...gameShape,
  tributes: z.array(TributeSchema),
});
export type GameFile = z.infer<typeof GameFileSchema>;

const districtShape = {
  id: idString,
  name: z.string().min(1),
  industry: z.string().min(1),
  region: z.string().min(1),
  placementNote: z.string().min(1).optional(),
  svgPathId: z.string().min(1),
  source: SourceSchema,
  uncertain: uncertainField,
};
export const DistrictSchema = strictWithUncertain(districtShape);
export type District = z.infer<typeof DistrictSchema>;

const personShape = {
  id: idString,
  name: z.string().min(1),
  districtId: idString,
  gamesWon: z.array(z.number().int().positive()),
  bio: z.string().optional(),
  source: SourceSchema,
  sources: sourcesField,
  uncertain: uncertainField,
};
export const PersonSchema = strictWithUncertain(personShape);
export type Person = z.infer<typeof PersonSchema>;
