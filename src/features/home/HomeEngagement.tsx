import { useEffect, useState } from 'react';
import type { District, GameFile, Person } from '../../types/schema';
import { navigateTo, type ArchiveSelection } from '../archive/selection';
import type { DailyQuestion } from '../engagement/daily';
import { dateKey } from '../engagement/date';
import type { DailyState } from '../engagement/usePassport';
import DailyReapingCard from './DailyReapingCard';

const COLLAPSED_KEY = 'panem-home-reaping-collapsed-v1';

interface Props {
  question: DailyQuestion | null;
  questionReady: boolean;
  daily: DailyState;
  games: GameFile[];
  districts: District[];
  people: Person[];
  onAnswerDaily: (correct: boolean, answer: string) => void;
  onOpen: (selection: ArchiveSelection) => void;
  onOpenRandom: () => void;
}

export default function HomeEngagement({ question, questionReady, daily, games, districts, people, onAnswerDaily, onOpen, onOpenRandom }: Props) {
  const [collapsed, setCollapsed] = useState(true);
  const [constrainedLandscape, setConstrainedLandscape] = useState(false);
  const [preferenceLoaded, setPreferenceLoaded] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSED_KEY) !== '0');
    } catch {
      setCollapsed(true);
    }
    setPreferenceLoaded(true);
  }, []);

  useEffect(() => {
    const query = window.matchMedia('(orientation: landscape) and (min-width: 400px) and (max-height: 560px)');
    const update = () => setConstrainedLandscape(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!preferenceLoaded) return;
    try {
      window.localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      return;
    }
  }, [collapsed, preferenceLoaded]);

  const answeredToday = daily.date === dateKey();
  const unavailable = questionReady && !question;
  const detailCollapsed = collapsed || constrainedLandscape;
  const openQuestion = () => {
    if (constrainedLandscape) {
      navigateTo('/reading-room/');
      return;
    }
    setCollapsed((current) => !current);
  };
  const teaser = unavailable
    ? 'No question is available today.'
    : !question
      ? 'Preparing today’s question…'
      : detailCollapsed
        ? answeredToday
          ? `${daily.lastCorrect ? 'Correct' : 'Answered'} · ${daily.streak}-day streak`
          : question.prompt
        : answeredToday
          ? 'Result saved in this browser.'
          : 'Answer once. The result stays in your passport.';

  return <section className={`home-engagement${detailCollapsed ? ' collapsed' : ''}`} aria-label="Daily Reaping">
    <div className="home-engagement-bar">
      <div className="home-engagement-copy">
        <span className="home-engagement-kicker">Daily reaping</span>
        <span className="home-engagement-teaser">{teaser}</span>
      </div>
      {unavailable
        ? <button type="button" className="home-engagement-toggle" onClick={onOpenRandom}>Random unopened record</button>
        : <button
          type="button"
          className="home-engagement-toggle"
          aria-expanded={constrainedLandscape ? undefined : !detailCollapsed}
          aria-controls={constrainedLandscape ? undefined : 'home-daily-detail'}
          onClick={openQuestion}
        >
          {detailCollapsed ? (constrainedLandscape ? 'Open question' : answeredToday ? 'View result' : 'Show question') : 'Hide question'}
        </button>}
    </div>
    <div id="home-daily-detail" className="home-engagement-detail" hidden={detailCollapsed}>
      {unavailable
        ? <div className="home-engagement-empty">
          <p>No Daily Reaping question is available today.</p>
          <button type="button" className="small-action" onClick={onOpenRandom}>Open a random unopened record</button>
        </div>
        : <DailyReapingCard
          compact
          hideTopline
          question={question}
          daily={daily}
          games={games}
          districts={districts}
          people={people}
          onAnswerDaily={onAnswerDaily}
          onOpen={onOpen}
        />}
    </div>
  </section>;
}
