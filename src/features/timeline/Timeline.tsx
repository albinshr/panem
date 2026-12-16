import { useEffect, useRef, useState } from 'react';
import type { GameFile, Person } from '../../types/schema';
import { gameLabel, ordinal } from '../archive/format';
import { gameYears } from '../game/game-register';
import RecordLink from '../../components/RecordLink';

interface Props {
  games: GameFile[];
  people: Person[];
  selectedGameId: number | null;
  onSelect: (gameId: number) => void;
}

const rangeOf = (year: number) => Math.floor((year - 1) / 25);

export default function Timeline({ games, people, selectedGameId, onSelect }: Props) {
  const [range, setRange] = useState(rangeOf(selectedGameId ?? 1));
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => { if (selectedGameId) setRange(rangeOf(selectedGameId)); }, [selectedGameId]);
  useEffect(() => {
    const strip = track.current;
    if (!strip) return;
    const current = strip.querySelector<HTMLElement>('[aria-current="page"]');
    strip.scrollLeft = current ? current.offsetLeft - strip.clientWidth / 2 + current.offsetWidth / 2 : 0;
  }, [range, selectedGameId]);
  const yearsOnFile = new Set(games.map(g => g.id));
  const yearsWithVictor = new Set(people.flatMap(p => p.gamesWon));
  return <footer className="timeline year-ruler">
    <div className="ruler-heading"><label htmlFor="ruler-range">Games timeline</label>
      <select id="ruler-range" value={range} onChange={e => setRange(Number(e.target.value))} aria-label="Games timeline year range">
        {[0, 1, 2].map(r => <option key={r} value={r}>Years {r * 25 + 1}–{(r + 1) * 25}</option>)}
      </select>
    </div>
    <div className="ruler-track" ref={track} role="group" aria-label="Hunger Games timeline">
      {gameYears.slice(range * 25, range * 25 + 25).map(year => {
        const hasFile = yearsOnFile.has(year);
        const quell = year % 25 === 0;
        const status = hasFile ? 'Game file' : yearsWithVictor.has(year) ? 'Victor record only' : 'No game file';
        const label = `${gameLabel(year)}${quell ? `, ${ordinal(year / 25)} Quarter Quell` : ''}. ${status}.`;
        return <RecordLink key={year} selection={{ type: 'game', id: year }} onOpen={() => onSelect(year)}
          className={`ruler-year${hasFile ? ' on-file' : ''}${quell ? ' is-quell' : ''}`}
          aria-label={`${year}: ${label}`} title={label} aria-current={selectedGameId === year ? 'page' : undefined}>
          {year}
        </RecordLink>;
      })}
    </div>
  </footer>;
}
