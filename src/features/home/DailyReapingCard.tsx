import { useEffect, useRef, useState } from 'react';
import RecordLink, { plainClick } from '../../components/RecordLink';
import { selectionLabel } from '../archive/derive';
import { navigateTo, type ArchiveSelection } from '../archive/selection';
import { dateKey } from '../engagement/date';
import type { DailyQuestion } from '../engagement/daily';
import type { DailyState } from '../engagement/usePassport';
import type { District, GameFile, Person } from '../../types/schema';

interface Props {
  question: DailyQuestion | null;
  daily: DailyState;
  games: GameFile[];
  districts: District[];
  people: Person[];
  compact?: boolean;
  hideTopline?: boolean;
  onAnswerDaily: (correct: boolean, answer: string) => void;
  onOpen: (selection: ArchiveSelection) => void;
}

export default function DailyReapingCard({ question, daily, games, districts, people, compact = false, hideTopline = false, onAnswerDaily, onOpen }: Props) {
  const [copied, setCopied] = useState(false);
  const copyTimeoutRef = useRef<number | null>(null);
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

  if (!question) {
    return <section className={`daily-card daily-card-loading${compact ? ' compact' : ''}`} aria-labelledby="daily-heading">
      {!hideTopline && <div className="daily-topline">
        <span>Daily reaping</span>
        <span>Preparing</span>
      </div>}
      <h2 id="daily-heading">Preparing today’s question…</h2>
      <div className="answer-grid" aria-hidden="true">
        {[1, 2, 3, 4].map((option) => <button type="button" className="answer-button" key={option} disabled>&nbsp;</button>)}
      </div>
      <p className="daily-note">A new question each day.</p>
    </section>;
  }

  return <section className={`daily-card${compact ? ' compact' : ''}`} aria-labelledby="daily-heading">
    {!hideTopline && <div className="daily-topline">
      <span>Daily reaping</span>
      <span>{daily.streak > 0 ? `${daily.streak}-day streak` : question.kind}</span>
    </div>}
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
  </section>;
}
