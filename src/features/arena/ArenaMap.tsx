import { useCallback, useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import { EvidenceBadge } from '../../components/Badge';
import { usePlateEntry } from '../../components/ArchiveMotion';
import type { ArenaStudy } from '../../data/arena-studies';
import type { RecordSource } from '../../types/schema';
import { gameLabel } from '../archive/format';
import ArenaEngraving from './ArenaEngraving';
import './arena.scss';

const BASE_WIDTH = 600;
const BASE_HEIGHT = 324;
const MAX_ZOOM = 4;

interface PlateView { x: number; y: number; scale: number }

function pinnedSourceUrl(source: RecordSource): string {
  const url = new URL(source.url);
  url.searchParams.set('oldid', String(source.revisionId));
  return url.href;
}

function clampView(view: PlateView): PlateView {
  const width = BASE_WIDTH / view.scale;
  const height = BASE_HEIGHT / view.scale;
  return {
    scale: view.scale,
    x: Math.min(BASE_WIDTH - width, Math.max(0, view.x)),
    y: Math.min(BASE_HEIGHT - height, Math.max(0, view.y)),
  };
}

export default function ArenaMap({ study, onShowPanem }: { study: ArenaStudy; onShowPanem: () => void }) {
  const diagram = study.mode === 'diagram';
  const interactive = diagram && study.landmarks.length > 0;
  const plate = useRef<SVGSVGElement>(null);
  const drag = useRef<{ pointerId: number; clientX: number; clientY: number; view: PlateView } | null>(null);
  const [view, setView] = useState<PlateView>({ x: 0, y: 0, scale: 1 });
  const [activeLandmark, setActiveLandmark] = useState<number | null>(null);
  usePlateEntry(`${study.continuity}:${study.scene}:${study.mode}:${diagram ? study.year : ''}`, plate);

  useEffect(() => {
    setView({ x: 0, y: 0, scale: 1 });
    setActiveLandmark(null);
    drag.current = null;
  }, [study.continuity, study.year, study.mode]);

  const zoomTo = useCallback((requestedScale: number, ux = BASE_WIDTH / 2, uy = BASE_HEIGHT / 2) => {
    setView((current) => {
      const scale = Math.min(MAX_ZOOM, Math.max(1, requestedScale));
      const pointX = current.x + ux / current.scale;
      const pointY = current.y + uy / current.scale;
      return clampView({ scale, x: pointX - ux / scale, y: pointY - uy / scale });
    });
  }, []);

  const resetView = useCallback(() => {
    setView({ x: 0, y: 0, scale: 1 });
  }, []);

  const selectLandmark = useCallback((index: number) => {
    setActiveLandmark(index);
    const landmark = study.landmarks[index];
    if (!landmark) return;
    setView((current) => clampView({
      scale: current.scale,
      x: landmark.x * 6 - BASE_WIDTH / current.scale / 2,
      y: landmark.y * 3.24 - BASE_HEIGHT / current.scale / 2,
    }));
  }, [study.landmarks]);

  const panHandlers = interactive ? {
    interactive: true,
    viewBox: `${view.x} ${view.y} ${BASE_WIDTH / view.scale} ${BASE_HEIGHT / view.scale}`,
    activeMark: activeLandmark,
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, view };
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const start = drag.current;
      if (!start || start.pointerId !== event.pointerId) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const unitsPerPixel = (BASE_WIDTH / start.view.scale) / rect.width;
      setView(clampView({
        scale: start.view.scale,
        x: start.view.x - (event.clientX - start.clientX) * unitsPerPixel,
        y: start.view.y - (event.clientY - start.clientY) * unitsPerPixel,
      }));
    },
    onPointerUp: (event: PointerEvent<SVGSVGElement>) => {
      if (drag.current?.pointerId === event.pointerId) drag.current = null;
    },
    onPointerCancel: (event: PointerEvent<SVGSVGElement>) => {
      if (drag.current?.pointerId === event.pointerId) drag.current = null;
    },
    onWheel: (event: WheelEvent<SVGSVGElement>) => {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      zoomTo(view.scale * (event.deltaY < 0 ? 1.2 : 1 / 1.2), (event.clientX - rect.left) / rect.width * BASE_WIDTH, (event.clientY - rect.top) / rect.height * BASE_HEIGHT);
    },
  } : {};

  const attribution = study.continuity === 'fan' ? 'The Hunger Games Archives Wiki contributors' : 'The Hunger Games Wiki contributors';
  return <section
    className="arena-map arena-atlas"
    aria-labelledby={`arena-${study.year}-title`}
    data-arena-year={study.year}
    data-edition={study.continuity}
    data-mode={study.mode}
    data-scene={study.scene}
  >
    <header className="arena-heading">
      <div>
        <p className="arena-kicker">{gameLabel(study.year)} <EvidenceBadge basis={study.basis} /></p>
        <h2 id={`arena-${study.year}-title`}>{study.title}</h2>
      </div>
      <div className="arena-view-switch" role="group" aria-label="Map view">
        <button type="button" aria-pressed="true">Arena</button>
        <button type="button" aria-pressed="false" onClick={onShowPanem}>Panem map</button>
      </div>
    </header>

    <div className="arena-plate">
      <ArenaEngraving ref={plate} scene={study.scene} landmarks={study.landmarks} year={study.year} specimen={!diagram} title={study.title} {...panHandlers} />
      {interactive && <div className="arena-zoom-controls" role="group" aria-label="Arena zoom controls">
        <button type="button" aria-label="Zoom out" disabled={view.scale <= 1} onClick={() => zoomTo(view.scale / 1.25)}>−</button>
        <span aria-label={`Zoom ${Math.round(view.scale * 100)} percent`}>{Math.round(view.scale * 100)}%</span>
        <button type="button" aria-label="Zoom in" disabled={view.scale >= MAX_ZOOM} onClick={() => zoomTo(view.scale * 1.25)}>+</button>
        <button type="button" onClick={resetView}>Reset</button>
      </div>}
      <div className="arena-caption-card">
        <span className="arena-art-note">AI interpretation</span>
        <p>{study.description}</p>
        {diagram && <ol className="arena-landmarks">
          {study.landmarks.map((landmark, index) => <li key={landmark.label}>
            <button type="button" aria-pressed={activeLandmark === index} onClick={() => selectLandmark(index)}>
              <span className="arena-landmark-name"><span>{index + 1}</span>{landmark.label}</span>
              <span className="arena-landmark-detail">{landmark.detail}</span>
            </button>
          </li>)}
        </ol>}
      </div>
    </div>

    <footer className="arena-footer">
      <p className={`arena-caveat${diagram ? '' : ' arena-caveat--setting'}`}>{study.caveat}</p>
      <p className="arena-source">Source: {attribution}, {study.sources.map((source, index) => <span key={`${source.url}-${source.revisionId}`}>
        {index > 0 && '; '}<a href={pinnedSourceUrl(source)}>{source.title} (rev. {source.revisionId})</a>
      </span>)}. <a href="https://www.fandom.com/licensing">CC BY-SA</a>.</p>
    </footer>
  </section>;
}
