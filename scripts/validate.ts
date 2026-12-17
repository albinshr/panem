import { FanChronicleSchema } from '../src/data/fan-chronicle/schema';
import { TheorySchema } from '../src/data/theories/schema';
import { buildArchiveGraph, type ArchiveGraphDiagnostic } from '../src/features/archive/graph';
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
const validPeople = people.filter((entry) => entry.parsed).map((entry) => entry.parsed!);
const validGames = games.filter((entry) => entry.parsed).map((entry) => entry.parsed!);
const personIdSet = new Set(validPeople.map((person) => person.id));
const primaryGraph = buildArchiveGraph(validDistricts, validGames, validPeople);

const gameFileById = new Map(games.filter((entry) => entry.parsed).map((entry) => [entry.parsed!.id, entry.file]));
const personFileById = new Map(people.filter((entry) => entry.parsed).map((entry) => [entry.parsed!.id, entry.file]));
const districtFileById = new Map(districts.filter((entry) => entry.parsed).map((entry) => [entry.parsed!.id, entry.file]));
const tributeFileById = new Map(validGames.flatMap((game) => game.tributes.map((tribute) => [tribute.id, gameFileById.get(game.id) ?? 'src/data/games'])));

function graphDiagnosticFile(diagnostic: ArchiveGraphDiagnostic): string {
  if (diagnostic.gameId != null) return gameFileById.get(diagnostic.gameId) ?? 'src/data/games';
  if (diagnostic.subject.type === 'person') return personFileById.get(String(diagnostic.subject.id)) ?? 'src/data/people';
  if (diagnostic.subject.type === 'district') return districtFileById.get(String(diagnostic.subject.id)) ?? 'src/data/districts';
  if (diagnostic.subject.type === 'game') return gameFileById.get(Number(diagnostic.subject.id)) ?? 'src/data/games';
  if (diagnostic.subject.type === 'tribute') return tributeFileById.get(String(diagnostic.subject.id)) ?? 'src/data/games';
  return 'src/data';
}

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

function checkGame(file: string, game: GameFile) {
  if (game.year !== game.id) errors.push(`${file}: year must match the Games number`);
  if (!game.tributes.length && !game.arena && !game.reaping && !game.arenaAccount && !game.outcome && !game.notes) {
    errors.push(`${file}: empty Games records belong in the chronological index, not the archive`);
  }
  if (!game.sources?.length) errors.push(`${file}: Games records must identify a source`);
  for (const mentor of game.mentors ?? []) {
    // This district identifies the assigned tribute, not the mentor's birthplace.
    if (!districtIdSet.has(mentor.districtId)) errors.push(`${file}: unknown mentor district ${mentor.districtId}`);
    if (mentor.personId && !personIdSet.has(mentor.personId)) errors.push(`${file}: unknown mentor person ${mentor.personId}`);
  }
  for (const t of game.tributes) {
    if (t.gameId !== game.id) errors.push(`${file}: tribute "${t.id}" gameId ${t.gameId} != game id ${game.id}`);
  }

  // placements cover every tribute
  const placed = new Map<string, number>();
  for (const p of game.placements) {
    placed.set(p.tributeId, (placed.get(p.tributeId) ?? 0) + 1);
  }
  for (const t of game.tributes) {
    const count = placed.get(t.id) ?? 0;
    if (count === 0) errors.push(`${file}: tribute "${t.id}" has no placement`);
  }
  // numeric placements sorted ascending; unplaced records come last
  let previousPlace = 0;
  let sawUnplaced = false;
  game.placements.forEach((placement, index) => {
    if (placement.place !== undefined && (placement.placeMin !== undefined || placement.placeMax !== undefined)) {
      errors.push(`${file}: placement of "${placement.tributeId}" has both place and place range`);
    }
    if ((placement.placeMin === undefined) !== (placement.placeMax === undefined)) {
      errors.push(`${file}: placement of "${placement.tributeId}" has an incomplete place range`);
    }
    if (
      placement.placeMin !== undefined &&
      placement.placeMax !== undefined &&
      placement.placeMin > placement.placeMax
    ) {
      errors.push(`${file}: placement of "${placement.tributeId}" has placeMin after placeMax`);
    }

    const sortPlace = placement.place ?? placement.placeMin;
    if (sortPlace === undefined) {
      sawUnplaced = true;
      return;
    }
    if (sawUnplaced) errors.push(`${file}: numeric placement after unplaced record (index ${index})`);
    if (sortPlace < previousPlace) errors.push(`${file}: placements not sorted ascending by place (index ${index})`);
    previousPlace = sortPlace;
  });

  // exact placements are unique, except for a canon multi-victor first place
  const exactPlacements = new Map<number, string[]>();
  for (const placement of game.placements) {
    if (placement.place === undefined) continue;
    const tributeIdsAtPlace = exactPlacements.get(placement.place) ?? [];
    tributeIdsAtPlace.push(placement.tributeId);
    exactPlacements.set(placement.place, tributeIdsAtPlace);
  }
  for (const [place, tributeIdsAtPlace] of exactPlacements) {
    const allowsTie = place === 1 && game.victorIds.length > 1;
    if (tributeIdsAtPlace.length > 1 && !allowsTie) {
      errors.push(`${file}: place ${place} is assigned to multiple tributes: ${tributeIdsAtPlace.join(', ')}`);
    }
  }

  for (const exact of game.placements) {
    if (exact.place === undefined) continue;
    for (const ranged of game.placements) {
      if (
        ranged.tributeId !== exact.tributeId &&
        ranged.placeMin !== undefined &&
        ranged.placeMax !== undefined &&
        exact.place >= ranged.placeMin &&
        exact.place <= ranged.placeMax
      ) {
        errors.push(
          `${file}: exact place ${exact.place} for "${exact.tributeId}" overlaps range ${ranged.placeMin}-${ranged.placeMax} for "${ranged.tributeId}"`,
        );
      }
    }
  }

  // killedBy does not refer to the victim
  for (const p of game.placements) {
    if (p.killedBy && p.killedBy === p.tributeId) errors.push(`${file}: placement of "${p.tributeId}" killedBy itself`);
  }

  // victorIds have linked tributes placed first
  for (const vid of game.victorIds) {
    const victorTributeIds = new Set(
      game.tributes.filter((tribute) => tribute.personId === vid).map((tribute) => tribute.id),
    );
    const winningPlacement = game.placements.find(
      (placement) => victorTributeIds.has(placement.tributeId) && placement.place === 1,
    );
    if (victorTributeIds.size > 0 && !winningPlacement) {
      errors.push(`${file}: victorId "${vid}" has no linked tribute with place 1`);
    }
  }
}

for (const { file, parsed } of games) {
  if (parsed) checkGame(file, parsed);
}

for (const diagnostic of primaryGraph.diagnostics) {
  errors.push(`${graphDiagnosticFile(diagnostic)}: ${diagnostic.message}`);
}

// archived victories agree in both directions: person.gamesWon, game.victorIds, and tribute.personId
for (const { file, parsed } of people) {
  if (!parsed) continue;
  for (const gameId of parsed.gamesWon) {
    const game = validGames.find((candidate) => candidate.id === gameId);
    if (!game) continue;
    if (!game.victorIds.includes(parsed.id)) {
      errors.push(`${file}: gamesWon includes game ${gameId}, but that game does not list "${parsed.id}" in victorIds`);
    }
    if (!game.tributes.some((tribute) => tribute.personId === parsed.id)) {
      errors.push(`${file}: gamesWon includes game ${gameId}, but no tribute in that game links back to "${parsed.id}"`);
    }
  }
}
for (const { file, parsed } of games) {
  if (!parsed) continue;
  for (const victorId of parsed.victorIds) {
    const victor = validPeople.find((person) => person.id === victorId);
    if (victor && !victor.gamesWon.includes(parsed.id)) {
      errors.push(`${file}: victorId "${victorId}" is missing game ${parsed.id} in that person's gamesWon`);
    }
  }
}

// A fan-authored edition has no authority over any victory or roster above.
const fanYears = new Set<number>();
for (const { file, data } of readJson('fan-chronicle')) {
  const record = parseWith(FanChronicleSchema, file, data);
  if (!record) continue;
  if (!file.endsWith(`/${String(record.year).padStart(3, '0')}.json`) || fanYears.has(record.year)) {
    errors.push(`${file}: duplicate or mismatched fan edition year ${record.year}`);
  }
  fanYears.add(record.year);
}
if (fanYears.size !== 75) errors.push(`Expected 75 sourced fan edition or victor-index records; found ${fanYears.size}`);

// Theory files comment on records; they never rewrite their facts.
const tributeIdSet = new Set(validGames.flatMap((game) => game.tributes.map((tribute) => tribute.id)));
const theoryIds = new Set<string>();
for (const { file, data } of readJson('theories')) {
  const theory = parseWith(TheorySchema, file, data);
  if (!theory) continue;
  if (!file.endsWith(`/${theory.id}.json`) || theoryIds.has(theory.id)) {
    errors.push(`${file}: duplicate or mismatched theory id "${theory.id}"`);
  }
  theoryIds.add(theory.id);
  for (const ref of theory.related) {
    if (ref.type === 'district' && !districtIdSet.has(ref.id)) errors.push(`${file}: unknown related district "${ref.id}"`);
    if (ref.type === 'person' && !personIdSet.has(ref.id)) errors.push(`${file}: unknown related person "${ref.id}"`);
    if (ref.type === 'tribute' && !tributeIdSet.has(ref.id)) errors.push(`${file}: unknown related tribute "${ref.id}"`);
    if (ref.type === 'game' && (ref.id < 1 || ref.id > 75)) errors.push(`${file}: related game ${ref.id} is outside Games 1-75`);
  }
}

const gamesWithoutArena = validGames.filter((game) => !game.arena);
if (gamesWithoutArena.length > 0) {
  console.log(`validation note: ${gamesWithoutArena.length} games have no sourced arena: ${gamesWithoutArena.map((game) => String(game.id).padStart(3, '0')).join(', ')}`);
}

const uncertainCounts = [
  ['districts', validDistricts.filter((district) => district.uncertain?.length).length],
  ['games', validGames.filter((game) => game.uncertain?.length).length],
  ['people', validPeople.filter((person) => person.uncertain?.length).length],
].map(([directory, count]) => `${directory} ${count}`);
console.log(`validation note: uncertain records by directory: ${uncertainCounts.join(', ')}`);
const placeholderPeople = validPeople.filter((person) => person.uncertain?.includes('name'));
if (placeholderPeople.length > 0) {
  console.log(`validation note: ${placeholderPeople.length} people have no confirmed proper name: ${placeholderPeople.map((person) => person.id).join(', ')}`);
}

if (errors.length > 0) {
  console.error(`validation failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log(`validation ok: ${validDistricts.length} districts, ${games.length} games, ${people.length} people; ${fanYears.size} separately sourced fan years; ${theoryIds.size} theory files`);
