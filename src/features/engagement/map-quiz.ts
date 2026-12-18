import type { District } from '../../types/schema';
import { bookFact } from './daily';

export interface MapQuizQuestion {
  districtId: string;
  industry: string;
  prompt: string;
  fact: string;
}

export interface MapQuizState {
  question: MapQuizQuestion;
  chosenId?: string;
}

export function buildMapQuizQuestions(districts: District[]): MapQuizQuestion[] {
  return districts
    .filter((district) => district.id !== 'capitol' && bookFact(district, 'name', 'industry'))
    .map((district) => ({
      districtId: district.id,
      industry: district.industry,
      prompt: `Which district is known for ${district.industry.toLowerCase()}?`,
      fact: `${district.name} is known for ${district.industry.toLowerCase()}.`,
    }));
}

export function chooseMapQuizQuestion(districts: District[], excludeId?: string, random = Math.random): MapQuizQuestion | null {
  const questions = buildMapQuizQuestions(districts).filter((question) => question.districtId !== excludeId);
  if (!questions.length) return null;
  return questions[Math.floor(random() * questions.length)] ?? null;
}
