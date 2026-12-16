import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DistrictSchema,
  GameFileSchema,
  PersonSchema,
  type GameFile,
} from '../src/types/schema';

const dataDir = join(import.meta.dirname, '..', 'src', 'data');
const errors: string[] = [];

function readJson(dir: string): Array<{ file: string; data: unknown }> {
  return readdirSync(join(dataDir, dir))
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => ({
      file: join(dataDir, dir, f),
      data: JSON.parse(readFileSync(join(dataDir, dir, f), 'utf8')),
    }));
}

function parseWith<T>(schema: { safeParse: (v: unknown) => { success: boolean; data?: T; error?: { issues: Array<{ path: PropertyKey[]; message: string }> } } }, file: string, data: unknown): T | undefined {
  const result = schema.safeParse(data);
  if (!result.success) {
    for (const issue of result.error!.issues) {
      errors.push(`${file}: schema: ${issue.path.join('.') || '(root)'}: ${issue.message}`);
    }
    return undefined;
  }
  return result.data;
}

const districts = readJson('districts').map(({ file, data }) => ({ file, parsed: parseWith(DistrictSchema, file, data) }));
const games = readJson('games').map(({ file, data }) => ({ file, parsed: parseWith(GameFileSchema, file, data) }));
const people = readJson('people').map(({ file, data }) => ({ file, parsed: parseWith(PersonSchema, file, data) }));

// file name matches id
for (const { file, parsed } of districts) {
  if (parsed && !file.endsWith(`/${parsed.id}.json`)) errors.push(`${file}: file name does not match district id "${parsed.id}"`);
}
for (const { file, parsed } of people) {
  if (parsed && !file.endsWith(`/${parsed.id}.json`)) errors.push(`${file}: file name does not match person id "${parsed.id}"`);
}
for (const { file, parsed } of games) {
  if (parsed) {
    const expected = `/${String(parsed.id).padStart(3, '0')}.json`;
    if (!file.endsWith(expected)) errors.push(`${file}: file name does not match game id ${parsed.id} (expected NNN zero-padded)`);
  }
}

// district ids exactly {1..13, capitol}
const validDistricts = districts.filter((d) => d.parsed).map((d) => d.parsed!);
const expectedIds = new Set([...Array.from({ length: 13 }, (_, i) => String(i + 1)), 'capitol']);
const actualIds = new Set(validDistricts.map((d) => d.id));
for (const id of expectedIds) {
  if (!actualIds.has(id)) errors.push(`src/data/districts: missing district "${id}"`);
}
for (const id of actualIds) {
  if (!expectedIds.has(id)) errors.push(`src/data/districts: unexpected district id "${id}"`);
}

// svgPathId exists as data-id in the map svg
const svg = readFileSync(join(import.meta.dirname, '..', 'src', 'features', 'map', 'panem-map.svg'), 'utf8');
const svgIds = new Set([...svg.matchAll(/data-id="([^"]+)"/g)].map((m) => m[1]));
for (const d of validDistricts) {
  if (!svgIds.has(d.svgPathId)) {
    errors.push(`src/data/districts/${d.id}.json: svgPathId "${d.svgPathId}" not found as data-id in panem-map.svg`);
  }
}

const districtIdSet = new Set(validDistricts.map((d) => d.id));
const personIdSet = new Set(people.filter((p) => p.parsed).map((p) => p.parsed!.id));

// inhabited geography covers every district; production hinterlands stay limited
const geographyDisplayPath = 'src/features/map/inhabited-geography.ts';
const geographyPath = join(import.meta.dirname, '..', 'src', 'features', 'map', 'inhabited-geography.ts');
if (!existsSync(geographyPath)) {
  errors.push(`${geographyDisplayPath}: missing; expected export districtGeographies with one core entry per district`);
} else {
  let districtGeographies: unknown;
  let importError: unknown;
  try {
    ({ districtGeographies } = await import('../src/features/map/inhabited-geography.ts'));
  } catch (error) {
    importError = error;
  }

  if (importError) {
    const message = importError instanceof Error ? importError.message : String(importError);
    errors.push(`${geographyDisplayPath}: could not import districtGeographies: ${message}`);
  } else if (!Array.isArray(districtGeographies)) {
    errors.push(`${geographyDisplayPath}: districtGeographies must be an array`);
  } else {
    const geographyIds = new Set<string>();
    const hinterlandDistricts = new Set(['4', '7', '9', '10', '11']);
    districtGeographies.forEach((entry, index) => {
      if (typeof entry !== 'object' || entry === null) {
        errors.push(`${geographyDisplayPath}: districtGeographies[${index}] must be an object`);
        return;
      }
      const geography = entry as { districtId?: unknown; core?: unknown; hinterland?: unknown };
      if (typeof geography.districtId !== 'string' || geography.districtId.length === 0) {
        errors.push(`${geographyDisplayPath}: districtGeographies[${index}] must have a districtId string`);
      } else {
        if (geographyIds.has(geography.districtId)) {
          errors.push(`${geographyDisplayPath}: duplicate geography entry for district "${geography.districtId}"`);
        }
        geographyIds.add(geography.districtId);
        if (!districtIdSet.has(geography.districtId)) {
          errors.push(`${geographyDisplayPath}: geography entry for unknown district "${geography.districtId}"`);
        }
        const hasHinterland = typeof geography.hinterland === 'string'
          ? geography.hinterland.trim().length > 0
          : geography.hinterland !== undefined;
        if (hasHinterland && !hinterlandDistricts.has(geography.districtId)) {
          errors.push(`${geographyDisplayPath}: district "${geography.districtId}" has a hinterland; only districts 4, 7, 9, 10, and 11 may have hinterlands`);
        }
      }
      if (typeof geography.core !== 'string' || geography.core.trim().length === 0) {
        errors.push(`${geographyDisplayPath}: districtGeographies[${index}] must have a non-empty core geometry string`);
      }
    });
    for (const d of validDistricts) {
      if (!geographyIds.has(d.id)) {
        errors.push(`${geographyDisplayPath}: missing core geography entry for district "${d.id}"`);
      }
    }
  }
}

// person.districtId exists
for (const { file, parsed } of people) {
  if (parsed && !districtIdSet.has(parsed.districtId)) {
    errors.push(`${file}: districtId "${parsed.districtId}" does not exist`);
  }
}

function checkGame(file: string, game: GameFile) {
  const tributeIds = new Set<string>();
  for (const t of game.tributes) {
    if (tributeIds.has(t.id)) errors.push(`${file}: duplicate tribute id "${t.id}"`);
    tributeIds.add(t.id);
    if (!districtIdSet.has(t.districtId)) errors.push(`${file}: tribute "${t.id}" districtId "${t.districtId}" does not exist`);
    if (t.gameId !== game.id) errors.push(`${file}: tribute "${t.id}" gameId ${t.gameId} != game id ${game.id}`);
    if (t.personId && !personIdSet.has(t.personId)) errors.push(`${file}: tribute "${t.id}" personId "${t.personId}" does not exist in people`);
  }

  // placements cover every tribute exactly once
  const placed = new Map<string, number>();
  for (const p of game.placements) {
    placed.set(p.tributeId, (placed.get(p.tributeId) ?? 0) + 1);
  }
  for (const t of game.tributes) {
    const count = placed.get(t.id) ?? 0;
    if (count === 0) errors.push(`${file}: tribute "${t.id}" has no placement`);
    if (count > 1) errors.push(`${file}: tribute "${t.id}" has ${count} placements`);
  }
  for (const [tid] of placed) {
    if (!tributeIds.has(tid)) errors.push(`${file}: placement for unknown tribute "${tid}"`);
  }

  // placements sorted ascending by place
  const places = game.placements.map((p) => p.place);
  for (let i = 1; i < places.length; i++) {
    if (places[i] < places[i - 1]) errors.push(`${file}: placements not sorted ascending by place (index ${i})`);
  }

  // killedBy refers to a tribute in the same game, not itself
  for (const p of game.placements) {
    if (p.killedBy) {
      if (!tributeIds.has(p.killedBy)) errors.push(`${file}: placement of "${p.tributeId}" killedBy unknown tribute "${p.killedBy}"`);
      if (p.killedBy === p.tributeId) errors.push(`${file}: placement of "${p.tributeId}" killedBy itself`);
    }
  }

  // victorIds exist in people
  for (const vid of game.victorIds) {
    if (!personIdSet.has(vid)) errors.push(`${file}: victorId "${vid}" does not exist in people`);
  }
}

for (const { file, parsed } of games) {
  if (parsed) checkGame(file, parsed);
}

if (errors.length > 0) {
  console.error(`validation failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log(`validation ok: ${validDistricts.length} districts, ${games.length} games, ${people.length} people`);
