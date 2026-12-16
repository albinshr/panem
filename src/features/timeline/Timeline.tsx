import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { GameFile, Person } from '../../types/schema';
import { gameLabel, ordinal } from '../archive/format';
import { FIRST_GAME, LAST_GAME, gameYears } from '../game/game-register';
import RecordLink from '../../components/RecordLink';

interface Props {
  games: GameFile[];
  people: Person[];
  selectedGameId: number | null;
  onSelect: (gameId: number) => void;
}

// Only move the horizontal strip. scrollIntoView would also move the reader's document.
function smooth(): ScrollBehavior {
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
}
// Centre a year in the strip without moving the document.
function centre(track: HTMLElement, link: HTMLElement, behavior: ScrollBehavior) {
  track.scrollTo({ left: link.offsetLeft - (track.clientWidth - link.offsetWidth) / 2, behavior });
}
function reveal(track: HTMLElement, link: HTMLElement) {
  if (link.offsetLeft < track.scrollLeft) track.scrollLeft = link.offsetLeft;
  else if (link.offsetLeft + link.offsetWidth > track.scrollLeft + track.clientWidth) {
    track.scrollLeft = link.offsetLeft + link.offsetWidth - track.clientWidth;
  }
}

export default function Timeline({ games, people, selectedGameId, onSelect }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const [tabYear, setTabYear] = useState(selectedGameId ?? 1);
  const [edges, setEdges] = useState({ first: !selectedGameId || selectedGameId === FIRST_GAME, last: selectedGameId === LAST_GAME });

  useEffect(() => {
    const strip = track.current;
    if (!strip) return;
    const measure = () => {
      const first = strip.scrollLeft < 1;
      const last = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1;
      setEdges(old => old.first === first && old.last === last ? old : { first, last });
      // After a swipe, Tab should enter at a visible year, not snap the strip back to its start.
      if (strip.contains(document.activeElement)) return;
      const links = strip.children;
      const left = strip.scrollLeft, right = left + strip.clientWidth;
      setTabYear(previous => {
        const old = links[previous - 1] as HTMLElement;
        if (old.offsetLeft >= left - 1 && old.offsetLeft + old.offsetWidth <= right + 1) return previous;
        const visible = Array.from(links).find(link => (link as HTMLElement).offsetLeft >= left - 1);
        return Number(visible?.textContent) || previous;
      });
    };
    const resize = new ResizeObserver(measure);
    resize.observe(strip);
    strip.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => { resize.disconnect(); strip.removeEventListener('scroll', measure); };
  }, []);
  const firstCentre = useRef(true);
  useEffect(() => {
    const strip = track.current;
    if (!strip || !selectedGameId) return;
    const link = strip.children[selectedGameId - 1] as HTMLElement | undefined;
    if (link) {
      centre(strip, link, firstCentre.current ? 'instant' : smooth());
      setTabYear(selectedGameId);
    }
    firstCentre.current = false;
  }, [selectedGameId]);

  function movePage(direction: number) {
    const strip = track.current;
    if (!strip || (direction < 0 ? edges.first : edges.last)) return;
    const width = (strip.children[0] as HTMLElement).offsetWidth;
    const count = Math.max(1, Math.floor(strip.clientWidth / width) - 1);
    strip.scrollBy({ left: direction * count * width, behavior: smooth() });
  }
  function moveFocus(event: KeyboardEvent<HTMLAnchorElement>, year: number) {
    const strip = track.current;
    if (!strip || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const next = { ArrowLeft: year - 1, ArrowRight: year + 1, Home: FIRST_GAME, End: LAST_GAME }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = strip.children[Math.min(LAST_GAME, Math.max(FIRST_GAME, next)) - FIRST_GAME] as HTMLElement;
    target.focus({ preventScroll: true });
    reveal(strip, target);
  }
  const yearsOnFile = new Set(games.map(g => g.id));
  const yearsWithVictor = new Set(people.flatMap(p => p.gamesWon));
  return <footer className="timeline year-ruler">
    <div className="ruler-heading"><span>Games timeline</span>
      <ul className="ruler-legend" aria-label="Legend">
        <li><i className="key-selected" aria-hidden="true" />Selected</li>
        <li><i className="key-file" aria-hidden="true" />Game file</li>
        <li><i className="key-gap" aria-hidden="true" />No record</li>
      </ul>
    </div>
    <div className={`ruler-window${edges.first ? ' at-start' : ''}${edges.last ? ' at-end' : ''}`}>
      <button type="button" aria-label="Scroll to earlier Games" title="Scroll to earlier Games" aria-controls="games-year-track" aria-disabled={edges.first} onClick={() => movePage(-1)}><span aria-hidden="true">‹</span></button>
      <div id="games-year-track" className="ruler-track" ref={track} role="group" aria-label="Hunger Games timeline" aria-describedby="ruler-instructions">
        {gameYears.map(year => {
          const hasFile = yearsOnFile.has(year);
          const quell = year % 25 === 0;
          const gap = !hasFile && !yearsWithVictor.has(year);
          const tick = year % 10 === 0 ? ' tick-10' : year % 5 === 0 ? ' tick-5' : '';
          const status = hasFile ? 'Game file' : yearsWithVictor.has(year) ? 'Victor record only' : 'No game file';
          const label = `${gameLabel(year)}${quell ? `, ${ordinal(year / 25)} Quarter Quell` : ''}. ${status}.`;
          return <RecordLink key={year} selection={{ type: 'game', id: year }} onOpen={() => onSelect(year)}
            tabIndex={tabYear === year ? 0 : -1} onFocus={() => setTabYear(year)} onKeyDown={event => moveFocus(event, year)}
            className={`ruler-year${hasFile ? ' on-file' : ''}${gap ? ' is-gap' : ''}${quell ? ' is-quell' : ''}${tick}`}
            aria-label={`${year}: ${label}`} title={label} aria-current={selectedGameId === year ? 'page' : undefined}>
            {year}
          </RecordLink>;
        })}
      </div>
      <button type="button" aria-label="Scroll to later Games" title="Scroll to later Games" aria-controls="games-year-track" aria-disabled={edges.last} onClick={() => movePage(1)}><span aria-hidden="true">›</span></button>
    </div>
    <span className="sr-only" id="ruler-instructions">Use the left and right arrow keys to move between years, Home and End to reach either end, and Enter to open a year.</span>
  </footer>;
}
