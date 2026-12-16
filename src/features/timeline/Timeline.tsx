import type { GameFile, Person } from '../../types/schema';
import { gameLabel, ordinal } from '../archive/format';
import { victorByUnarchivedGameYear } from '../archive/partial-records';

interface Props {
  games: GameFile[];
  people: Person[];
  selectedGameId: number | null;
  onSelect: (gameId: number) => void;
  onSelectPerson: (personId: string) => void;
}

const YEARS = Array.from({ length: 75 }, (_, index) => index + 1);

function quellNumber(year: number): number | null {
  return year % 25 === 0 ? year / 25 : null;
}

function eventLabel(year: number): string {
  const quell = quellNumber(year);
  const label = gameLabel(year);
  return quell ? `${label}, ${ordinal(quell)} Quarter Quell` : label;
}

function tickLabel(year: number, hasRecord: boolean): string {
  const quell = quellNumber(year);
  if (quell) return `Q${quell}`;
  if (hasRecord || year === 1 || year === 74) return String(year);
  return '';
}

export default function Timeline({ games, people, selectedGameId, onSelect, onSelectPerson }: Props) {
  const gameById = new Map(games.map((game) => [game.id, game]));
  const partialVictorByYear = victorByUnarchivedGameYear(
    people,
    new Set(games.map((game) => game.id)),
  );

  return (
    <footer className="timeline">
      <div className="timeline-heading">
        <span className="timeline-title">Games timeline</span>
        <span className="timeline-count">
          {games.length} of 75 archived · {partialVictorByYear.size} victor-only
        </span>
      </div>
      <div className="timeline-track" aria-label="Hunger Games timeline">
        {YEARS.map((year) => {
          const game = gameById.get(year);
          const partialVictor = partialVictorByYear.get(year);
          const label = eventLabel(year);
          const tick = tickLabel(year, Boolean(game || partialVictor));

          if (!game && partialVictor) {
            return (
              <button
                type="button"
                className="timeline-game timeline-partial"
                key={year}
                title={`${label} — victor recorded for ${partialVictor.name}; game file not archived`}
                aria-label={`Open ${partialVictor.name}. ${label}; game file not archived.`}
                style={{
                  color: 'var(--gold)',
                  background: 'transparent',
                  borderBottom: '2px dashed var(--gold-dim)',
                }}
                onClick={() => onSelectPerson(partialVictor.id)}
              >
                {tick}
              </button>
            );
          }

          if (!game) {
            return (
              <span
                className="timeline-gap"
                key={year}
                title={`${label} — not archived yet`}
                aria-label={`${label}, not archived yet`}
              >
                {tick}
              </span>
            );
          }

          return (
            <button
              type="button"
              className={`timeline-game${year === selectedGameId ? ' selected' : ''}`}
              key={year}
              title={label}
              aria-label={`Open ${label}`}
              aria-pressed={year === selectedGameId}
              onClick={() => onSelect(year)}
            >
              {tick}
            </button>
          );
        })}
      </div>
    </footer>
  );
}
