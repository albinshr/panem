import { useEffect, useMemo, useRef, useState } from 'react';
import type { District, GameFile, Person } from '../../types/schema';
import { allRecordSelections, selectionLabel, unlinkedTributes } from '../archive/derive';
import { selectionKey, type ArchiveSelection } from '../archive/selection';
import type { DailyQuestion } from '../engagement/daily';
import { dateKey } from '../engagement/date';
import type { DailyState } from '../engagement/usePassport';
import MapInsights from '../map/MapInsights';

const STARTING_POINTS: Array<{ label: string; selection: ArchiveSelection }> = [
  { label: '74th Hunger Games', selection: { type: 'game', id: 74 } },
  { label: 'District 12', selection: { type: 'district', id: '12' } },
  { label: 'Katniss Everdeen', selection: { type: 'person', id: 'katniss-everdeen' } },
];

interface Props {
  games: GameFile[];
  districts: District[];
  people: Person[];
  question: DailyQuestion | null;
  daily: DailyState;
  visited: string[];
  onAnswerDaily: (correct: boolean, answer: string) => void;
  onOpen: (selection: ArchiveSelection) => void;
}

export default function HomePanel({
  games,
  districts,
  people,
  question,
  daily,
  visited,
  onAnswerDaily,
  onOpen,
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
      <div className="record-kicker">Archive index</div>
      <h2 id="panel-heading" tabIndex={-1}>Start with one record.</h2>
      <p className="home-intro">
        Open linked records for districts, Games, tributes, and victors. Your archive progress
        stays in this browser.
      </p>
      {question && (
        <section className="daily-card" aria-labelledby="daily-heading">
          <div className="daily-topline">
            <span>Daily reaping</span>
            <span>{daily.streak > 0 ? `${daily.streak}-day streak` : 'No streak yet'}</span>
          </div>
          <h3 id="daily-heading">{question.prompt}</h3>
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
                  {option}
                </button>
              );
            })}
          </div>
          {answeredToday && (
            <div className="daily-result" aria-live="polite">
              <strong>{daily.lastCorrect ? 'Correct.' : 'Not quite.'}</strong> {question.fact}
              <div className="daily-actions">
                <button type="button" className="small-action" onClick={() => onOpen(question.selection)}>
                  Open the record
                </button>
                {'clipboard' in navigator && (
                  <button type="button" className="small-action secondary" onClick={copyResult}>
                    {copied ? 'Copied' : 'Copy result'}
                  </button>
                )}
              </div>
            </div>
          )}
          {!answeredToday && <p className="daily-note">One question today. A new one arrives tomorrow.</p>}
        </section>
      )}

      <div className="section-title">Start here</div>
      <div className="anchor-chip-list">
        {STARTING_POINTS.map((point) => (
          <button
            type="button"
            className="anchor-chip"
            key={selectionKey(point.selection)}
            onClick={() => onOpen(point.selection)}
          >
            {point.label}
          </button>
        ))}
      </div>

      <section className="passport-card" aria-labelledby="passport-heading">
        <div className="passport-heading-row">
          <h3 id="passport-heading">Archive passport</h3>
          <span>{percent}%</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label="Archive records opened"
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        <p>
          {visitedCount} of {selections.length} records opened. Start with any thread below.
        </p>
        <div className="next-thread-list">
          {nextSelections.slice(0, 3).map((selection) => (
            <button
              type="button"
              className="thread-chip"
              key={selectionKey(selection)}
              onClick={() => onOpen(selection)}
            >
              {selectionLabel(selection, games, districts, people)}
            </button>
          ))}
        </div>
      </section>

      <button type="button" className="random-archive" onClick={openRandom}>
        Open a random record
      </button>

      <div className="map-guide-block">
        <MapInsights />
      </div>
    </aside>
  );
}
