import { useCallback, useEffect, useState } from 'react';
import { SPONSOR_GIFTS, type ArenaEvent, type ArenaSimulation, type SponsorGift } from './engine';

export const SPONSOR_STORAGE_KEY = 'panem-daily-arena-v1';
const STARTER_CREDITS = 3;

export interface StoredArenaAttempt {
  dateKey: string;
  year: number;
  chosenTributeId: string;
  chosenTributeName: string;
  gift: SponsorGift;
  cost: number;
  simulation: ArenaSimulation;
  revealedCount: number;
  startedAt: string;
}

export type NewSponsorAttempt = Omit<StoredArenaAttempt, 'revealedCount' | 'startedAt'>;
export type StartAttemptResult =
  | 'started'
  | 'already-started'
  | 'insufficient-credits'
  | 'invalid-attempt'
  | 'storage-unavailable';

interface SponsorStorage {
  spentCredits: number;
  dailyAttempt: StoredArenaAttempt | null;
}

const emptyStorage: SponsorStorage = {
  spentCredits: 0,
  dailyAttempt: null,
};

const giftIds = new Set<string>(SPONSOR_GIFTS.map((gift) => gift.id));

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSponsorGift(value: unknown): value is SponsorGift {
  return typeof value === 'string' && giftIds.has(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isArenaEvent(value: unknown): value is ArenaEvent {
  if (!isObject(value)) return false;
  const event = value as Partial<ArenaEvent>;
  return typeof event.id === 'string'
    && typeof event.day === 'number'
    && (event.phase === 'bloodbath' || event.phase === 'day' || event.phase === 'night' || event.phase === 'finale')
    && typeof event.text === 'string'
    && isStringArray(event.actorIds)
    && isStringArray(event.deathIds)
    && (event.giftUsed === undefined || isSponsorGift(event.giftUsed));
}

function isSimulation(value: unknown): value is ArenaSimulation {
  if (!isObject(value)) return false;
  const simulation = value as Partial<ArenaSimulation>;
  return typeof simulation.seed === 'string'
    && typeof simulation.year === 'number'
    && (simulation.arena === null || typeof simulation.arena === 'string')
    && typeof simulation.chosenTributeId === 'string'
    && isSponsorGift(simulation.gift)
    && typeof simulation.winnerId === 'string'
    && typeof simulation.winnerName === 'string'
    && typeof simulation.chosenPlacement === 'number'
    && isStringArray(simulation.writtenVictorIds)
    && isStringArray(simulation.writtenVictorNames)
    && typeof simulation.writtenVictorMatched === 'boolean'
    && Array.isArray(simulation.events)
    && simulation.events.every(isArenaEvent)
    && Array.isArray(simulation.placements);
}

function isStoredAttempt(value: unknown): value is StoredArenaAttempt {
  if (!isObject(value)) return false;
  const attempt = value as Partial<StoredArenaAttempt>;
  return typeof attempt.dateKey === 'string'
    && typeof attempt.year === 'number'
    && typeof attempt.chosenTributeId === 'string'
    && typeof attempt.chosenTributeName === 'string'
    && isSponsorGift(attempt.gift)
    && typeof attempt.cost === 'number'
    && Number.isFinite(attempt.cost)
    && attempt.cost >= 0
    && typeof attempt.startedAt === 'string'
    && typeof attempt.revealedCount === 'number'
    && Number.isInteger(attempt.revealedCount)
    && attempt.revealedCount >= 0
    && isSimulation(attempt.simulation);
}

function readStorage(): SponsorStorage {
  try {
    const raw = window.localStorage.getItem(SPONSOR_STORAGE_KEY);
    if (!raw) return emptyStorage;
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed)) return emptyStorage;
    const record = parsed as Partial<SponsorStorage>;
    return {
      spentCredits: typeof record.spentCredits === 'number' && Number.isFinite(record.spentCredits) && record.spentCredits >= 0
        ? Math.floor(record.spentCredits)
        : 0,
      dailyAttempt: isStoredAttempt(record.dailyAttempt) ? record.dailyAttempt : null,
    };
  } catch {
    return emptyStorage;
  }
}

function writeStorage(value: SponsorStorage): void {
  window.localStorage.setItem(SPONSOR_STORAGE_KEY, JSON.stringify(value));
}

/**
 * Local sponsor economy for the daily arena. Credits are derived from the
 * archive passport count; only spending and the active daily attempt persist here.
 */
export function useSponsor(visitedCount: number) {
  const [state, setState] = useState<SponsorStorage>(emptyStorage);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = () => setState(readStorage());
    load();
    setLoaded(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === SPONSOR_STORAGE_KEY) load();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const openedRecords = Number.isFinite(visitedCount) ? Math.max(0, Math.floor(visitedCount)) : 0;
  const earnedCredits = STARTER_CREDITS + openedRecords;
  const balance = Math.max(0, earnedCredits - state.spentCredits);

  const startAttempt = useCallback((input: NewSponsorAttempt): StartAttemptResult => {
    if (!Number.isFinite(input.cost) || input.cost < 0 || !isSimulation(input.simulation)) return 'invalid-attempt';

    // Read at click time so a completed attempt in another tab is seen before spending.
    const current = readStorage();
    setState(current);
    const available = Math.max(0, earnedCredits - current.spentCredits);
    if (current.dailyAttempt?.dateKey === input.dateKey) return 'already-started';
    if (input.cost > available) return 'insufficient-credits';

    const eventCount = input.simulation.events.length;
    const next: SponsorStorage = {
      spentCredits: current.spentCredits + input.cost,
      dailyAttempt: {
        ...input,
        revealedCount: eventCount > 0 ? 1 : 0,
        startedAt: new Date().toISOString(),
      },
    };

    try {
      writeStorage(next);
    } catch {
      return 'storage-unavailable';
    }
    setState(next);
    return 'started';
  }, [earnedCredits]);

  const saveRevealedCount = useCallback((attemptDateKey: string, count: number) => {
    const current = readStorage();
    if (!current.dailyAttempt || current.dailyAttempt.dateKey !== attemptDateKey) return;
    const eventCount = current.dailyAttempt.simulation.events.length;
    const next: SponsorStorage = {
      ...current,
      dailyAttempt: {
        ...current.dailyAttempt,
        revealedCount: Math.max(current.dailyAttempt.revealedCount, Math.min(eventCount, Math.floor(count))),
      },
    };
    try {
      writeStorage(next);
      setState(next);
    } catch {
      // Reveal progress is a convenience. Losing it never blocks the attempt itself.
    }
  }, []);

  return {
    loaded,
    balance,
    earnedCredits,
    spentCredits: state.spentCredits,
    dailyAttempt: state.dailyAttempt,
    startAttempt,
    saveRevealedCount,
  };
}
