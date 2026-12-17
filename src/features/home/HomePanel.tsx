import Breadcrumbs from '../../components/Breadcrumbs';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { District, GameFile, Person } from '../../types/schema';
import { selectionLabel, unlinkedTributes } from '../archive/derive';
import { navigateTo, selectionFromKey, selectionKey, type ArchiveSelection } from '../archive/selection';
import type { DailyQuestion } from '../engagement/daily';
import { continuationSelection } from '../engagement/continue-reading';
import { dateKey } from '../engagement/date';
import type { ReadingHistoryEntry } from '../engagement/reading-history';
import type { DailyState } from '../engagement/usePassport';
import { progressKeys, summarizeProgress, type FanIndexRow } from '../engagement/progress';
import { gameYears } from '../game/game-register';
import MapInsights from '../map/MapInsights';
import RecordLink, { plainClick } from '../../components/RecordLink';
import { track } from '../../lib/metrics';
import DistrictFeature from './DistrictFeature';

interface Props {
  games: GameFile[];
  districts: District[];
  people: Person[];
  question: DailyQuestion | null;
  daily: DailyState;
  visited: string[];
  recentHistory: readonly ReadingHistoryEntry[];
  fanCanonEnabled: boolean;
  onClearRecentHistory: () => void;
  onAnswerDaily: (correct: boolean, answer: string) => void;
  onOpen: (selection: ArchiveSelection) => void;
  onClose?: () => void;
}

export default function HomePanel({
  games,
  districts,
  people,
  question,
  daily,
  visited,
  recentHistory,
  fanCanonEnabled,
  onClearRecentHistory,
  onAnswerDaily,
  onOpen,
  onClose,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [fanRows, setFanRows] = useState<FanIndexRow[] | null>(null);
  const [fanProgressError, setFanProgressError] = useState(false);
  const copyTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (!fanCanonEnabled) {
      setFanRows(null);
      setFanProgressError(false);
      return;
    }
    let current = true;
    setFanProgressError(false);
    import('virtual:fan-search-index').then(({ default: rows }) => {
      if (current) setFanRows(rows as FanIndexRow[]);
    }).catch(() => {
      if (current) setFanProgressError(true);
    });
    return () => { current = false; };
  }, [fanCanonEnabled]);

  const keys = useMemo(
    () => progressKeys(games, districts, people, fanRows ?? undefined, fanCanonEnabled),
    [games, districts, people, fanRows, fanCanonEnabled],
  );
  const progress = useMemo(
    () => summarizeProgress(keys, visited, fanRows ?? undefined, fanCanonEnabled),
    [keys, visited, fanRows, fanCanonEnabled],
  );
  const selections = useMemo(
    () => keys.flatMap((key) => {
      const selection = selectionFromKey(key);
      return selection ? [selection] : [];
    }),
    [keys],
  );
  const availableKeys = useMemo(() => new Set(keys), [keys]);
  const recentItems = useMemo(
    () => recentHistory.flatMap((entry) => {
      const selection = selectionFromKey(entry.key);
      return selection && availableKeys.has(entry.key) ? [{ ...entry, selection }] : [];
    }),
    [recentHistory, availableKeys],
  );
  const fanNameByKey = useMemo(() => new Map(
    (fanRows ?? []).flatMap((row) => typeof row[4] === 'string' ? [[selectionKey({ type: 'fan-tribute' as const, id: row[4] }), row[0]]] : []),
  ), [fanRows]);
  const visitedSet = useMemo(() => new Set(visited), [visited]);
  const answeredToday = daily.date === dateKey();

  useEffect(() => {
    setCopied(false);
    if (copyTimeoutRef.current !== null) {
      window.clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = null;
    }
  }, [question?.id]);

  useEffect(
    () => () => {
      if (copyTimeoutRef.current !== null) window.clearTimeout(copyTimeoutRef.current);
    },
    [],
  );

  const canonSegments = progress.segments.filter((segment) => segment.id !== 'fan-tributes');
  const canonTotal = canonSegments.reduce((sum, segment) => sum + segment.total, 0);
  const canonOpened = canonSegments.reduce((sum, segment) => sum + segment.opened, 0);
  const percent = canonTotal === 0 ? 0 : Math.round((canonOpened / canonTotal) * 100);
  const fanSegment = progress.segments.find((segment) => segment.id === 'fan-tributes');
  const fanPercent = fanSegment?.total ? Math.round((fanSegment.opened / fanSegment.total) * 100) : 0;

  useEffect(() => {
    const milestones = [10, 25, 50, 75, 100];
    const reached = milestones.filter((milestone) => percent >= milestone);
    if (!reached.length) return;
    try {
      const key = 'panem-passport-milestones-v1';
      const stored = JSON.parse(window.localStorage.getItem(key) ?? '[]') as unknown;
      const sent = Array.isArray(stored) ? stored.filter((value): value is number => typeof value === 'number') : [];
      const highest = Math.max(...reached);
      if (sent.includes(highest)) return;
      window.localStorage.setItem(key, JSON.stringify([...new Set([...sent, ...reached])]));
      track('passport_milestone', { path: `/passport/${highest}` });
    } catch {
      return;
    }
  }, [percent]);

  const firstUnvisited = (candidates: ArchiveSelection[]) =>
    candidates.find((selection) => !visitedSet.has(selectionKey(selection)));

  const fanSelections = selections.filter((selection) => selection.type === 'fan-tribute');
  const continuation = continuationSelection(
    recentItems[0]?.selection ?? null,
    visited,
    games,
    districts,
    people,
    fanRows ?? [],
  );
  const nextCandidates = [
    continuation,
    firstUnvisited(gameYears.map((year) => ({ type: 'game' as const, id: year }))),
    firstUnvisited(districts.map((district) => ({ type: 'district' as const, id: district.id }))),
    firstUnvisited(fanSelections),
    firstUnvisited(people.map((person) => ({ type: 'person' as const, id: person.id }))),
    firstUnvisited(
      unlinkedTributes(games).map((appearance) => ({ type: 'tribute' as const, id: appearance.tribute.id })),
    ),
  ];
  const nextSelectionKeys = new Set<string>();
  const nextSelections = nextCandidates.filter((selection): selection is ArchiveSelection => {
    if (!selection) return false;
    const key = selectionKey(selection);
    if (nextSelectionKeys.has(key)) return false;
    nextSelectionKeys.add(key);
    return true;
  });
  const labelFor = (selection: ArchiveSelection) => selection.type === 'fan-tribute'
    ? fanNameByKey.get(selectionKey(selection)) ?? selectionLabel(selection, games, districts, people)
    : selectionLabel(selection, games, districts, people);

  const openRandom = () => {
    const unvisited = selections.filter((selection) => !visitedSet.has(selectionKey(selection)));
    const pool = unvisited.length > 0 ? unvisited : selections;
    if (pool.length === 0) return;
    onOpen(pool[Math.floor(Math.random() * pool.length)]);
  };

  const answerQuestion = (option: string) => {
    if (!question || answeredToday) return;
    onAnswerDaily(option === question.answer, option);
  };

  const copyResult = async () => {
    if (!question || !answeredToday || !('clipboard' in navigator)) return;
    const result = daily.lastCorrect ? 'correct' : 'missed';
    try {
      await navigator.clipboard.writeText(
        `Panem daily reaping ${dateKey()}: ${result}, ${daily.streak}-day streak`,
      );
      setCopied(true);
      if (copyTimeoutRef.current !== null) window.clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimeoutRef.current = null;
      }, 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <aside className="panel home-panel" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
      <Breadcrumbs onHome={onClose} current="Reading room" />
      <div className="reading-room-mast">
        <h1 id="panel-heading" tabIndex={-1}>Reading room</h1>
        {onClose && <button type="button" className="panel-close" aria-label="Close reading room" onClick={onClose}>✕</button>}
      </div>
      {question && (
        <section className="daily-card" aria-labelledby="daily-heading">
          <div className="daily-topline">
            <span>Daily reaping</span>
            <span>{daily.streak > 0 ? `${daily.streak}-day streak` : question.kind}</span>
          </div>
          <h2 id="daily-heading">{question.prompt}</h2>
          <div className="answer-grid">
            {question.options.map((option) => {
              const isAnswer = option === question.answer;
              const isPicked = option === daily.lastAnswer;
              const state = answeredToday
                ? isAnswer
                  ? ' correct'
                  : isPicked
                    ? ' wrong'
                    : ' faded'
                : '';
              return (
                <button
                  type="button"
                  className={`answer-button${state}`}
                  key={option}
                  disabled={answeredToday}
                  onClick={() => answerQuestion(option)}
                >
                  {option}{answeredToday && isAnswer && <span className="answer-mark" aria-label="Correct answer"> ✓</span>}{answeredToday && isPicked && !isAnswer && <span className="answer-mark" aria-label="Your answer, incorrect"> ×</span>}
                </button>
              );
            })}
          </div>
          {answeredToday && (
            <div className="daily-result" aria-live="polite">
              <strong>{daily.lastCorrect ? 'Correct.' : 'Not quite.'}</strong> {question.fact}
              <div className="daily-actions">
                <RecordLink className="small-action" selection={question.selection} onOpen={onOpen}>
                  Open the record: {selectionLabel(question.selection, games, districts, people)}
                </RecordLink>
                {typeof navigator !== 'undefined' && 'clipboard' in navigator && (
                  <button type="button" className="small-action secondary" onClick={copyResult}>
                    {copied ? 'Copied' : 'Copy result'}
                  </button>
                )}
                <a className="small-action secondary" href="/reaping/" onClick={(event) => {
                  if (!plainClick(event)) return;
                  event.preventDefault();
                  navigateTo('/reaping/');
                }}>Open Reaping Sixteen</a>
              </div>
            </div>
          )}
          {!answeredToday && <p className="daily-note">A new question each day.</p>}
        </section>
      )}

      <DistrictFeature onOpen={onOpen} />

      {recentItems.length > 0 && <section className="passport-card recent-card" aria-labelledby="recent-heading">
        <div className="passport-heading-row">
          <h2 id="recent-heading">Recently opened</h2>
          <button type="button" className="clear-history" onClick={onClearRecentHistory}>Clear</button>
        </div>
        <div className="next-thread-list">
          {recentItems.map(({ key, openedAt, selection }) => (
            <RecordLink
              className="thread-chip"
              key={key}
              selection={selection}
              onOpen={onOpen}
              title={`Opened ${new Date(openedAt).toLocaleString()}`}
            >
              {labelFor(selection)}
            </RecordLink>
          ))}
        </div>
        <p className="recent-note">Clearing removes only this list. Passport progress stays.</p>
      </section>}

      <section className="passport-card" aria-labelledby="passport-heading">
        <div className="passport-heading-row">
          <h2 id="passport-heading">Archive passport</h2>
          <span>{percent}%</span>
        </div>
        <progress className="passport-progress" max={100} value={percent} aria-label="Archive years, districts, people, and canonical tributes opened" />
        <p>{canonOpened} of {canonTotal} archive records opened on this device.</p>
        <p>Opened records add sponsor credits for the <a href="/arena/" onClick={(event) => {
          if (!plainClick(event)) return;
          event.preventDefault();
          navigateTo('/arena/');
        }}>daily arena</a>.</p>
        {fanCanonEnabled && <div className="fan-passport-meter">
          {fanSegment?.total ? <>
            <div className="passport-heading-row fan-passport-line">
              <span>Fan archive</span>
              <span>{fanPercent}%</span>
            </div>
            <progress className="passport-progress" max={100} value={fanPercent} aria-label="Fan tribute records opened" />
            <p>{fanSegment.opened} of {fanSegment.total} fan tribute records opened.</p>
          </> : <p>{fanProgressError ? 'Fan archive progress is unavailable.' : 'Loading fan archive progress…'}</p>}
        </div>}
        <div className="next-thread-label">{continuation ? 'Continue this thread' : 'Next thread'}</div>
        <div className="next-thread-list">
          {nextSelections.slice(0, 4).map((selection) => (
            <RecordLink
              className="thread-chip"
              key={selectionKey(selection)}
              selection={selection}
              onOpen={onOpen}
            >
              {labelFor(selection)}
            </RecordLink>
          ))}
        </div>
      </section>

      <button type="button" className="random-archive" onClick={openRandom}>
        Open a random record
      </button>

      <div className="map-guide-block">
        <MapInsights fanCanonEnabled={fanCanonEnabled} />
      </div>
    </aside>
  );
}
