import type { GameFile, Person } from '../../types/schema';
import { gameLabel, ordinal } from '../archive/format';
import { victorByUnarchivedGameYear } from '../archive/record-utils';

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
          {games.length}/75 archived · {partialVictorByYear.size} partial records
        </span>
      </div>
      <div className="timeline-track" role="group" aria-label="Hunger Games timeline">
        {YEARS.map((year) => {
          const game = gameById.get(year);
          const partialVictor = partialVictorByYear.get(year);
          const label = eventLabel(year);
          const tick = tickLabel(year, Boolean(game || partialVictor));
          const quellClass = quellNumber(year) ? ' quarter-quell' : '';

          if (!game && partialVictor) {
            return (
              <button
                type="button"
                className={`timeline-game timeline-partial${quellClass}`}
                key={year}
                title={`${label} — partial record: ${partialVictor.name} is listed as victor; game file not archived`}
                aria-label={`Open ${partialVictor.name}. Partial record for ${label}; game file not archived.`}
                onClick={() => onSelectPerson(partialVictor.id)}
              >
                {tick}
              </button>
            );
          }

          if (!game) {
            return (
              <span
                className={`timeline-gap${quellClass}`}
                key={year}
                title={`${label} — not archived yet`}
                role="img"
                aria-label={`${label}, not archived yet`}
              >
                {tick}
              </span>
            );
          }

          return (
            <button
              type="button"
              className={`timeline-game${year === selectedGameId ? ' selected' : ''}${quellClass}`}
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
