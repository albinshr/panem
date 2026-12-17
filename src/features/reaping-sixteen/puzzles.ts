import { evidenceFor } from '../../components/evidence';
import type { EvidenceBasis, GameFile, Person, Tribute } from '../../types/schema';
import { selectionKey } from '../archive/selection';
import { previousDateKey } from '../engagement/date';

export type ReapingSelection =
  | { type: 'person'; id: string }
  | { type: 'tribute'; id: string };

export interface PuzzleItem {
  selection: ReapingSelection;
  name: string;
}

export type FourOf<T> = [T, T, T, T];

export type PuzzleRule =
  | { kind: 'people-victor-districts'; districtIds: readonly string[] }
  | { kind: 'game-districts'; gameId: number; districtIds: readonly string[] }
  | { kind: 'placement-through'; gameId: number; maxPlace: number }
  | { kind: 'death-cause-contains'; gameId: number; text: string };

export interface PuzzleGroup {
  id: string;
  label: string;
  evidence: string;
  rule: PuzzleRule;
  items: FourOf<PuzzleItem>;
}

export interface PuzzleDefinition {
  id: string;
  groups: FourOf<PuzzleGroup>;
}

export interface PuzzleTile extends PuzzleItem {
  key: string;
  groupId: string;
  groupIndex: number;
}

export const MAX_MISTAKES = 4;

// Group rules are validation metadata, not player-facing difficulty ratings. They let the
// runtime check each hand-authored group against structured book or film evidence.
const person = (id: string, name: string): PuzzleItem => ({
  selection: { type: 'person', id },
  name,
});

const tribute = (id: string, name: string): PuzzleItem => ({
  selection: { type: 'tribute', id },
  name,
});

const group = (
  id: string,
  label: string,
  evidence: string,
  rule: PuzzleRule,
  items: FourOf<PuzzleItem>,
): PuzzleGroup => ({ id, label, evidence, rule, items });

const districtTwelveVictors = group(
  'district-12-victors',
  'District 12 victors',
  'Each is a victor from District 12.',
  { kind: 'people-victor-districts', districtIds: ['12'] },
  [
    person('lucy-gray-baird', 'Lucy Gray Baird'),
    person('haymitch-abernathy', 'Haymitch Abernathy'),
    person('katniss-everdeen', 'Katniss Everdeen'),
    person('peeta-mellark', 'Peeta Mellark'),
  ],
);

const finalFour10 = group(
  'final-four-10',
  'Final four of the 10th Games',
  'Their placements cover first through fourth in the 10th Hunger Games.',
  { kind: 'placement-through', gameId: 10, maxPlace: 4 },
  [
    person('lucy-gray-baird', 'Lucy Gray Baird'),
    tribute('010-reaper-ash', 'Reaper Ash'),
    tribute('010-treech', 'Treech'),
    tribute('010-teslee', 'Teslee'),
  ],
);

const finalFour50 = group(
  'final-four-50',
  'Final four of the 50th Games',
  'Their placements cover first through fourth in the 50th Hunger Games.',
  { kind: 'placement-through', gameId: 50, maxPlace: 4 },
  [
    person('haymitch-abernathy', 'Haymitch Abernathy'),
    tribute('050-silka-sharp', 'Silka Sharp'),
    tribute('050-wellie', 'Wellie'),
    tribute('050-maysilee-donner', 'Maysilee Donner'),
  ],
);

const finalFour74 = group(
  'final-four-74',
  'Final four of the 74th Games',
  'Katniss and Peeta tied for first; Cato placed third and Foxface fourth.',
  { kind: 'placement-through', gameId: 74, maxPlace: 4 },
  [
    person('katniss-everdeen', 'Katniss Everdeen'),
    person('peeta-mellark', 'Peeta Mellark'),
    tribute('074-cato', 'Cato'),
    tribute('074-foxface', 'Foxface'),
  ],
);

const bombingVictims10 = group(
  'capitol-arena-bombing-10',
  'Killed by the Capitol Arena bombing',
  'Each died from injuries or shrapnel caused by the Capitol Arena bombing.',
  { kind: 'death-cause-contains', gameId: 10, text: 'Capitol Arena bombing' },
  [
    tribute('010-panlo', 'Panlo'),
    tribute('010-sheaf', 'Sheaf'),
    tribute('010-otto', 'Otto'),
    tribute('010-ginnee', 'Ginnee'),
  ],
);

const quell75Districts1And2 = group(
  'quell-75-districts-1-2',
  '75th Games: Districts 1 and 2',
  'These four represented District 1 or District 2 in the 75th Hunger Games.',
  { kind: 'game-districts', gameId: 75, districtIds: ['1', '2'] },
  [
    person('gloss', 'Gloss'),
    person('cashmere', 'Cashmere'),
    person('brutus', 'Brutus'),
    person('enobaria', 'Enobaria'),
  ],
);

const quell75Districts7And8 = group(
  'quell-75-districts-7-8',
  '75th Games: Districts 7 and 8',
  'These four represented District 7 or District 8 in the 75th Hunger Games.',
  { kind: 'game-districts', gameId: 75, districtIds: ['7', '8'] },
  [
    person('blight', 'Blight'),
    person('johanna-mason', 'Johanna Mason'),
    person('cecelia', 'Cecelia'),
    person('woof', 'Woof'),
  ],
);

const quell75Districts11And12 = group(
  'quell-75-districts-11-12',
  '75th Games: Districts 11 and 12',
  'These four represented District 11 or District 12 in the 75th Hunger Games.',
  { kind: 'game-districts', gameId: 75, districtIds: ['11', '12'] },
  [
    person('chaff', 'Chaff'),
    person('seeder', 'Seeder'),
    person('katniss-everdeen', 'Katniss Everdeen'),
    person('peeta-mellark', 'Peeta Mellark'),
  ],
);

const game74Districts1And2 = group(
  'game-74-districts-1-2',
  '74th Games: Districts 1 and 2',
  'These four represented District 1 or District 2 in the 74th Hunger Games.',
  { kind: 'game-districts', gameId: 74, districtIds: ['1', '2'] },
  [
    tribute('074-marvel', 'Marvel'),
    tribute('074-glimmer', 'Glimmer'),
    tribute('074-cato', 'Cato'),
    tribute('074-clove', 'Clove'),
  ],
);

const game74Districts11And12 = group(
  'game-74-districts-11-12',
  '74th Games: Districts 11 and 12',
  'These four represented District 11 or District 12 in the 74th Hunger Games.',
  { kind: 'game-districts', gameId: 74, districtIds: ['11', '12'] },
  [
    tribute('074-rue', 'Rue'),
    tribute('074-thresh', 'Thresh'),
    person('katniss-everdeen', 'Katniss Everdeen'),
    person('peeta-mellark', 'Peeta Mellark'),
  ],
);

function game10DistrictPair(
  firstDistrict: string,
  secondDistrict: string,
  items: FourOf<PuzzleItem>,
): PuzzleGroup {
  return group(
    `game-10-districts-${firstDistrict}-${secondDistrict}`,
    `10th Games: Districts ${firstDistrict} and ${secondDistrict}`,
    `These four represented District ${firstDistrict} or District ${secondDistrict} in the 10th Hunger Games.`,
    { kind: 'game-districts', gameId: 10, districtIds: [firstDistrict, secondDistrict] },
    items,
  );
}

const game10Districts1And2 = game10DistrictPair('1', '2', [
  tribute('010-facet', 'Facet'),
  tribute('010-velvereen', 'Velvereen'),
  tribute('010-marcus', 'Marcus'),
  tribute('010-sabyn', 'Sabyn'),
]);

const game10Districts3And4 = game10DistrictPair('3', '4', [
  tribute('010-circ', 'Circ'),
  tribute('010-teslee', 'Teslee'),
  tribute('010-mizzen', 'Mizzen'),
  tribute('010-coral', 'Coral'),
]);

const game10Districts5And6 = game10DistrictPair('5', '6', [
  tribute('010-hy', 'Hy'),
  tribute('010-sol', 'Sol'),
  tribute('010-otto', 'Otto'),
  tribute('010-ginnee', 'Ginnee'),
]);

const game10Districts11And12 = game10DistrictPair('11', '12', [
  person('lucy-gray-baird', 'Lucy Gray Baird'),
  tribute('010-jessup-diggs', 'Jessup Diggs'),
  tribute('010-reaper-ash', 'Reaper Ash'),
  tribute('010-dill', 'Dill'),
]);

function quell50DistrictGroup(
  districtId: string,
  items: FourOf<PuzzleItem>,
): PuzzleGroup {
  return group(
    `quell-50-district-${districtId}`,
    `50th Games: District ${districtId}`,
    `All four represented District ${districtId} in the 50th Hunger Games.`,
    { kind: 'game-districts', gameId: 50, districtIds: [districtId] },
    items,
  );
}

const quell50District1 = quell50DistrictGroup('1', [
  tribute('050-panache-barker', 'Panache Barker'),
  tribute('050-silka-sharp', 'Silka Sharp'),
  tribute('050-loupe', 'Loupe'),
  tribute('050-carat', 'Carat'),
]);

const quell50District2 = quell50DistrictGroup('2', [
  tribute('050-alpheus', 'Alpheus'),
  tribute('050-camilla', 'Camilla'),
  tribute('050-janus', 'Janus'),
  tribute('050-nona', 'Nona'),
]);

const quell50District3 = quell50DistrictGroup('3', [
  tribute('050-ampert-latier', 'Ampert Latier'),
  tribute('050-dio', 'Dio'),
  tribute('050-lect', 'Lect'),
  tribute('050-coil', 'Coil'),
]);

const quell50District4 = quell50DistrictGroup('4', [
  tribute('050-urchin', 'Urchin'),
  tribute('050-barba', 'Barba'),
  tribute('050-angler', 'Angler'),
  tribute('050-maritte', 'Maritte'),
]);

const quell50District5 = quell50DistrictGroup('5', [
  tribute('050-hychel', 'Hychel'),
  tribute('050-anion', 'Anion'),
  tribute('050-fisser', 'Fisser'),
  tribute('050-potena', 'Potena'),
]);

const quell50District6 = quell50DistrictGroup('6', [
  tribute('050-miles', 'Miles'),
  tribute('050-wellie', 'Wellie'),
  tribute('050-atread', 'Atread'),
  tribute('050-velo', 'Velo'),
]);

const quell50District7 = quell50DistrictGroup('7', [
  tribute('050-bircher', 'Bircher'),
  tribute('050-autumn', 'Autumn'),
  tribute('050-heartwood', 'Heartwood'),
  tribute('050-ringina', 'Ringina'),
]);

const quell50District8 = quell50DistrictGroup('8', [
  tribute('050-wefton', 'Wefton'),
  tribute('050-notion', 'Notion'),
  tribute('050-ripman', 'Ripman'),
  tribute('050-alawna', 'Alawna'),
]);

const quell50District9 = quell50DistrictGroup('9', [
  tribute('050-ryan', 'Ryan'),
  tribute('050-kerna', 'Kerna'),
  tribute('050-clayton', 'Clayton'),
  tribute('050-midge', 'Midge'),
]);

const quell50District10 = quell50DistrictGroup('10', [
  tribute('050-buck', 'Buck'),
  tribute('050-lannie', 'Lannie'),
  tribute('050-stamp', 'Stamp'),
  tribute('050-peeler', 'Peeler'),
]);

const quell50District11 = quell50DistrictGroup('11', [
  tribute('050-hull', 'Hull'),
  tribute('050-chicory', 'Chicory'),
  tribute('050-tile', 'Tile'),
  tribute('050-blossom', 'Blossom'),
]);

export const REAPING_SIXTEEN_PUZZLES: PuzzleDefinition[] = [
  {
    id: 'archive-victors',
    groups: [districtTwelveVictors, bombingVictims10, quell50District5, game74Districts1And2],
  },
  {
    id: 'final-fours',
    groups: [finalFour10, finalFour50, finalFour74, quell75Districts1And2],
  },
  {
    id: 'second-quell-one-to-four',
    groups: [quell50District1, quell50District2, quell50District3, quell50District4],
  },
  {
    id: 'quell-and-reaping-districts',
    groups: [game10Districts1And2, quell50District11, quell75Districts7And8, game74Districts11And12],
  },
  {
    id: 'late-games-placements',
    groups: [finalFour10, finalFour74, quell50District8, game10Districts5And6],
  },
  {
    id: 'crossed-quells',
    groups: [finalFour50, game10Districts11And12, quell75Districts7And8, quell50District9],
  },
  {
    id: 'district-lines',
    groups: [districtTwelveVictors, quell50District6, quell50District7, game10Districts3And4],
  },
  {
    id: 'returning-districts',
    groups: [game74Districts1And2, quell75Districts11And12, quell50District10, bombingVictims10],
  },
];

export function puzzleItems(puzzle: PuzzleDefinition): PuzzleItem[] {
  return puzzle.groups.flatMap((puzzleGroup) => puzzleGroup.items);
}

function normalized(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function validatePuzzleShape(puzzle: PuzzleDefinition): string[] {
  const errors: string[] = [];
  if (puzzle.groups.length !== 4) errors.push(`${puzzle.id}: expected 4 groups, found ${puzzle.groups.length}`);

  const selectionKeys = new Set<string>();
  const names = new Set<string>();
  const labels = new Set<string>();
  const groupIds = new Set<string>();
  let itemCount = 0;

  for (const puzzleGroup of puzzle.groups) {
    if (groupIds.has(puzzleGroup.id)) errors.push(`${puzzle.id}: duplicate group id ${puzzleGroup.id}`);
    groupIds.add(puzzleGroup.id);

    const label = normalized(puzzleGroup.label);
    if (!label) errors.push(`${puzzle.id}: empty group label`);
    if (labels.has(label)) errors.push(`${puzzle.id}: duplicate group label ${puzzleGroup.label}`);
    labels.add(label);

    if (!puzzleGroup.evidence.trim()) errors.push(`${puzzle.id}: empty evidence for ${puzzleGroup.label}`);
    if (puzzleGroup.items.length !== 4) {
      errors.push(`${puzzle.id}: expected 4 items in ${puzzleGroup.id}, found ${puzzleGroup.items.length}`);
    }

    for (const item of puzzleGroup.items) {
      itemCount += 1;
      const key = selectionKey(item.selection);
      if (selectionKeys.has(key)) errors.push(`${puzzle.id}: duplicate selection ${key}`);
      selectionKeys.add(key);

      const name = normalized(item.name);
      if (!name) errors.push(`${puzzle.id}: empty display name for ${key}`);
      if (names.has(name)) errors.push(`${puzzle.id}: duplicate display name ${item.name}`);
      names.add(name);
    }
  }

  if (itemCount !== 16) errors.push(`${puzzle.id}: expected 16 selections, found ${itemCount}`);
  return errors;
}

function canonicalSelectionForTribute(tributeRecord: Tribute): ReapingSelection {
  return tributeRecord.personId
    ? { type: 'person', id: tributeRecord.personId }
    : { type: 'tribute', id: tributeRecord.id };
}

function uniqueSelections(selections: ReapingSelection[]): ReapingSelection[] {
  const seen = new Set<string>();
  return selections.filter((selection) => {
    const key = selectionKey(selection);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function tributeSelectionsForGame(game: GameFile, predicate: (tributeRecord: Tribute) => boolean): ReapingSelection[] {
  return uniqueSelections(game.tributes.filter(predicate).map(canonicalSelectionForTribute));
}

function bookOrFilm(basis: EvidenceBasis | undefined): boolean {
  return basis === 'book' || basis === 'film';
}

function tributeFactIsBookOrFilm(tributeRecord: Tribute, field: 'districtId' | 'gameId'): boolean {
  return bookOrFilm(evidenceFor(tributeRecord, field));
}

function rosterIsBookOrFilm(game: GameFile): boolean {
  return bookOrFilm(evidenceFor(game, 'tributes'));
}

function placementIsBookOrFilm(game: GameFile, placement: GameFile['placements'][number], field: 'tributeId' | 'place' | 'causeOfDeath'): boolean {
  return bookOrFilm(evidenceFor(placement, field, evidenceFor(game, 'placements')));
}

export function selectionsMatchingRule(rule: PuzzleRule, games: GameFile[], people: Person[]): ReapingSelection[] {
  if (rule.kind === 'people-victor-districts') {
    return people
      .filter((personRecord) => rule.districtIds.includes(personRecord.districtId) && personRecord.gamesWon.length > 0)
      .filter((personRecord) => bookOrFilm(evidenceFor(personRecord, 'districtId')) && bookOrFilm(evidenceFor(personRecord, 'gamesWon')))
      .map((personRecord): ReapingSelection => ({ type: 'person', id: personRecord.id }));
  }

  const game = games.find((candidate) => candidate.id === rule.gameId);
  if (!game || !rosterIsBookOrFilm(game)) return [];

  if (rule.kind === 'game-districts') {
    return tributeSelectionsForGame(game, (tributeRecord) =>
      rule.districtIds.includes(tributeRecord.districtId) &&
      tributeFactIsBookOrFilm(tributeRecord, 'districtId') &&
      tributeFactIsBookOrFilm(tributeRecord, 'gameId'),
    );
  }

  if (rule.kind === 'placement-through') {
    return uniqueSelections(game.placements.flatMap((placement) => {
      if (placement.place === undefined || placement.place > rule.maxPlace) return [];
      if (!placementIsBookOrFilm(game, placement, 'place') || !placementIsBookOrFilm(game, placement, 'tributeId')) {
        return [];
      }
      const tributeRecord = game.tributes.find((candidate) => candidate.id === placement.tributeId);
      return tributeRecord ? [canonicalSelectionForTribute(tributeRecord)] : [];
    }));
  }

  const wanted = rule.text.toLowerCase();
  return uniqueSelections(game.placements.flatMap((placement) => {
    if (!placement.causeOfDeath?.toLowerCase().includes(wanted)) return [];
    if (!placementIsBookOrFilm(game, placement, 'causeOfDeath') || !placementIsBookOrFilm(game, placement, 'tributeId')) {
      return [];
    }
    const tributeRecord = game.tributes.find((candidate) => candidate.id === placement.tributeId);
    return tributeRecord ? [canonicalSelectionForTribute(tributeRecord)] : [];
  }));
}

function tributeAppearances(games: GameFile[], tributeId: string): Tribute[] {
  return games.flatMap((game) => game.tributes.filter((tributeRecord) => tributeRecord.id === tributeId));
}

export function validatePuzzleData(puzzle: PuzzleDefinition, games: GameFile[], people: Person[]): string[] {
  const errors: string[] = [];
  const peopleById = new Map(people.map((personRecord) => [personRecord.id, personRecord]));
  const items = puzzleItems(puzzle);

  for (const item of items) {
    const key = selectionKey(item.selection);
    if (item.selection.type === 'person') {
      const personRecord = peopleById.get(item.selection.id);
      if (!personRecord) {
        errors.push(`${puzzle.id}: missing person ${item.selection.id}`);
      } else {
        if (personRecord.name !== item.name) {
          errors.push(`${puzzle.id}: person ${item.selection.id} is named ${personRecord.name}, not ${item.name}`);
        }
        if (!bookOrFilm(evidenceFor(personRecord, 'name'))) {
          errors.push(`${puzzle.id}: person ${item.selection.id} does not have a book or film name`);
        }
      }
      continue;
    }

    const appearances = tributeAppearances(games, item.selection.id);
    if (appearances.length === 0) {
      errors.push(`${puzzle.id}: missing tribute ${item.selection.id}`);
    } else {
      if (appearances.length > 1) errors.push(`${puzzle.id}: tribute id ${item.selection.id} appears in more than one game`);
      const tributeRecord = appearances[0];
      if (tributeRecord.name !== item.name) {
        errors.push(`${puzzle.id}: tribute ${item.selection.id} is named ${tributeRecord.name}, not ${item.name}`);
      }
      if (!bookOrFilm(evidenceFor(tributeRecord, 'name'))) {
        errors.push(`${puzzle.id}: tribute ${item.selection.id} does not have a book or film name`);
      }
      if (tributeRecord.personId) {
        errors.push(`${puzzle.id}: ${key} is linked to person ${tributeRecord.personId}; use the person selection`);
      }
    }
  }

  for (const puzzleGroup of puzzle.groups) {
    const matching = selectionsMatchingRule(puzzleGroup.rule, games, people).map(selectionKey);
    const matchingKeys = new Set(matching);
    const ownKeys = new Set(puzzleGroup.items.map((item) => selectionKey(item.selection)));

    for (const item of puzzleGroup.items) {
      const key = selectionKey(item.selection);
      if (!matchingKeys.has(key)) errors.push(`${puzzle.id}: ${key} does not satisfy rule for ${puzzleGroup.id}`);
    }

    for (const key of matching) {
      if (!ownKeys.has(key)) errors.push(`${puzzle.id}: ${key} is missing from ${puzzleGroup.id}`);
    }
  }

  return errors;
}

export function validatePuzzleDefinition(puzzle: PuzzleDefinition, games: GameFile[], people: Person[]): string[] {
  return [...validatePuzzleShape(puzzle), ...validatePuzzleData(puzzle, games, people)];
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

export function dateSerial(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return Math.floor(date.getTime() / 86_400_000);
}

export function rotationStartIndex(dateKey: string, puzzleCount = REAPING_SIXTEEN_PUZZLES.length): number {
  if (puzzleCount <= 0) return 0;
  const serial = dateSerial(dateKey);
  return positiveModulo(serial ?? hashString(dateKey), puzzleCount);
}

// Runtime selection requires the canonical records. If they are absent or incomplete,
// every dependent puzzle is skipped and the caller gets null rather than a broken board.
export function puzzleForDate(
  dateKey: string,
  games: GameFile[] = [],
  people: Person[] = [],
): PuzzleDefinition | null {
  const count = REAPING_SIXTEEN_PUZZLES.length;
  const start = rotationStartIndex(dateKey, count);
  for (let step = 0; step < count; step += 1) {
    const candidate = REAPING_SIXTEEN_PUZZLES[positiveModulo(start + step, count)];
    if (validatePuzzleDefinition(candidate, games, people).length === 0) return candidate;
  }
  return null;
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const result = [...items];
  let state = seed || 1;
  for (let index = result.length - 1; index > 0; index -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const swapIndex = state % (index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function tilesForDate(puzzle: PuzzleDefinition, dateKey: string): PuzzleTile[] {
  const tiles = puzzle.groups.flatMap((puzzleGroup, groupIndex) =>
    puzzleGroup.items.map((item): PuzzleTile => ({
      ...item,
      key: selectionKey(item.selection),
      groupId: puzzleGroup.id,
      groupIndex,
    })),
  );
  return seededShuffle(tiles, hashString(`${puzzle.id}:${dateKey}`));
}

function sameKeySet(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((key) => second.includes(key));
}

export type GuessEvaluation =
  | { kind: 'incomplete' }
  | { kind: 'wrong' }
  | { kind: 'correct'; group: PuzzleGroup };

export function evaluateGuess(puzzle: PuzzleDefinition, keys: readonly string[]): GuessEvaluation {
  if (keys.length !== 4 || new Set(keys).size !== 4) return { kind: 'incomplete' };
  const group = puzzle.groups.find((puzzleGroup) =>
    sameKeySet(keys, puzzleGroup.items.map((item) => selectionKey(item.selection))),
  );
  return group ? { kind: 'correct', group } : { kind: 'wrong' };
}

export function puzzleWon(puzzle: PuzzleDefinition, solvedGroupIds: readonly string[]): boolean {
  return puzzle.groups.every((puzzleGroup) => solvedGroupIds.includes(puzzleGroup.id));
}

export function puzzleLost(mistakes: number): boolean {
  return mistakes >= MAX_MISTAKES;
}

const shareSymbols = ['🟡', '🟢', '🔵', '🟣'];

export interface ShareResultInput {
  puzzle: PuzzleDefinition;
  dateKey: string;
  guesses: readonly (readonly string[])[];
  status: 'playing' | 'won' | 'lost';
  mistakes: number;
  streak: number;
}

export function shareResultText({
  puzzle,
  dateKey,
  guesses,
  status,
  mistakes,
  streak,
}: ShareResultInput): string | null {
  if (status === 'playing') return null;
  const torchesLeft = Math.max(0, MAX_MISTAKES - mistakes);
  const outcome = status === 'won' ? `Solved with ${torchesLeft} of ${MAX_MISTAKES} torches left` : 'Not solved; no torches left';
  const streakText = streak > 0 ? `\nStreak: ${streak} ${streak === 1 ? 'day' : 'days'}` : '';
  const rows = guesses.flatMap((guess) => {
    if (guess.length !== 4) return [];
    const evaluation = evaluateGuess(puzzle, guess);
    if (evaluation.kind !== 'correct') return ['⬛⬛⬛⬛'];
    const groupIndex = puzzle.groups.findIndex((puzzleGroup) => puzzleGroup.id === evaluation.group.id);
    return [shareSymbols[groupIndex]?.repeat(4) ?? '⬜⬜⬜⬜'];
  });
  return [`Reaping Sixteen ${dateKey}`, `${outcome}${streakText}`, ...rows].join('\n');
}

export interface StreakRecord {
  streak: number;
  lastSolvedDate: string | null;
}

function cleanStreak(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

export function effectiveStreak(record: StreakRecord, todayKey: string): number {
  if (!record.lastSolvedDate) return 0;
  if (record.lastSolvedDate === todayKey || record.lastSolvedDate === previousDateKey(todayKey)) {
    return cleanStreak(record.streak);
  }
  return 0;
}

export function streakAfterWin(record: StreakRecord, todayKey: string): StreakRecord {
  if (record.lastSolvedDate === todayKey) {
    return { streak: Math.max(1, cleanStreak(record.streak)), lastSolvedDate: todayKey };
  }
  const prior = record.lastSolvedDate === previousDateKey(todayKey) ? cleanStreak(record.streak) : 0;
  return { streak: prior + 1, lastSolvedDate: todayKey };
}

export function streakAfterLoss(record: StreakRecord): StreakRecord {
  return { ...record, streak: 0 };
}
