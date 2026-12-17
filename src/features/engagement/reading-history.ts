import { useCallback, useEffect, useState } from 'react';
import { selectionFromKey, selectionKey, type ArchiveSelection } from '../archive/selection';

export const READING_HISTORY_STORAGE_KEY = 'panem-reading-history-v1';
export const READING_HISTORY_LIMIT = 8;

export interface ReadingHistoryEntry {
  key: string;
  openedAt: number;
}

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export function normalizeReadingHistory(value: unknown, limit = READING_HISTORY_LIMIT): ReadingHistoryEntry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((entry): ReadingHistoryEntry[] => {
    if (typeof entry !== 'object' || entry === null) return [];
    const candidate = entry as Partial<ReadingHistoryEntry>;
    if (typeof candidate.key !== 'string' || !selectionFromKey(candidate.key)) return [];
    if (typeof candidate.openedAt !== 'number' || !Number.isFinite(candidate.openedAt) || candidate.openedAt <= 0) return [];
    return [{ key: candidate.key, openedAt: candidate.openedAt }];
  }).sort((a, b) => b.openedAt - a.openedAt)
    .filter((entry) => {
      if (seen.has(entry.key)) return false;
      seen.add(entry.key);
      return true;
    })
    .slice(0, limit);
}

export function addReadingHistoryEntry(
  entries: readonly ReadingHistoryEntry[],
  selection: ArchiveSelection,
  openedAt = Date.now(),
  limit = READING_HISTORY_LIMIT,
): ReadingHistoryEntry[] {
  const key = selectionKey(selection);
  return normalizeReadingHistory([
    { key, openedAt },
    ...entries.filter((entry) => entry.key !== key),
  ], limit);
}

export function loadReadingHistory(storage: StorageLike): ReadingHistoryEntry[] {
  try {
    return normalizeReadingHistory(JSON.parse(storage.getItem(READING_HISTORY_STORAGE_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

export function saveReadingHistory(entries: readonly ReadingHistoryEntry[], storage: StorageLike): boolean {
  try {
    storage.setItem(READING_HISTORY_STORAGE_KEY, JSON.stringify(normalizeReadingHistory([...entries])));
    return true;
  } catch {
    return false;
  }
}

export function useReadingHistory() {
  // Start empty so server and first client render match; load storage after mount.
  const [entries, setEntries] = useState<ReadingHistoryEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setEntries(loadReadingHistory(window.localStorage));
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) saveReadingHistory(entries, window.localStorage);
  }, [entries, loaded]);

  const markOpened = useCallback((selection: ArchiveSelection) => {
    setEntries((current) => addReadingHistoryEntry(current, selection));
  }, []);

  const clearHistory = useCallback(() => {
    setEntries([]);
  }, []);

  return { entries, markOpened, clearHistory };
}
