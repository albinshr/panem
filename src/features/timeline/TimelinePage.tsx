import { Fragment } from 'react';
import Breadcrumbs from '../../components/Breadcrumbs';
import RecordLink from '../../components/RecordLink';
import { gameLabel } from '../archive/format';
import { victorByUnarchivedGameYear } from '../archive/record-utils';
import type { ArchiveSelection } from '../archive/selection';
import { gameYears } from '../game/game-register';
import type { GameFile, Person } from '../../types/schema';
import './timeline-page.scss';

function eraFor(year: number): string {
  if (year < 25) return 'Early Games';
  if (year === 25) return 'First Quarter Quell';
  if (year < 50) return 'Second Quarter';
  if (year === 50) return 'Second Quarter Quell';
  if (year < 75) return 'Third Quarter';
  return 'Third Quarter Quell';
}

export default function TimelinePage({ games, people, onOpen, onClose }: {
  games: GameFile[];
  people: Person[];
  onOpen: (selection: ArchiveSelection) => void;
  onClose: () => void;
}) {
  const gameByYear = new Map(games.map((game) => [game.id, game]));
  const personById = new Map(people.map((person) => [person.id, person]));
  const unarchivedVictors = victorByUnarchivedGameYear(people, new Set(games.map((game) => game.id)));
  const groups: { era: string; years: number[] }[] = [];
  for (const year of gameYears) {
    const era = eraFor(year);
    const group = groups.at(-1);
    if (group?.era === era) group.years.push(year);
    else groups.push({ era, years: [year] });
  }

  return <aside className="panel index-panel timeline-page" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <button className="panel-close" onClick={onClose} aria-label="Close timeline">✕</button>
    <Breadcrumbs onHome={onClose} current="Timeline" />
    <h1 id="panel-heading" tabIndex={-1}>Timeline</h1>
    <p className="register-intro">All 75 Hunger Games in order. Every year opens its record; victor names open the person behind them.</p>
    {groups.map((group) => <section className="timeline-era" key={group.era} aria-labelledby={`era-${group.era.replaceAll(' ', '-').toLowerCase()}`}>
      <h2 id={`era-${group.era.replaceAll(' ', '-').toLowerCase()}`}>{group.era}</h2>
      <ol className="timeline-register">
        {group.years.map((year) => {
          const game = gameByYear.get(year);
          const victors = game
            ? game.victorIds.map((id) => personById.get(id)).filter((person): person is Person => Boolean(person))
            : [unarchivedVictors.get(year)].filter((person): person is Person => Boolean(person));
          return <li key={year}>
            <span className="timeline-number" aria-hidden="true">{String(year).padStart(3, '0')}</span>
            <RecordLink className="timeline-game-link" selection={{ type: 'game', id: year }} onOpen={onOpen}>
              <span className="timeline-game-name">{gameLabel(year)}</span>
              <span className="timeline-game-meta">{game ? 'Full record' : 'Year only'}</span>
            </RecordLink>
            <span className="timeline-victors">
              <span className="timeline-victor-label">{victors.length === 1 ? 'Victor' : 'Victors'}</span>
              {victors.length > 0 ? victors.map((person, index) => <Fragment key={person.id}>
                {index > 0 && ', '}
                <RecordLink selection={{ type: 'person', id: person.id }} onOpen={onOpen}>{person.name}</RecordLink>
                {person.uncertain?.includes('gamesWon') && <span className="timeline-uncertain"> year unconfirmed</span>}
              </Fragment>) : <span className="timeline-empty">Not on record</span>}
            </span>
          </li>;
        })}
      </ol>
    </section>)}
  </aside>;
}
