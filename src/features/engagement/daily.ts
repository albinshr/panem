import type { District, GameFile, Person, Placement, Tribute } from '../../types/schema';
import { ordinal, gameLabel } from '../archive/format';
import { selectionForTribute, tributeById } from '../archive/derive';
import type { ArchiveSelection } from '../archive/selection';
import { dateKey } from './date';
import { confirmedVictor } from '../game/game-register';
import { evidenceFor } from '../../components/evidence';

export interface DailyQuestion {
  id: string;
  kind: string;
  prompt: string;
  options: string[];
  answer: string;
  selection: ArchiveSelection;
  fact: string;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const result = [...items];
  let state = seed || 1;
  for (let i = result.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function makeOptions(answer: string, candidates: string[], seed: number): string[] {
  const wrong = seededShuffle(unique(candidates.filter((candidate) => candidate !== answer)), seed);
  return seededShuffle([answer, ...wrong.slice(0, 3)], seed + 1);
}

function isDistinctTributeName(name: string): boolean {
  return !/^district\s+\d+/i.test(name) && !/^(female|male) morphling/i.test(name);
}

type QuizRecord = District | GameFile | Person | Tribute | Placement;
export function bookFact(record: QuizRecord | undefined, ...fields: string[]) {
  return !!record && fields.every(field => !record.uncertain?.includes(field) && evidenceFor(record, field) === 'book');
}

export function buildDailyQuestions(files: GameFile[], districts: District[], people: Person[] = []): DailyQuestion[] {
  const peopleById = new Map(people.map(p => [p.id, p]));
  const games = files.filter(g => bookFact(g, 'year', 'id'));
  function bookVictor(game: GameFile, id: string) {
    const person = peopleById.get(id);
    return confirmedVictor(game, person) && bookFact(game, 'victorIds') && bookFact(person, 'gamesWon', 'name');
  }
  function reliableAppearance(game: GameFile, t: Tribute): boolean {
    const person = t.personId ? peopleById.get(t.personId) : undefined;
    return bookFact(game, 'tributes') && isDistinctTributeName(t.name) && bookFact(t, 'name', 'gameId') &&
      (!person || person.name !== t.name || bookFact(person, 'name')) &&
      (!t.personId || (bookFact(t, 'personId') && (!game.victorIds.includes(t.personId) || bookVictor(game, t.personId))));
  }
  function bookPlacement(game: GameFile, placement: Placement, field: string) {
    const inherited = evidenceFor(game, 'placements');
    return inherited === 'book' && !game.uncertain?.includes('placements') && ['tributeId', field].every(key =>
      !placement.uncertain?.includes(key) && evidenceFor(placement, key, inherited) === 'book');
  }
  const questions: DailyQuestion[] = [];
  const districtById = new Map(districts.map((district) => [district.id, district]));
  const districtNames = districts
    .filter((district) => district.id !== 'capitol' && bookFact(district, 'name'))
    .map((district) => district.name);
  const gameNames = games.map((game) => gameLabel(game.id));
  const victorNames = unique(
    games.flatMap((game) =>
      game.victorIds.flatMap((victorId) => {
        const tribute = game.tributes.find((candidate) => candidate.personId === victorId);
        return tribute && reliableAppearance(game, tribute) ? [tribute.name] : [];
      }),
    ),
  );
  const knownAges = unique(
    games.flatMap((game) =>
      game.tributes.flatMap((tribute) =>
        tribute.age !== undefined && bookFact(tribute, 'age')
          ? [String(tribute.age)]
          : [],
      ),
    ),
  );

  const addGameHistoryQuestion = (id: string, prompt: string, game: GameFile, fact: string) => {
    const seed = hashString(`game-history-${id}`);
    questions.push({
      id: `game-history-${id}`,
      kind: 'Game history',
      prompt,
      options: makeOptions(gameLabel(game.id), gameNames, seed),
      answer: gameLabel(game.id),
      selection: { type: 'game', id: game.id },
      fact,
    });
  };

  for (const game of games) {
    if (bookFact(game, 'era') && (!game.reaping || bookFact(game, 'reaping')) && game.era.includes('Second Quarter Quell')) {
      addGameHistoryQuestion(
        `second-quell-${game.id}`,
        'Which Hunger Games doubled the usual number of reaped tributes for the Second Quarter Quell?',
        game,
        `The ${gameLabel(game.id)} doubled the usual number of reaped tributes.`,
      );
    }
    if (bookFact(game, 'era') && game.era.includes('Third Quarter Quell')) {
      addGameHistoryQuestion(
        `third-quell-${game.id}`,
        'Which Hunger Games were the Third Quarter Quell?',
        game,
        `The ${gameLabel(game.id)} were the Third Quarter Quell.`,
      );
    }
    if (game.id === 75 && game.victorIds.length === 0 && !game.uncertain?.includes('victorIds') && (!game.fieldBasis?.victorIds || game.fieldBasis.victorIds === 'book') && (!game.outcome || bookFact(game, 'outcome'))) {
      addGameHistoryQuestion(
        `no-victor-${game.id}`,
        'Which Hunger Games ended without a victor?',
        game,
        `The ${gameLabel(game.id)} ended without a victor.`,
      );
    }
    if (game.victorIds.length === 2 && game.victorIds.every(id => bookVictor(game, id))) {
      addGameHistoryQuestion(
        `two-victors-${game.id}`,
        'Which Hunger Games produced two victors?',
        game,
        `The ${gameLabel(game.id)} produced two victors.`,
      );
    }
  }

  for (const game of games) {
    if (game.victorIds.length !== 1) continue;
    const victorTribute = game.tributes.find((tribute) => tribute.personId === game.victorIds[0]);
    if (!victorTribute || !reliableAppearance(game, victorTribute)) continue;
    const district = districtById.get(victorTribute.districtId);
    questions.push({
      id: `victor-winner-${game.id}`,
      kind: 'Victor record',
      prompt: `Who won the ${gameLabel(game.id)}?`,
      options: makeOptions(victorTribute.name, victorNames, hashString(`victor-winner-${game.id}`)),
      answer: victorTribute.name,
      selection: selectionForTribute(victorTribute),
      fact: `${victorTribute.name} won the ${gameLabel(game.id)}.`,
    });
    if (district && bookFact(district, 'name') && bookFact(victorTribute, 'districtId') && bookFact(peopleById.get(victorTribute.personId!), 'districtId')) {
      questions.push({
        id: `victor-district-${game.id}`,
        kind: 'Victor record',
        prompt: `Which district produced the victor of the ${gameLabel(game.id)}?`,
        options: makeOptions(district.name, districtNames, hashString(`victor-district-${game.id}`)),
        answer: district.name,
        selection: { type: 'district', id: district.id },
        fact: `${victorTribute.name} won the ${gameLabel(game.id)} for ${district.name}.`,
      });
    }
  }

  for (const district of districts) {
    if (district.id === 'capitol' || !bookFact(district, 'name', 'industry')) continue;
    const seed = hashString(`district-${district.id}`);
    questions.push({
      id: `district-industry-${district.id}`,
      kind: 'District knowledge',
      prompt: `Which district is known for ${district.industry.toLowerCase()}?`,
      options: makeOptions(district.name, districtNames, seed),
      answer: district.name,
      selection: { type: 'district', id: district.id },
      fact: `${district.name} is known for ${district.industry.toLowerCase()}.`,
    });
  }

  for (const game of games) {
    for (const tribute of game.tributes) {
      if (!reliableAppearance(game, tribute)) continue;
      const district = districtById.get(tribute.districtId);
      const person = tribute.personId ? peopleById.get(tribute.personId) : undefined;
      if (district && bookFact(district, 'name') && bookFact(tribute, 'districtId') &&
        (!person || person.districtId !== tribute.districtId || bookFact(person, 'districtId'))) {
        const seed = hashString(`tribute-district-${tribute.id}`);
        questions.push({
          id: `tribute-district-${tribute.id}`,
          kind: 'Tribute record',
          prompt: `Which district did ${tribute.name} represent in the ${gameLabel(game.id)}?`,
          options: makeOptions(district.name, districtNames, seed),
          answer: district.name,
          selection: selectionForTribute(tribute),
          fact: `${tribute.name} represented ${district.name} in the ${gameLabel(game.id)}.`,
        });
      }

      if (tribute.age !== undefined && bookFact(tribute, 'age')) {
        const answer = String(tribute.age);
        questions.push({
          id: `tribute-age-${tribute.id}`,
          kind: 'Tribute age',
          prompt: `How old was ${tribute.name} during the ${gameLabel(game.id)}?`,
          options: makeOptions(answer, knownAges, hashString(`tribute-age-${tribute.id}`)),
          answer,
          selection: selectionForTribute(tribute),
          fact: `${tribute.name} was ${answer} during the ${gameLabel(game.id)}.`,
        });
      }

      const placement = game.placements.find((candidate) => candidate.tributeId === tribute.id);
      if (placement?.place !== undefined && bookPlacement(game, placement, 'place')) {
        const places = unique(game.placements.flatMap((candidate) =>
          candidate.place === undefined || !bookPlacement(game, candidate, 'place') ? [] : [ordinal(candidate.place)],
        ));
        const answer = ordinal(placement.place);
        questions.push({
          id: `tribute-place-${tribute.id}`,
          kind: 'Arena placement',
          prompt: `Where did ${tribute.name} place in the ${gameLabel(game.id)}?`,
          options: makeOptions(answer, places, hashString(`tribute-place-${tribute.id}`)),
          answer,
          selection: selectionForTribute(tribute),
          fact: `${tribute.name} placed ${answer} in the ${gameLabel(game.id)}.`,
        });
      }
    }

    if (!bookFact(game, 'placements')) continue;
    const killerNames = unique(
      game.placements
        .filter((placement) => placement.killedBy && bookPlacement(game, placement, 'killedBy'))
        .map((placement) => {
          const killer = tributeById(game, placement.killedBy!);
          return killer && reliableAppearance(game, killer) ? killer.name : '';
        })
        .filter(Boolean),
    );
    const fallbackNames = game.tributes
      .filter((tribute) => reliableAppearance(game, tribute))
      .map((tribute) => tribute.name);

    for (const placement of game.placements) {
      if (!placement.killedBy || !bookPlacement(game, placement, 'killedBy')) continue;
      const victim = tributeById(game, placement.tributeId);
      const killer = tributeById(game, placement.killedBy);
      if (!victim || !killer) continue;
      if (!reliableAppearance(game, victim) || !reliableAppearance(game, killer)) continue;
      questions.push({
        id: `killer-${placement.tributeId}`,
        kind: 'Arena kill',
        prompt: `Who killed ${victim.name} in the ${gameLabel(game.id)}?`,
        options: makeOptions(killer.name, [...killerNames, ...fallbackNames], hashString(`killer-${placement.tributeId}`)),
        answer: killer.name,
        selection: selectionForTribute(victim),
        fact: `${killer.name} killed ${victim.name} in the ${gameLabel(game.id)}.`,
      });
    }
  }

  return questions.filter(
    (question) => question.options.includes(question.answer) && unique(question.options).length === 4,
  );
}

const dailyKindRotation = [
  'Tribute record',
  'Arena placement',
  'District knowledge',
  'Tribute record',
  'Arena kill',
  'Arena placement',
  'Victor record',
  'Tribute age',
  'District knowledge',
  'Arena placement',
  'Tribute record',
  'Arena kill',
  'Arena placement',
  'Victor record',
  'Tribute age',
  'District knowledge',
  'Arena placement',
  'Arena kill',
  'Tribute record',
  'Game history',
];

function dayNumber(key: string): number {
  const [year, month, day] = key.split('-').map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

export function getDailyQuestion(games: GameFile[], districts: District[], date = new Date(), people: Person[] = []): DailyQuestion | null {
  const questions = buildDailyQuestions(games, districts, people);
  if (questions.length === 0) return null;
  const questionsByKind = new Map<string, DailyQuestion[]>();
  for (const question of questions) {
    const group = questionsByKind.get(question.kind) ?? [];
    group.push(question);
    questionsByKind.set(question.kind, group);
  }
  const kinds = [...questionsByKind.keys()].sort();
  const key = dateKey(date);
  const seed = hashString(key);
  const rotationIndex = dayNumber(key) % dailyKindRotation.length;
  const rotatedKind = dailyKindRotation[rotationIndex];
  const kind = questionsByKind.has(rotatedKind) ? rotatedKind : kinds[seed % kinds.length];
  const group = seededShuffle(questionsByKind.get(kind)!, hashString(`daily-kind-${kind}`));
  const cycle = Math.floor(dayNumber(key) / dailyKindRotation.length);
  const occurrence = dailyKindRotation
    .slice(0, rotationIndex + 1)
    .filter((candidate) => candidate === kind).length;
  const occurrencesPerCycle = dailyKindRotation.filter((candidate) => candidate === kind).length;
  const sequence = cycle * occurrencesPerCycle + occurrence - 1;
  return group[sequence % group.length];
}
