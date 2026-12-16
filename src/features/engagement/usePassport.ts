import { useCallback, useEffect, useState } from 'react';
import { selectionKey, type ArchiveSelection } from '../archive/selection';
import { dateKey, previousDateKey } from './date';

const STORAGE_KEY = 'panem-archive-passport-v1';

export interface DailyState {
  date: string | null;
  streak: number;
  totalAnswered: number;
  totalCorrect: number;
  lastCorrect: boolean | null;
  lastAnswer: string | null;
}

export interface PassportState {
  visited: string[];
  daily: DailyState;
}

const emptyPassport: PassportState = {
  visited: [],
  daily: {
    date: null,
    streak: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    lastCorrect: null,
    lastAnswer: null,
  },
};

function loadPassport(): PassportState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyPassport;
    const parsed = JSON.parse(raw) as Partial<PassportState>;
    return {
      visited: Array.isArray(parsed.visited) ? parsed.visited.filter((v) => typeof v === 'string') : [],
      daily: { ...emptyPassport.daily, ...(parsed.daily ?? {}) },
    };
  } catch {
    return emptyPassport;
  }
}

export function usePassport() {
  // Start empty so server and first client render match; load storage after mount.
  const [passport, setPassport] = useState<PassportState>(emptyPassport);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setPassport(loadPassport());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(passport));
    } catch {
      return;
    }
  }, [passport, loaded]);

  const markVisited = useCallback((selection: ArchiveSelection) => {
    const key = selectionKey(selection);
    setPassport((current) => {
      if (current.visited.includes(key)) return current;
      return { ...current, visited: [...current.visited, key] };
    });
  }, []);

  const answerDaily = useCallback((correct: boolean, answer: string) => {
    setPassport((current) => {
      const today = dateKey();
      if (current.daily.date === today) return current;
      const streak = current.daily.date === previousDateKey(today) ? current.daily.streak + 1 : 1;
      return {
        ...current,
        daily: {
          date: today,
          streak,
          totalAnswered: current.daily.totalAnswered + 1,
          totalCorrect: current.daily.totalCorrect + (correct ? 1 : 0),
          lastCorrect: correct,
          lastAnswer: answer,
        },
      };
    });
  }, []);

  return { passport, markVisited, answerDaily };
}
