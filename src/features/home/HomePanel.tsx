import Breadcrumbs from '../../components/Breadcrumbs';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { District, GameFile, Person } from '../../types/schema';
import { allRecordSelections, selectionLabel, unlinkedTributes } from '../archive/derive';
import { selectionKey, type ArchiveSelection } from '../archive/selection';
import type { DailyQuestion } from '../engagement/daily';
import { dateKey } from '../engagement/date';
import type { DailyState } from '../engagement/usePassport';
import MapInsights from '../map/MapInsights';
import RecordLink from '../../components/RecordLink';
import DistrictFeature from './DistrictFeature';

interface Props {
  games: GameFile[];
  districts: District[];
  people: Person[];
  question: DailyQuestion | null;
  daily: DailyState;
  visited: string[];
  fanCanonEnabled: boolean;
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
  fanCanonEnabled,
  onAnswerDaily,
  onOpen,
  onClose,
}: Props) {
  const [copied, setCopied] = useState(false);
  const copyTimeoutRef = useRef<number | null>(null);
  const selections = useMemo(() => allRecordSelections(games, districts, people), [games, districts, people]);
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

  const visitedCount = selections.filter((selection) => visitedSet.has(selectionKey(selection))).length;
  const percent = selections.length === 0 ? 0 : Math.round((visitedCount / selections.length) * 100);

  const firstUnvisited = (candidates: ArchiveSelection[]) =>
    candidates.find((selection) => !visitedSet.has(selectionKey(selection)));

  const nextSelections = [
    firstUnvisited(districts.map((district) => ({ type: 'district' as const, id: district.id }))),
    firstUnvisited(games.map((game) => ({ type: 'game' as const, id: game.id }))),
    firstUnvisited(people.map((person) => ({ type: 'person' as const, id: person.id }))),
    firstUnvisited(
      unlinkedTributes(games).map((appearance) => ({ type: 'tribute' as const, id: appearance.tribute.id })),
    ),
  ].filter((selection): selection is ArchiveSelection => Boolean(selection));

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
      <DistrictFeature onOpen={onOpen} />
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
              </div>
            </div>
          )}
          {!answeredToday && <p className="daily-note">A new question each day.</p>}
        </section>
      )}

      <section className="passport-card" aria-labelledby="passport-heading">
        <div className="passport-heading-row">
          <h2 id="passport-heading">Archive passport</h2>
          <span>{percent}%</span>
        </div>
        <progress className="passport-progress" max={100} value={percent} aria-label="Archive records opened" />
        <p>{visitedCount} of {selections.length} records opened on this device.</p>
        <div className="next-thread-list">
          {nextSelections.slice(0, 3).map((selection) => (
            <RecordLink
              className="thread-chip"
              key={selectionKey(selection)}
              selection={selection}
              onOpen={onOpen}
            >
              {selectionLabel(selection, games, districts, people)}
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
