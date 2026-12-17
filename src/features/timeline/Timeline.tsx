import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import type { GameFile } from '../../types/schema';
import { gameLabel } from '../archive/format';
import { FIRST_GAME, LAST_GAME, gameYears } from '../game/game-register';
import RecordLink from '../../components/RecordLink';
import { EVIDENCE_LABELS, evidenceFor } from '../../components/evidence';
import { hasFanChronicle } from '../../data/api';

interface Props {
  games: GameFile[];
  fanCanonEnabled: boolean;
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

export default function Timeline({ games, fanCanonEnabled, selectedGameId, onSelect }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointerId: number; startX: number; lastX: number; startLeft: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [tabYear, setTabYear] = useState(selectedGameId ?? 1);
  const [edges, setEdges] = useState({ first: !selectedGameId || selectedGameId === FIRST_GAME, last: selectedGameId === LAST_GAME });
  const [previewYear, setPreviewYear] = useState<number | null>(null);
  const pressTimer = useRef<number | null>(null);
  const touchHideTimer = useRef<number | null>(null);
  const press = useRef<{ pointerId: number; startX: number; startY: number } | null>(null);

  useEffect(() => {
    const strip = track.current;
    if (!strip) return;
    const measure = () => {
      const first = strip.scrollLeft < 1;
      const last = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1;
      setEdges(old => old.first === first && old.last === last ? old : { first, last });
      // After a swipe, Tab should enter at a visible year, not snap the strip back to its start.
      if (strip.contains(document.activeElement)) return;
      const links = Array.from(strip.children);
      const left = strip.scrollLeft, right = left + strip.clientWidth;
      setTabYear(previous => {
        const old = links[previous - 1] as HTMLElement;
        if (old.offsetLeft >= left - 1 && old.offsetLeft + old.offsetWidth <= right + 1) return previous;
        const visible = links.findIndex(link => (link as HTMLElement).offsetLeft >= left - 1);
        return visible >= 0 ? visible + FIRST_GAME : previous;
      });
    };
    const resize = new ResizeObserver(measure);
    resize.observe(strip);
    strip.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => { resize.disconnect(); strip.removeEventListener('scroll', measure); };
  }, []);
  useEffect(() => () => {
    if (pressTimer.current !== null) window.clearTimeout(pressTimer.current);
    if (touchHideTimer.current !== null) window.clearTimeout(touchHideTimer.current);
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

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag.current = { pointerId: event.pointerId, startX: event.clientX, lastX: event.clientX, startLeft: event.currentTarget.scrollLeft, moved: false };
  }
  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const distance = event.clientX - current.startX;
    if (!current.moved && Math.abs(distance) < 5) return;
    if (!current.moved) {
      current.moved = true;
      setPreviewYear(null);
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.scrollLeft = current.startLeft - distance;
    } else {
      event.currentTarget.scrollLeft -= event.clientX - current.lastX;
    }
    current.lastX = event.clientX;
    event.preventDefault();
  }
  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (current.moved) suppressClick.current = true;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    drag.current = null;
  }
  function stopClickAfterDrag(event: MouseEvent<HTMLDivElement>) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function hoverPreview(event: MouseEvent<HTMLAnchorElement>, year: number) {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== event.currentTarget && track.current?.contains(active)) return;
    showPreview(year);
  }

  function leavePreview() {
    const active = document.activeElement;
    if (active instanceof HTMLElement && track.current?.contains(active)) return;
    hidePreview();
  }

  function showPreview(year: number) {
    if (touchHideTimer.current !== null) {
      window.clearTimeout(touchHideTimer.current);
      touchHideTimer.current = null;
    }
    setPreviewYear(year);
  }

  function hidePreview() {
    if (touchHideTimer.current !== null) {
      window.clearTimeout(touchHideTimer.current);
      touchHideTimer.current = null;
    }
    setPreviewYear(null);
  }

  function startPress(event: PointerEvent<HTMLAnchorElement>, year: number) {
    if (event.pointerType !== 'touch') return;
    const pointerId = event.pointerId;
    press.current = { pointerId, startX: event.clientX, startY: event.clientY };
    if (pressTimer.current !== null) window.clearTimeout(pressTimer.current);
    pressTimer.current = window.setTimeout(() => {
      pressTimer.current = null;
      if (press.current?.pointerId !== pointerId) return;
      suppressClick.current = true;
      showPreview(year);
      touchHideTimer.current = window.setTimeout(() => {
        touchHideTimer.current = null;
        setPreviewYear(null);
      }, 3600);
    }, 520);
  }

  function movePress(event: PointerEvent<HTMLAnchorElement>) {
    const current = press.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < 10) return;
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
    press.current = null;
    hidePreview();
  }

  function endPress(event: PointerEvent<HTMLAnchorElement>) {
    if (press.current?.pointerId !== event.pointerId) return;
    press.current = null;
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }

  const gamesByYear = new Map(games.map(game => [game.id, game]));
  function previewFor(year: number) {
    const game = gamesByYear.get(year);
    const basis = evidenceFor(game);
    const fanExists = fanCanonEnabled && hasFanChronicle(year);
    const victors = game
      ? game.victorIds.flatMap((id) => {
        const tribute = game.tributes.find((row) => row.personId === id || row.id === id);
        return tribute ? [tribute.name] : [];
      })
      : [];
    const detailed = Boolean(game?.reaping || game?.arenaAccount || game?.outcome);
    const evidence = basis ? EVIDENCE_LABELS[basis] : 'Archive';
    const coverage = game
      ? `${evidence} ${detailed ? 'file' : victors.length ? 'victor record' : 'partial record'}`
      : fanExists
        ? 'No primary record'
        : 'No primary or fan-written record yet';
    return {
      title: game?.name ?? gameLabel(year),
      era: game && game.era !== game.name && !game.name.includes(game.era) ? game.era : null,
      coverage,
      fanLine: fanExists ? `Fan-written account${game ? ' also available' : ' only'}` : null,
      victorLine: victors.length ? `${victors.length === 1 ? 'Victor' : 'Victors'}: ${victors.join(' and ')}` : null,
      arenaLine: game?.arena ? `Arena: ${game.arena}` : null,
    };
  }
  const previews = new Map(gameYears.map((year) => [year, previewFor(year)]));
  const activePreview = previewYear === null ? null : previews.get(previewYear);
  return <footer className={`timeline year-ruler${edges.first ? ' at-start' : ''}${edges.last ? ' at-end' : ''}`}>
    <span className="ruler-context"><span>{selectedGameId ? gameLabel(selectedGameId) : 'Games 1–75'}</span><span className="ruler-canon-key"><span aria-hidden="true">★</span> canon</span></span>
    <div id="games-year-track" className="ruler-track" ref={track} role="group" aria-label="Hunger Games timeline" aria-describedby="ruler-instructions"
      onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onClickCapture={stopClickAfterDrag}>
      {gameYears.map(year => {
        const game = gamesByYear.get(year);
        const basis = evidenceFor(game);
        const preview = previews.get(year)!;
        const canon = basis === 'book' || basis === 'film';
        const spoken = [preview.era, preview.coverage, preview.fanLine, preview.victorLine, preview.arenaLine]
          .filter((line): line is string => line !== null)
          .join('. ');
        return <RecordLink key={year} selection={{ type: 'game', id: year }} onOpen={() => onSelect(year)}
          tabIndex={tabYear === year ? 0 : -1}
          onFocus={() => { setTabYear(year); showPreview(year); }}
          onBlur={hidePreview}
          onMouseEnter={event => hoverPreview(event, year)}
          onMouseLeave={leavePreview}
          onPointerDown={event => startPress(event, year)}
          onPointerMove={movePress}
          onPointerUp={endPress}
          onPointerCancel={endPress}
          onKeyDown={event => moveFocus(event, year)} draggable={false}
          className={`ruler-year${canon ? ' is-canon' : ''}`}
          aria-label={`${year}: ${preview.title}. ${spoken}.`}
          aria-current={selectedGameId === year ? 'page' : undefined}>
          {year}
        </RecordLink>;
      })}
    </div>
    {activePreview && <div className="year-preview">
      <strong>{activePreview.title}</strong>
      {activePreview.era && <span>{activePreview.era}</span>}
      <span>{activePreview.coverage}</span>
      {activePreview.fanLine && <span className="preview-fan">{activePreview.fanLine}</span>}
      {activePreview.victorLine && <span>{activePreview.victorLine}</span>}
      {activePreview.arenaLine && <span className="preview-arena">{activePreview.arenaLine}</span>}
      <em>Enter opens the year</em>
    </div>}
    <span className="sr-only" id="ruler-instructions">Drag sideways or use the left and right arrow keys to move between years, Home and End to reach either end, and Enter to open a year. Touch and hold a year for its preview.</span>
  </footer>;
}
