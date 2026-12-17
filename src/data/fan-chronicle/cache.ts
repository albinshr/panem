import type { FanChronicle } from './schema';

const fanCache = new Map<number, FanChronicle>();
const fanListeners = new Map<number, Set<() => void>>();

export function subscribeFanChronicle(year: number, notify: () => void): () => void {
  const listeners = fanListeners.get(year) ?? new Set<() => void>();
  listeners.add(notify); fanListeners.set(year, listeners);
  return () => { listeners.delete(notify); if (!listeners.size) fanListeners.delete(year); };
}

export const getCachedFanChronicle = (year: number): FanChronicle | undefined => fanCache.get(year);

// Sources are validated at build time. Refuse a stale HTML seed or asset from
// a different edition before it can become the current year's roster.
export function primeFanChronicle(year: number, record: FanChronicle): FanChronicle {
  if (!record || record.year !== year || record.id !== `fan-game-${String(year).padStart(3, '0')}` || !Array.isArray(record.roster)) {
    throw new Error(`Fan account does not match Games ${year}`);
  }
  fanCache.set(year, record);
  fanListeners.get(year)?.forEach(notify => notify());
  return record;
}
