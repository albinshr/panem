import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Breadcrumbs from '../../components/Breadcrumbs';
import PlayerMark from '../../components/PlayerMark';
import RecordLink from '../../components/RecordLink';
import { getFanChronicle } from '../../data/api';
import { fanTributeYearFromId } from '../../data/fan-chronicle/ids';
import type { FanChronicle } from '../../data/fan-chronicle/schema';
import { track } from '../../lib/metrics';
import { gameLabel, ordinal } from '../archive/format';
import type { ArchiveSelection } from '../archive/selection';
import { FanCredit } from '../fan-chronicle/FanChroniclePanel';
import { dateKey } from '../engagement/date';
import {
  ARENA_DISCLAIMER,
  SPONSOR_GIFTS,
  canSimulateFanEdition,
  dailyArenaEdition,
  simulateArena,
  type ArenaEvent,
  type ArenaSimulation,
  type SponsorGift,
} from './engine';
import { useSponsor, type StoredArenaAttempt } from './useSponsor';

export interface Props {
  fanCanonEnabled: boolean;
  visitedCount: number;
  onEnableFanCanon: () => void;
  onOpen: (selection: ArchiveSelection) => void;
  onClose?: () => void;
}

type FanIndexRow = [name: string, year: number, district: number | null, victor: 0 | 1, id?: string];
type FanTribute = FanChronicle['roster'][number];

type FanIndexState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; rows: FanIndexRow[] }
  | { status: 'error' };

type ChronicleState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; entry: FanChronicle }
  | { status: 'missing' }
  | { status: 'error' };

const phaseLabels: Record<ArenaEvent['phase'], string> = {
  bloodbath: 'Bloodbath',
  day: 'Day',
  night: 'Night',
  finale: 'Finale',
};

function creditText(count: number): string {
  return `${count} ${count === 1 ? 'credit' : 'credits'}`;
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function giftLabel(id: SponsorGift): string {
  return SPONSOR_GIFTS.find((gift) => gift.id === id)?.label ?? id;
}

function EditionSummary({ year, arena }: { year: number; arena: string | null }) {
  return (
    <section className="arena-card arena-edition" aria-labelledby="arena-edition-heading">
      <div className="arena-topline">
        <span>Generated what-if</span>
        <span>Year {year}</span>
      </div>
      <div className="arena-title-row">
        <h2 id="arena-edition-heading">{gameLabel(year)}</h2>
        <span className="arena-fan-label">Fan canon</span>
      </div>
      <p className="arena-hint"><span>Arena hint:</span> {arena ?? 'No arena description is recorded.'}</p>
      <p className="arena-disclaimer">{ARENA_DISCLAIMER}</p>
    </section>
  );
}

function CreditSummary({ balance }: { balance: number }) {
  return (
    <section className="arena-card arena-credits" aria-labelledby="arena-credits-heading">
      <div className="arena-credit-row">
        <h2 id="arena-credits-heading">Sponsor credits</h2>
        <strong>{balance}</strong>
      </div>
      <p>3 starter credits plus 1 for each newly opened archive record. Credits and attempts stay in this browser.</p>
    </section>
  );
}

function SourceNotes({ entry }: { entry: FanChronicle }) {
  return (
    <div className="arena-source-notes">
      <FanCredit entry={entry} />
      <p>The portraits are AI interpretations, not sourced likenesses.</p>
    </div>
  );
}

export default function ArenaPanel({
  fanCanonEnabled,
  visitedCount,
  onEnableFanCanon,
  onOpen,
  onClose,
}: Props) {
  const sponsor = useSponsor(visitedCount);
  const [today, setToday] = useState<string | null>(null);
  const [fanLoadReady, setFanLoadReady] = useState(false);
  const [fanIndex, setFanIndex] = useState<FanIndexState>({ status: 'idle' });
  const [fanIndexAttempt, setFanIndexAttempt] = useState(0);
  const [chronicle, setChronicle] = useState<ChronicleState>({ status: 'idle' });
  const [chronicleAttempt, setChronicleAttempt] = useState(0);
  const [pickedTributeId, setPickedTributeId] = useState<string | null>(null);
  const [pickedGift, setPickedGift] = useState<SponsorGift | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [revealedCount, setRevealedCount] = useState(0);
  const [enteringEventId, setEnteringEventId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const replayHeadingRef = useRef<HTMLHeadingElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const focusReplayRef = useRef(false);
  const focusResultRef = useRef(false);
  const copyTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const refresh = () => setToday(dateKey());
    const schedule = () => {
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(() => {
        refresh();
        schedule();
      }, midnight.getTime() - now.getTime() + 50);
    };
    refresh();
    schedule();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  // The fan-canon preference is restored from storage in a parent effect. Wait
  // one client render so a stored "off" preference cannot slip past this lazy import.
  useEffect(() => {
    setFanLoadReady(true);
  }, []);

  useEffect(() => {
    if (!fanCanonEnabled || !fanLoadReady) {
      setFanIndex({ status: 'idle' });
      return;
    }
    let current = true;
    setFanIndex({ status: 'loading' });
    import('virtual:fan-search-index').then((module) => {
      if (current) setFanIndex({ status: 'ready', rows: module.default });
    }).catch(() => {
      if (current) setFanIndex({ status: 'error' });
    });
    return () => { current = false; };
  }, [fanCanonEnabled, fanIndexAttempt, fanLoadReady]);

  const candidateYears = useMemo(() => {
    if (fanIndex.status !== 'ready') return [];
    const counts = new Map<number, number>();
    for (const row of fanIndex.rows) {
      const year = row[1];
      if (!Number.isInteger(year)) continue;
      counts.set(year, (counts.get(year) ?? 0) + 1);
    }
    return [...counts.entries()]
      .filter(([, count]) => count >= 8)
      .map(([year]) => year)
      .sort((a, b) => a - b);
  }, [fanIndex]);

  const dailyAttempt = today !== null && sponsor.dailyAttempt?.dateKey === today ? sponsor.dailyAttempt : null;

  const editionYear = useMemo(() => {
    if (!today || candidateYears.length === 0) return null;
    return dailyArenaEdition(today, candidateYears);
  }, [candidateYears, today]);

  const activeYear = dailyAttempt?.year ?? editionYear;

  useEffect(() => {
    if (!fanCanonEnabled || activeYear == null) {
      setChronicle({ status: 'idle' });
      return;
    }
    let current = true;
    setChronicle({ status: 'loading' });
    getFanChronicle(activeYear).then((entry) => {
      if (!current) return;
      setChronicle(entry ? { status: 'ready', entry } : { status: 'missing' });
    }).catch(() => {
      if (current) setChronicle({ status: 'error' });
    });
    return () => { current = false; };
  }, [activeYear, chronicleAttempt, fanCanonEnabled]);

  const entry = chronicle.status === 'ready' ? chronicle.entry : null;

  const tributeGroups = useMemo(() => {
    if (!entry) return [] as { district: number; tributes: FanTribute[] }[];
    const groups = new Map<number, FanTribute[]>();
    for (const tribute of entry.roster) {
      groups.set(tribute.district, [...(groups.get(tribute.district) ?? []), tribute]);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a - b)
      .map(([district, tributes]) => ({ district, tributes }));
  }, [entry]);

  const simulatable = useMemo(() => entry !== null && canSimulateFanEdition(entry), [entry]);
  const simulation = dailyAttempt?.simulation ?? null;
  const totalEvents = simulation?.events.length ?? 0;
  const complete = simulation !== null && revealedCount >= totalEvents;
  const visibleEvents = simulation ? simulation.events.slice(0, revealedCount) : [];

  useEffect(() => {
    setPickedTributeId(null);
    setPickedGift(null);
    setStartError(null);
    setCopied(false);
  }, [activeYear, today]);

  useEffect(() => {
    if (!dailyAttempt) {
      setRevealedCount(0);
      return;
    }
    const count = dailyAttempt.simulation.events.length;
    setRevealedCount(count === 0 ? 0 : Math.max(1, Math.min(count, dailyAttempt.revealedCount)));
  }, [dailyAttempt?.dateKey, dailyAttempt?.year, dailyAttempt?.chosenTributeId]);

  useEffect(() => {
    if (!enteringEventId) return;
    const frame = window.requestAnimationFrame(() => setEnteringEventId(null));
    return () => window.cancelAnimationFrame(frame);
  }, [enteringEventId]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [revealedCount]);

  useEffect(() => {
    if (!simulation || !focusReplayRef.current) return;
    focusReplayRef.current = false;
    replayHeadingRef.current?.focus({ preventScroll: true });
    replayHeadingRef.current?.scrollIntoView({ block: 'nearest' });
  }, [simulation]);

  useEffect(() => {
    if (!complete || !focusResultRef.current) return;
    focusResultRef.current = false;
    resultHeadingRef.current?.focus({ preventScroll: true });
    resultHeadingRef.current?.scrollIntoView({ block: 'nearest' });
  }, [complete]);

  useEffect(() => () => {
    if (copyTimeoutRef.current !== null) window.clearTimeout(copyTimeoutRef.current);
  }, []);

  const chooseTribute = (id: string) => {
    if (dailyAttempt) return;
    if (id !== pickedTributeId) track('arena_pick');
    setPickedTributeId(id);
  };

  const pickedTribute = entry?.roster.find((tribute) => tribute.id === pickedTributeId) ?? null;
  const chosenGift = SPONSOR_GIFTS.find((gift) => gift.id === pickedGift) ?? null;

  const startArena = () => {
    if (!today || !entry || !pickedTribute || !chosenGift || dailyAttempt || !simulatable) return;
    setStartError(null);

    let nextSimulation: ArenaSimulation;
    try {
      nextSimulation = simulateArena(entry, {
        dateKey: today,
        chosenTributeId: pickedTribute.id,
        gift: chosenGift.id,
      });
    } catch {
      setStartError('The what-if could not start. No credits were spent.');
      return;
    }

    const result = sponsor.startAttempt({
      dateKey: today,
      year: entry.year,
      chosenTributeId: pickedTribute.id,
      chosenTributeName: pickedTribute.name,
      gift: chosenGift.id,
      cost: chosenGift.cost,
      simulation: nextSimulation,
    });

    if (result === 'started') {
      track('arena_started');
      focusReplayRef.current = true;
      setRevealedCount(nextSimulation.events.length > 0 ? 1 : 0);
      if (nextSimulation.events.length === 0) {
        focusResultRef.current = true;
        track('arena_finished');
      }
      return;
    }

    if (result === 'insufficient-credits') setStartError('Not enough sponsor credits for that gift. No credits were spent.');
    else if (result === 'already-started') setStartError('Today’s arena attempt is already locked.');
    else if (result === 'storage-unavailable') setStartError('This browser could not save the attempt. No credits were spent.');
    else setStartError('The what-if could not start. No credits were spent.');
  };

  const revealNext = () => {
    if (!today || !simulation || complete) return;
    const nextCount = Math.min(totalEvents, revealedCount + 1);
    const nextEvent = simulation.events[nextCount - 1];
    if (nextEvent) setEnteringEventId(nextEvent.id);
    setRevealedCount(nextCount);
    sponsor.saveRevealedCount(today, nextCount);
    if (nextCount >= totalEvents) {
      focusResultRef.current = true;
      track('arena_finished');
    }
  };

  const skipToResult = () => {
    if (!today || !simulation || complete) return;
    setRevealedCount(totalEvents);
    sponsor.saveRevealedCount(today, totalEvents);
    focusResultRef.current = true;
    track('arena_finished');
  };

  const openAfterComplete = useCallback((selection: ArchiveSelection) => {
    track('record_open_after_arena');
    onOpen(selection);
  }, [onOpen]);

  const copyResult = async () => {
    if (!today || !dailyAttempt || !simulation || typeof navigator === 'undefined' || !('clipboard' in navigator)) return;
    const writtenVictorSurvived = simulation.writtenVictorMatched || simulation.writtenVictorIds.includes(simulation.winnerId);
    const victorLine = simulation.writtenVictorNames.length === 0
      ? 'Written fan victor: none on file'
      : `Written fan victor: ${writtenVictorSurvived ? 'survived' : 'did not survive'}`;
    const text = [
      `Panem daily arena, ${today} (generated fan what-if, not canon)`,
      gameLabel(simulation.year),
      `Winner: ${simulation.winnerName}`,
      `${dailyAttempt.chosenTributeName}: ${ordinal(simulation.chosenPlacement)} place`,
      victorLine,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      track('arena_share_copy');
      if (copyTimeoutRef.current !== null) window.clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimeoutRef.current = null;
      }, 1600);
    } catch {
      setCopied(false);
    }
  };

  const renderAttempt = (attempt: StoredArenaAttempt, result: ArenaSimulation) => {
    const writtenVictorSurvived = result.writtenVictorMatched || result.writtenVictorIds.includes(result.winnerId);
    const writtenVictorNames = joinNames(result.writtenVictorNames);
    const writtenVictorText = result.writtenVictorNames.length === 0
      ? 'No written fan victor is on file for this edition.'
      : writtenVictorSurvived
        ? `Yes — ${result.winnerName} survived this what-if.`
        : `No — ${writtenVictorNames} did not survive this what-if.`;
    const winnerSelection = fanTributeYearFromId(result.winnerId) != null
      ? { type: 'fan-tribute' as const, id: result.winnerId }
      : null;

    return (
      <>
        <EditionSummary year={result.year} arena={result.arena} />
        {entry && <SourceNotes entry={entry} />}
        <CreditSummary balance={sponsor.balance} />

        <section className="arena-card arena-locked" aria-labelledby="arena-locked-heading">
          <h2 id="arena-locked-heading">Locked picks</h2>
          <dl className="arena-facts">
            <div>
              <dt>Tribute</dt>
              <dd>{attempt.chosenTributeName}</dd>
            </div>
            <div>
              <dt>Gift</dt>
              <dd>{giftLabel(attempt.gift)} · {creditText(attempt.cost)}</dd>
            </div>
          </dl>
        </section>

        <section className="arena-replay" aria-labelledby="arena-replay-heading">
          <div className="arena-replay-head">
            <h2 id="arena-replay-heading" tabIndex={-1} ref={replayHeadingRef}>Arena log</h2>
            <span>{Math.min(revealedCount, totalEvents)} of {totalEvents} events</span>
          </div>
          <div className="arena-log-live" ref={logRef} tabIndex={0} role="region" aria-labelledby="arena-replay-heading" aria-live="polite" aria-atomic="false">
            {visibleEvents.length > 0 ? (
              <ol className="arena-events">
                {visibleEvents.map((event) => (
                  <li className={`arena-event${event.id === enteringEventId ? ' is-entering' : ''}`} key={event.id}>
                    <div className="arena-event-meta">
                      <span>Day {event.day}</span>
                      <span>{phaseLabels[event.phase]}</span>
                    </div>
                    <p className="arena-event-text">{event.text}</p>
                    {event.giftUsed && <p className="arena-event-gift">Sponsor gift used: {giftLabel(event.giftUsed)}</p>}
                  </li>
                ))}
              </ol>
            ) : <p className="arena-empty-log">No events revealed yet.</p>}
          </div>
          {!complete && (
            <div className="arena-controls">
              <button type="button" className="arena-button arena-button-primary" onClick={revealNext}>Reveal next event</button>
              <button type="button" className="arena-button arena-button-secondary" onClick={skipToResult}>Skip to result</button>
            </div>
          )}
        </section>

        {complete && (
          <section className="arena-card arena-result" aria-labelledby="arena-result-heading" aria-live="polite" aria-atomic="true">
            <h2 id="arena-result-heading" tabIndex={-1} ref={resultHeadingRef}>What-if result</h2>
            <dl className="arena-facts arena-result-facts">
              <div>
                <dt>Winner</dt>
                <dd>{result.winnerName}</dd>
              </div>
              <div>
                <dt>Your tribute</dt>
                <dd>{attempt.chosenTributeName} — {ordinal(result.chosenPlacement)} place</dd>
              </div>
              <div>
                <dt>{result.writtenVictorNames.length === 1 ? 'Written victor' : 'Written victors'}</dt>
                <dd>{writtenVictorText}</dd>
              </div>
            </dl>
            <p className="arena-disclaimer">{ARENA_DISCLAIMER}</p>
            <div className="arena-result-actions">
              <RecordLink
                className="arena-record-link"
                selection={{ type: 'fan-tribute', id: attempt.chosenTributeId }}
                onOpen={openAfterComplete}
              >
                Open {attempt.chosenTributeName}
              </RecordLink>
              {winnerSelection && (
                <RecordLink className="arena-record-link" selection={winnerSelection} onOpen={openAfterComplete}>
                  Open winner {result.winnerName}
                </RecordLink>
              )}
              <RecordLink
                className="arena-record-link"
                selection={{ type: 'game', id: result.year }}
                onOpen={openAfterComplete}
              >
                Open {gameLabel(result.year)}
              </RecordLink>
              {typeof navigator !== 'undefined' && 'clipboard' in navigator && (
                <button type="button" className="arena-button arena-button-secondary" onClick={copyResult}>
                  {copied ? 'Copied' : 'Copy result'}
                </button>
              )}
            </div>
          </section>
        )}
      </>
    );
  };

  let body: ReactNode;

  if (!fanCanonEnabled) {
    body = (
      <section className="arena-card arena-gate" aria-labelledby="arena-gate-heading">
        <div className="arena-topline">
          <span>Generated what-if</span>
          <span className="arena-fan-label">Fan canon</span>
        </div>
        <h2 id="arena-gate-heading">Fan-written rosters required</h2>
        <p>The daily arena uses fan-written tribute rosters. Turn on fan canon to load them and run a local what-if.</p>
        <p className="arena-disclaimer">{ARENA_DISCLAIMER}</p>
        <button type="button" className="arena-button arena-button-primary" onClick={onEnableFanCanon}>Turn on fan canon</button>
      </section>
    );
  } else if (!today || !sponsor.loaded) {
    body = (
      <section className="arena-card arena-status" aria-labelledby="arena-status-heading" aria-live="polite">
        <h2 id="arena-status-heading">Preparing today’s arena</h2>
        <p>Loading the local sponsor record…</p>
      </section>
    );
  } else if (dailyAttempt && simulation) {
    body = renderAttempt(dailyAttempt, simulation);
  } else if (fanIndex.status === 'idle' || fanIndex.status === 'loading') {
    body = (
      <section className="arena-card arena-status" aria-labelledby="arena-status-heading" aria-live="polite">
        <h2 id="arena-status-heading">Preparing today’s arena</h2>
        <p>Loading the fan roster index…</p>
      </section>
    );
  } else if (fanIndex.status === 'error') {
    body = (
      <section className="arena-card arena-status" aria-labelledby="arena-status-heading" role="alert">
        <h2 id="arena-status-heading">The fan roster index didn’t load</h2>
        <p>The arena needs that index to choose today’s edition.</p>
        <button type="button" className="arena-button arena-button-secondary" onClick={() => setFanIndexAttempt((count) => count + 1)}>Try again</button>
      </section>
    );
  } else if (candidateYears.length === 0) {
    body = (
      <section className="arena-card arena-status" aria-labelledby="arena-status-heading">
        <h2 id="arena-status-heading">No arena-ready fan edition</h2>
        <p>No fan-written edition currently has the eight or more tribute records needed for a what-if.</p>
      </section>
    );
  } else if (chronicle.status === 'idle' || chronicle.status === 'loading') {
    body = (
      <section className="arena-card arena-status" aria-labelledby="arena-status-heading" aria-live="polite">
        <h2 id="arena-status-heading">Preparing today’s arena</h2>
        <p>Loading the fan-written roster…</p>
      </section>
    );
  } else if (chronicle.status === 'error') {
    body = (
      <section className="arena-card arena-status" aria-labelledby="arena-status-heading" role="alert">
        <h2 id="arena-status-heading">The fan-written roster didn’t load</h2>
        <p>Check the connection, then try again.</p>
        <button type="button" className="arena-button arena-button-secondary" onClick={() => setChronicleAttempt((count) => count + 1)}>Try again</button>
      </section>
    );
  } else if (chronicle.status === 'missing') {
    body = (
      <section className="arena-card arena-status" aria-labelledby="arena-status-heading">
        <h2 id="arena-status-heading">Fan account missing</h2>
        <p>No fan-written account is on file for {activeYear == null ? 'this edition' : gameLabel(activeYear)}.</p>
        <button type="button" className="arena-button arena-button-secondary" onClick={() => setChronicleAttempt((count) => count + 1)}>Try again</button>
      </section>
    );
  } else if (!entry || !simulatable) {
    body = (
      <section className="arena-card arena-status" aria-labelledby="arena-status-heading">
        <h2 id="arena-status-heading">This fan edition can’t be simulated</h2>
        <p>The fan account does not have at least eight unique roster tributes.</p>
        {activeYear != null && (
          <RecordLink className="arena-record-link" selection={{ type: 'game', id: activeYear }} onOpen={onOpen}>
            Open {gameLabel(activeYear)}
          </RecordLink>
        )}
      </section>
    );
  } else {
    const canStart = pickedTribute !== null
      && chosenGift !== null
      && chosenGift.cost <= sponsor.balance;
    const cheapestGiftCost = Math.min(...SPONSOR_GIFTS.map((gift) => gift.cost));
    const startNote = cheapestGiftCost > sponsor.balance
      ? 'Not enough credits. Open a new archive record to earn 1 more.'
      : pickedTribute === null || chosenGift === null
        ? 'Choose a tribute and a gift. You can change both until the attempt starts.'
        : chosenGift.cost > sponsor.balance
          ? 'Not enough credits for that gift.'
          : `Starting locks today’s attempt and spends ${creditText(chosenGift.cost)}.`;

    body = (
      <>
        <EditionSummary year={entry.year} arena={entry.arena} />
        <SourceNotes entry={entry} />
        <CreditSummary balance={sponsor.balance} />

        <section className="arena-picker" aria-labelledby="arena-tribute-heading">
          <div className="arena-picker-head">
            <h2 id="arena-tribute-heading">Choose a tribute</h2>
            <span>{entry.roster.length} in roster</span>
          </div>
          <div className="arena-roster-scroll">
            {tributeGroups.map((group) => (
              <fieldset className="arena-district-group" key={group.district}>
                <legend>District {group.district}</legend>
                {group.tributes.map((tribute) => (
                  <label className="arena-tribute-option" key={tribute.id}>
                    <input
                      type="radio"
                      name="daily-arena-tribute"
                      value={tribute.id}
                      checked={pickedTributeId === tribute.id}
                      onChange={() => chooseTribute(tribute.id)}
                    />
                    <span className="arena-tribute-mark" aria-hidden="true">
                      <PlayerMark
                        recordKey={`fan:${entry.year}:${tribute.id}`}
                        name={tribute.name}
                        districtId={String(tribute.district)}
                        gameId={entry.year}
                      />
                    </span>
                    <span className="arena-tribute-text">
                      <span className="arena-tribute-name">{tribute.name}</span>
                      {tribute.age != null && <small>Age {tribute.age}</small>}
                    </span>
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        </section>

        <section className="arena-picker" aria-labelledby="arena-gift-heading">
          <div className="arena-picker-head">
            <h2 id="arena-gift-heading">Choose a sponsor gift</h2>
            <span>{sponsor.balance} available</span>
          </div>
          <div className="arena-gift-grid">
            {SPONSOR_GIFTS.map((gift) => {
              const affordable = gift.cost <= sponsor.balance;
              return (
                <label className="arena-gift-option" key={gift.id}>
                  <input
                    type="radio"
                    name="daily-arena-gift"
                    value={gift.id}
                    checked={pickedGift === gift.id}
                    disabled={!affordable}
                    onChange={() => setPickedGift(gift.id)}
                  />
                  <span className="arena-gift-text">
                    <span className="arena-gift-top">
                      <span className="arena-gift-label">{gift.label}</span>
                      <span className="arena-gift-cost">{creditText(gift.cost)}</span>
                    </span>
                    <span className="arena-gift-description">{gift.description}</span>
                    {!affordable && <span className="arena-gift-warning">Not enough credits</span>}
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        <div className="arena-start">
          <button type="button" className="arena-button arena-button-primary" disabled={!canStart} onClick={startArena}>
            Start what-if
          </button>
          <p>{startNote}</p>
          {startError && <p className="arena-error" role="alert">{startError}</p>}
        </div>
      </>
    );
  }

  return (
    <aside className="panel daily-arena" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
      <Breadcrumbs onHome={onClose} current="Daily arena" />
      <div className="reading-room-mast daily-arena-mast">
        <h1 id="panel-heading" tabIndex={-1}>Daily arena</h1>
        {onClose && <button type="button" className="panel-close" aria-label="Close daily arena" onClick={onClose}>✕</button>}
      </div>
      {body}
    </aside>
  );
}
