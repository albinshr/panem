import type { District, GameFile } from '../../types/schema';
import { ordinal, gameLabel } from '../archive/format';
import { selectionForTribute, tributeById } from '../archive/derive';
import type { ArchiveSelection } from '../archive/selection';
import { dateKey } from './date';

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

export function buildDailyQuestions(games: GameFile[], districts: District[]): DailyQuestion[] {
  const questions: DailyQuestion[] = [];
  const districtById = new Map(districts.map((district) => [district.id, district]));
  const districtNames = districts
    .filter((district) => district.id !== 'capitol')
    .map((district) => district.name);

  for (const district of districts) {
    if (district.id === 'capitol') continue;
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
      if (!isDistinctTributeName(tribute.name)) continue;
      const district = districtById.get(tribute.districtId);
      if (!district) continue;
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

      const placement = game.placements.find((candidate) => candidate.tributeId === tribute.id);
      if (placement && !(placement.uncertain ?? []).includes('place')) {
        const places = unique(game.placements.map((candidate) => ordinal(candidate.place)));
        const answer = ordinal(placement.place);
        questions.push({
          id: `tribute-place-${tribute.id}`,
          kind: 'Arena record',
          prompt: `Where did ${tribute.name} place in the ${gameLabel(game.id)}?`,
          options: makeOptions(answer, places, hashString(`tribute-place-${tribute.id}`)),
          answer,
          selection: selectionForTribute(tribute),
          fact: `${tribute.name} placed ${answer} in the ${gameLabel(game.id)}.`,
        });
      }
    }

    const killerNames = unique(
      game.placements
        .filter((placement) => placement.killedBy && !(placement.uncertain ?? []).includes('killedBy'))
        .map((placement) => {
          const killer = tributeById(game, placement.killedBy!);
          return killer && isDistinctTributeName(killer.name) ? killer.name : '';
        })
        .filter(Boolean),
    );
    const fallbackNames = game.tributes
      .filter((tribute) => isDistinctTributeName(tribute.name))
      .map((tribute) => tribute.name);

    for (const placement of game.placements) {
      if (!placement.killedBy || (placement.uncertain ?? []).includes('killedBy')) continue;
      const victim = tributeById(game, placement.tributeId);
      const killer = tributeById(game, placement.killedBy);
      if (!victim || !killer) continue;
      if (!isDistinctTributeName(victim.name) || !isDistinctTributeName(killer.name)) continue;
      questions.push({
        id: `killer-${placement.tributeId}`,
        kind: 'Arena record',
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

export function getDailyQuestion(games: GameFile[], districts: District[], date = new Date()): DailyQuestion | null {
  const questions = buildDailyQuestions(games, districts);
  if (questions.length === 0) return null;
  return questions[hashString(dateKey(date)) % questions.length];
}
