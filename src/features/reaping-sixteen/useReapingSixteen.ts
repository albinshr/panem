import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { track } from '../../lib/metrics';
import { selectionKey } from '../archive/selection';
import { dateKey as currentDateKey } from '../engagement/date';
import {
  MAX_MISTAKES,
  effectiveStreak,
  evaluateGuess,
  puzzleItems,
  puzzleLost,
  puzzleWon,
  shareResultText,
  streakAfterLoss,
  streakAfterWin,
  type GuessEvaluation,
  type PuzzleDefinition,
  type StreakRecord,
} from './puzzles';

export const REAPING_SIXTEEN_STORAGE_KEY = 'panem-reaping-sixteen-v1';

export type ReapingStatus = 'playing' | 'won' | 'lost';

export interface ReapingDayState {
  date: string;
  puzzleId: string;
  status: ReapingStatus;
  guesses: string[][];
  solvedGroupIds: string[];
  mistakes: number;
}

interface StoredState {
  version: 1;
  streak: number;
  lastSolvedDate: string | null;
  day: ReapingDayState | null;
}

const emptyStoredState: StoredState = {
  version: 1,
  streak: 0,
  lastSolvedDate: null,
  day: null,
};

function freshDay(date: string, puzzle: PuzzleDefinition): ReapingDayState {
  return {
    date,
    puzzleId: puzzle.id,
    status: 'playing',
    guesses: [],
    solvedGroupIds: [],
    mistakes: 0,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function cleanGuess(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length !== 4) return null;
  const keys = value.filter((key): key is string => typeof key === 'string' && key.length > 0);
  return keys.length === 4 && new Set(keys).size === 4 ? keys : null;
}

function cleanStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0))];
}

function cleanDay(value: unknown): ReapingDayState | null {
  const record = asRecord(value);
  if (!record) return null;
  if (typeof record.date !== 'string' || typeof record.puzzleId !== 'string') return null;
  const status = record.status === 'won' || record.status === 'lost' ? record.status : 'playing';
  const mistakes = typeof record.mistakes === 'number' && Number.isFinite(record.mistakes)
    ? Math.min(MAX_MISTAKES, Math.max(0, Math.floor(record.mistakes)))
    : 0;
  return {
    date: record.date,
    puzzleId: record.puzzleId,
    status,
    guesses: Array.isArray(record.guesses) ? record.guesses.flatMap((guess) => {
      const cleaned = cleanGuess(guess);
      return cleaned ? [cleaned] : [];
    }) : [],
    solvedGroupIds: cleanStringList(record.solvedGroupIds),
    mistakes,
  };
}

function cleanStoredState(value: unknown): StoredState {
  const record = asRecord(value);
  if (!record) return emptyStoredState;
  return {
    version: 1,
    streak: typeof record.streak === 'number' && Number.isFinite(record.streak)
      ? Math.max(0, Math.floor(record.streak))
      : 0,
    lastSolvedDate: typeof record.lastSolvedDate === 'string' ? record.lastSolvedDate : null,
    day: cleanDay(record.day),
  };
}

function loadStoredState(): StoredState {
  if (typeof window === 'undefined') return emptyStoredState;
  try {
    const raw = window.localStorage.getItem(REAPING_SIXTEEN_STORAGE_KEY);
    return raw ? cleanStoredState(JSON.parse(raw)) : emptyStoredState;
  } catch {
    return emptyStoredState;
  }
}

function normalizeDay(day: ReapingDayState, puzzle: PuzzleDefinition): ReapingDayState {
  const validKeys = new Set(puzzleItems(puzzle).map((item) => selectionKey(item.selection)));
  const validGroups = new Set(puzzle.groups.map((puzzleGroup) => puzzleGroup.id));
  const guesses = day.guesses.filter((guess) => guess.every((key) => validKeys.has(key)));
  const solvedGroupIds = day.solvedGroupIds.filter((groupId) => validGroups.has(groupId));
  const mistakes = Math.min(MAX_MISTAKES, Math.max(0, Math.floor(day.mistakes)));
  const status: ReapingStatus = puzzleWon(puzzle, solvedGroupIds)
    ? 'won'
    : puzzleLost(mistakes)
      ? 'lost'
      : 'playing';
  return { ...day, guesses, solvedGroupIds, mistakes, status };
}

function sameKeySet(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((key) => second.includes(key));
}

function applyGuessToStored(
  current: StoredState,
  puzzle: PuzzleDefinition,
  todayKey: string,
  keys: readonly string[],
  evaluation: GuessEvaluation,
): StoredState {
  const base = current.day?.date === todayKey && current.day.puzzleId === puzzle.id
    ? normalizeDay(current.day, puzzle)
    : freshDay(todayKey, puzzle);
  if (base.status !== 'playing') return current;
  if (base.guesses.some((guess) => sameKeySet(guess, keys))) return current;

  const solvedGroupIds = evaluation.kind === 'correct' && !base.solvedGroupIds.includes(evaluation.group.id)
    ? [...base.solvedGroupIds, evaluation.group.id]
    : base.solvedGroupIds;
  const mistakes = evaluation.kind === 'wrong' ? Math.min(MAX_MISTAKES, base.mistakes + 1) : base.mistakes;
  const status: ReapingStatus = puzzleWon(puzzle, solvedGroupIds)
    ? 'won'
    : puzzleLost(mistakes)
      ? 'lost'
      : 'playing';
  const day: ReapingDayState = {
    ...base,
    status,
    guesses: [...base.guesses, [...keys]],
    solvedGroupIds,
    mistakes,
  };

  let streakRecord: StreakRecord = {
    streak: current.streak,
    lastSolvedDate: current.lastSolvedDate,
  };
  if (status === 'won') streakRecord = streakAfterWin(streakRecord, todayKey);
  if (status === 'lost') streakRecord = streakAfterLoss(streakRecord);

  return {
    ...current,
    streak: streakRecord.streak,
    lastSolvedDate: streakRecord.lastSolvedDate,
    day,
  };
}

export function useReapingSixteen(puzzle: PuzzleDefinition | null, todayKey = currentDateKey()) {
  const [stored, setStored] = useState<StoredState>(emptyStoredState);
  const [loaded, setLoaded] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const trackedEventsRef = useRef(new Set<string>());

  useEffect(() => {
    setStored(loadStoredState());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(REAPING_SIXTEEN_STORAGE_KEY, JSON.stringify(stored));
    } catch {
      return;
    }
  }, [stored, loaded]);

  const day = useMemo(() => {
    if (!puzzle) return null;
    return stored.day?.date === todayKey && stored.day.puzzleId === puzzle.id
      ? normalizeDay(stored.day, puzzle)
      : freshDay(todayKey, puzzle);
  }, [puzzle, stored.day, todayKey]);

  useEffect(() => {
    setSelectedKeys([]);
    setNotice('');
  }, [puzzle?.id, todayKey]);

  const validKeys = useMemo(
    () => new Set(puzzle ? puzzleItems(puzzle).map((item) => selectionKey(item.selection)) : []),
    [puzzle],
  );

  const streak = effectiveStreak(
    { streak: stored.streak, lastSolvedDate: stored.lastSolvedDate },
    todayKey,
  );

  const toggleTile = useCallback((key: string) => {
    if (!puzzle || !day || !loaded || day.status !== 'playing' || !validKeys.has(key)) return;
    if (selectedKeys.includes(key)) {
      setSelectedKeys((current) => current.filter((selected) => selected !== key));
      setNotice('');
      return;
    }
    if (selectedKeys.length >= 4) {
      setNotice('Only four tiles can be selected.');
      return;
    }
    setSelectedKeys((current) => [...current, key]);
    setNotice('');
  }, [puzzle, day, loaded, validKeys, selectedKeys]);

  const clearSelection = useCallback(() => {
    setSelectedKeys([]);
    setNotice('');
  }, []);

  const submitGuess = useCallback(() => {
    if (!puzzle || !day || !loaded || day.status !== 'playing') return;
    const evaluation = evaluateGuess(puzzle, selectedKeys);
    if (evaluation.kind === 'incomplete') {
      setNotice('Choose four tiles before submitting.');
      return;
    }
    if (day.guesses.some((guess) => sameKeySet(guess, selectedKeys))) {
      setNotice('That exact set was already tried.');
      return;
    }

    const firstGuess = day.guesses.length === 0;
    const solvedNow = evaluation.kind === 'correct' && puzzleWon(puzzle, [...day.solvedGroupIds, evaluation.group.id]);
    setStored((current) => applyGuessToStored(current, puzzle, todayKey, selectedKeys, evaluation));
    setSelectedKeys([]);

    const trackOnce = (event: 'reaping_started' | 'reaping_solved') => {
      const key = `${event}:${todayKey}:${puzzle.id}`;
      if (trackedEventsRef.current.has(key)) return;
      trackedEventsRef.current.add(key);
      track(event);
    };
    if (firstGuess) trackOnce('reaping_started');
    if (solvedNow) trackOnce('reaping_solved');

    if (evaluation.kind === 'correct') {
      const solvedCount = day.solvedGroupIds.length + 1;
      setNotice(solvedCount === puzzle.groups.length ? 'Puzzle solved.' : `Group found: ${evaluation.group.label}.`);
      return;
    }

    const remaining = Math.max(0, MAX_MISTAKES - day.mistakes - 1);
    setNotice(remaining === 0
      ? 'Those four do not form a group. No torches left.'
      : `Those four do not form a group. ${remaining} ${remaining === 1 ? 'torch' : 'torches'} left.`);
  }, [puzzle, day, loaded, selectedKeys, todayKey]);

  const shareText = useMemo(() => {
    if (!puzzle || !day) return null;
    return shareResultText({
      puzzle,
      dateKey: todayKey,
      guesses: day.guesses,
      status: day.status,
      mistakes: day.mistakes,
      streak,
    });
  }, [puzzle, day, todayKey, streak]);

  return {
    loaded,
    dateKey: todayKey,
    status: day?.status ?? ('playing' as ReapingStatus),
    guesses: day?.guesses ?? [],
    solvedGroupIds: day?.solvedGroupIds ?? [],
    mistakes: day?.mistakes ?? 0,
    mistakesRemaining: MAX_MISTAKES - (day?.mistakes ?? 0),
    selectedKeys,
    streak,
    notice,
    shareText,
    toggleTile,
    clearSelection,
    submitGuess,
  };
}
