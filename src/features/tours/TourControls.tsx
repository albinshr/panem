import type { KeyboardEvent } from 'react';
import type { ActiveTour } from './tours';

interface Props {
  active: ActiveTour;
  onMove: (stopIndex: number) => void;
  onExit: () => void;
}

export default function TourControls({ active, onMove, onExit }: Props) {
  const previous = active.stopIndex > 0 ? active.stopIndex - 1 : null;
  const next = active.stopIndex < active.tour.stops.length - 1 ? active.stopIndex + 1 : null;

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowLeft' && previous !== null) {
      event.preventDefault();
      onMove(previous);
    } else if (event.key === 'ArrowRight' && next !== null) {
      event.preventDefault();
      onMove(next);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onExit();
    }
  };

  return <section className="tour-controls" aria-label="Guided story tour" onKeyDown={onKeyDown}>
    <div className="tour-copy" aria-live="polite" aria-atomic="true">
      <span className="tour-kicker">{active.tour.title} · Stop {active.stopIndex + 1} of {active.tour.stops.length}</span>
      <h2>{active.stop.title}</h2>
      <p>{active.stop.note}</p>
    </div>
    <div className="tour-actions">
      <button type="button" disabled={previous === null} onClick={() => previous !== null && onMove(previous)}>Previous</button>
      <button type="button" disabled={next === null} onClick={() => next !== null && onMove(next)}>Next</button>
      {active.stopIndex > 0 && <button type="button" onClick={() => onMove(0)}>Restart</button>}
      <button type="button" className="tour-exit" onClick={onExit}>Exit tour</button>
    </div>
  </section>;
}
