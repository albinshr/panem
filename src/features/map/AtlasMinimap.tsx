import { useRef } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { districtGeographies, landmassPath } from './inhabited-geography';
import { districtPaths } from './mapData';

interface Point {
  x: number;
  y: number;
}

interface Props {
  legacy: boolean;
  visible: boolean;
  rectRef: RefObject<SVGRectElement | null>;
  onNavigate: (point: Point) => void;
  onStep: (dx: -1 | 0 | 1, dy: -1 | 0 | 1) => void;
  onHome: () => void;
}

function svgPoint(svg: SVGSVGElement, clientX: number, clientY: number): Point {
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 500, y: 372 };
  const point = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return { x: point.x, y: point.y };
}

export default function AtlasMinimap({ legacy, visible, rectRef, onNavigate, onStep, onHome }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);

  const navigate = (event: ReactPointerEvent<HTMLDivElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    onNavigate(svgPoint(svg, event.clientX, event.clientY));
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Capture is best-effort.
    }
  };

  const keyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, [-1 | 0 | 1, -1 | 0 | 1]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const step = steps[event.key];
    if (step) {
      event.preventDefault();
      onStep(step[0], step[1]);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onHome();
    }
  };

  return <div
    className={`atlas-minimap${visible ? ' visible' : ''}`}
    data-map-ui
    role="button"
    tabIndex={visible ? 0 : -1}
    aria-label="Atlas overview. Activate to center the map. Arrow keys move the visible area; click or drag to choose a center."
    onKeyDown={keyDown}
    onPointerDown={(event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      draggingRef.current = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Capture is best-effort.
      }
      navigate(event);
    }}
    onPointerMove={(event) => {
      if (draggingRef.current) navigate(event);
    }}
    onPointerUp={endDrag}
    onPointerCancel={endDrag}
  >
    <svg ref={svgRef} viewBox="0 0 1000 744" aria-hidden="true">
      <rect className="minimap-sea" width="1000" height="744" />
      {legacy
        ? districtPaths.map((path) => <path key={path.id} className="minimap-land" d={path.d} />)
        : <>
          <path className="minimap-land" d={landmassPath} />
          {districtGeographies.map((geo) => <path key={geo.districtId} className="minimap-core" d={geo.core} />)}
        </>}
      <rect ref={rectRef} className="minimap-viewport" x="0" y="0" width="1000" height="744" />
    </svg>
  </div>;
}
