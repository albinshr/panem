import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import {
  capitolClaims,
  districtGeographies,
  floodwaterPaths,
  landmassBounds,
  landmassPath,
  mapKilometersPerViewWidth,
  railLines,
  routeFeatures,
  wildernessPois,
} from './inhabited-geography';
import MapControls from './MapControls';
import type { MapLayerKey, MapLayerState } from './MapControls';
import './map.css';

interface Props {
  selectedId: string | null;
  highlightedIds?: string[];
  onSelect: (id: string | null) => void;
}

interface ViewState {
  scale: number;
  tx: number;
  ty: number;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  baseTx: number;
  baseTy: number;
  unitsPerPixel: number;
  moved: boolean;
  captured: boolean;
}

interface PinchState {
  pointerIds: [number, number];
  startDistance: number;
  startMid: { x: number; y: number };
  startScale: number;
  startTx: number;
  startTy: number;
}

type ZoomTier = 'low' | 'mid' | 'high';

const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 744;
const MAP_CENTER = { x: VIEW_WIDTH / 2, y: VIEW_HEIGHT / 2 };
const MIN_SCALE = 0.8;
const MAX_SCALE = 5.5;
const LOW_DETAIL_BELOW = 0.98;
const HIGH_DETAIL_AT = 2.45;
const MAP_WIDTH_KM = mapKilometersPerViewWidth;
const SCALE_TARGET_PIXELS = 120;
const SCALE_DISTANCES_KM = [100, 200, 500, 1000];
const MIN_LABEL_SCREEN_WIDTH = 22;
const LABEL_WIDTH_UNITS = 30;
const PAN_MARGIN = 180;
const LAND_BOUNDS = landmassBounds;

function clampScale(scale: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

function clampAxis(value: number, min: number, max: number) {
  if (min > max) return (min + max) / 2;
  return Math.min(max, Math.max(min, value));
}

function clampView(view: ViewState): ViewState {
  const scale = clampScale(view.scale);
  return {
    scale,
    tx: clampAxis(
      view.tx,
      PAN_MARGIN - LAND_BOUNDS.maxX * scale,
      VIEW_WIDTH - PAN_MARGIN - LAND_BOUNDS.minX * scale,
    ),
    ty: clampAxis(
      view.ty,
      PAN_MARGIN - LAND_BOUNDS.maxY * scale,
      VIEW_HEIGHT - PAN_MARGIN - LAND_BOUNDS.minY * scale,
    ),
  };
}

function tierForScale(scale: number): ZoomTier {
  if (scale < LOW_DETAIL_BELOW) return 'low';
  if (scale >= HIGH_DETAIL_AT) return 'high';
  return 'mid';
}

function clientToSvgPoint(svg: SVGSVGElement, clientX: number, clientY: number) {
  const ctm = svg.getScreenCTM();
  if (!ctm) return { ...MAP_CENTER };
  const point = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return { x: point.x, y: point.y };
}

function getSvgUnitsPerPixel(svg: SVGSVGElement) {
  const ctm = svg.getScreenCTM();
  if (!ctm) return 1;
  const screenScale = (Math.abs(ctm.a) + Math.abs(ctm.d)) / 2;
  return screenScale > 0 ? 1 / screenScale : 1;
}

function isWithinMapUi(target: EventTarget | null) {
  return target instanceof Element && target.closest('[data-map-ui]') !== null;
}

function districtShortLabel(id: string) {
  return id === 'capitol' ? 'C' : id;
}

function districtCoreLabel(id: string) {
  return id === 'capitol' ? 'Select the Capitol core' : `Select District ${id} settled core`;
}

function districtHinterlandLabel(id: string) {
  return id === 'capitol'
    ? 'Select the Capitol production hinterland'
    : `Select District ${id} production hinterland`;
}

const initialZoomTier = tierForScale(1);

export default function PanemMap({ selectedId, highlightedIds, onSelect }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const titleId = `${uid}-panem-map-title`;
  const descId = `${uid}-panem-map-desc`;
  const hatchId = `${uid}-wilderness-hatch`;
  const landClipId = `${uid}-land-clip`;

  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const contentRef = useRef<SVGGElement>(null);
  const coreRefs = useRef(new Map<string, SVGPathElement>());
  const labelRefs = useRef(new Map<string, { element: SVGGElement; x: number; y: number }>());
  const poiTextRefs = useRef(new Map<string, SVGGElement>());
  const scaleBarRef = useRef<HTMLSpanElement>(null);
  const scaleTextRef = useRef<HTMLSpanElement>(null);
  const labelLayoutRef = useRef({ scale: 0, unitsPerPixel: 0 });
  const viewRef = useRef<ViewState>({ scale: 1, tx: 0, ty: 0 });
  const zoomTierRef = useRef<ZoomTier>(initialZoomTier);
  const dragRef = useRef<DragState | null>(null);
  const pinchRef = useRef<PinchState | null>(null);
  const activePointersRef = useRef(new Map<number, { clientX: number; clientY: number }>());
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);
  const selectedIdRef = useRef(selectedId);

  const [zoomTier, setZoomTier] = useState<ZoomTier>(initialZoomTier);
  const [zoomAbility, setZoomAbility] = useState({ in: true, out: true });
  const [layers, setLayers] = useState<MapLayerState>({
    production: true,
    rail: true,
    ruins: true,
    admin: false,
  });

  const highlightedSet = useMemo(() => new Set(highlightedIds ?? []), [highlightedIds]);

  const writeView = useCallback((next: ViewState) => {
    contentRef.current?.setAttribute(
      'transform',
      `translate(${next.tx} ${next.ty}) scale(${next.scale})`,
    );

    const svg = svgRef.current;
    const unitsPerPixel = svg ? getSvgUnitsPerPixel(svg) : 1;
    const lastLayout = labelLayoutRef.current;
    const layoutChanged =
      lastLayout.scale !== next.scale || Math.abs(lastLayout.unitsPerPixel - unitsPerPixel) > 0.0001;
    if (!layoutChanged) return;

    labelLayoutRef.current = { scale: next.scale, unitsPerPixel };
    const unscaledLabelWidth = LABEL_WIDTH_UNITS / unitsPerPixel;
    const legibilityBoost = Math.max(1, MIN_LABEL_SCREEN_WIDTH / unscaledLabelWidth);
    const inverseScale = legibilityBoost / next.scale;
    const poiInverseScale = legibilityBoost / Math.pow(next.scale, 0.75);
    labelRefs.current.forEach(({ element, x, y }) => {
      element.setAttribute('transform', `translate(${x} ${y}) scale(${inverseScale})`);
    });
    poiTextRefs.current.forEach((element) => {
      element.setAttribute('transform', `scale(${poiInverseScale})`);
    });

    const scaleBar = scaleBarRef.current;
    const scaleText = scaleTextRef.current;
    if (!svg || !scaleBar || !scaleText) return;

    const screenPixelsPerKilometer =
      ((VIEW_WIDTH / MAP_WIDTH_KM) * next.scale) / unitsPerPixel;
    let bestDistance = SCALE_DISTANCES_KM[0];
    let bestWidth = bestDistance * screenPixelsPerKilometer;

    SCALE_DISTANCES_KM.forEach((distance) => {
      const width = distance * screenPixelsPerKilometer;
      if (Math.abs(width - SCALE_TARGET_PIXELS) < Math.abs(bestWidth - SCALE_TARGET_PIXELS)) {
        bestDistance = distance;
        bestWidth = width;
      }
    });

    scaleBar.style.width = `${Math.max(1, Math.round(bestWidth))}px`;
    scaleText.textContent = `≈${bestDistance} km`;
  }, []);

  const applyView = useCallback(
    (next: ViewState) => {
      const clamped = clampView(next);
      viewRef.current = clamped;
      writeView(clamped);

      const nextTier = tierForScale(clamped.scale);
      if (nextTier !== zoomTierRef.current) {
        zoomTierRef.current = nextTier;
        setZoomTier(nextTier);
      }

      const nextZoomAbility = {
        in: clamped.scale < MAX_SCALE - 0.001,
        out: clamped.scale > MIN_SCALE + 0.001,
      };
      setZoomAbility((current) =>
        current.in === nextZoomAbility.in && current.out === nextZoomAbility.out
          ? current
          : nextZoomAbility,
      );
    },
    [writeView],
  );

  const resetView = useCallback(() => {
    applyView({ scale: 1, tx: 0, ty: 0 });
  }, [applyView]);

  const zoomAtPoint = useCallback(
    (point: { x: number; y: number }, factor: number) => {
      const current = viewRef.current;
      const nextScale = clampScale(current.scale * factor);
      if (Math.abs(nextScale - current.scale) < 0.001) return;
      const ratio = nextScale / current.scale;
      applyView({
        scale: nextScale,
        tx: point.x - (point.x - current.tx) * ratio,
        ty: point.y - (point.y - current.ty) * ratio,
      });
    },
    [applyView],
  );

  const zoomIn = useCallback(() => {
    zoomAtPoint(MAP_CENTER, 1.35);
  }, [zoomAtPoint]);

  const zoomOut = useCallback(() => {
    zoomAtPoint(MAP_CENTER, 1 / 1.35);
  }, [zoomAtPoint]);

  const centerOnDistrict = useCallback(
    (id: string, targetScale?: number) => {
      const element = coreRefs.current.get(id);
      if (!element) return;

      let bounds: DOMRect;
      try {
        bounds = element.getBBox();
      } catch {
        return;
      }

      const largestSide = Math.max(bounds.width, bounds.height, 1);
      const scale = targetScale ?? Math.min(2.8, Math.max(2.1, 220 / largestSide));
      const centerX = bounds.x + bounds.width / 2;
      const centerY = bounds.y + bounds.height / 2;
      applyView({
        scale,
        tx: MAP_CENTER.x - centerX * scale,
        ty: MAP_CENTER.y - centerY * scale,
      });
    },
    [applyView],
  );

  const suppressNextClick = useCallback(() => {
    suppressClickRef.current = true;
    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, 160);
  }, []);

  const beginPan = useCallback((pointerId: number, clientX: number, clientY: number, moved = false) => {
    const svg = svgRef.current;
    dragRef.current = {
      pointerId,
      startX: clientX,
      startY: clientY,
      baseTx: viewRef.current.tx,
      baseTy: viewRef.current.ty,
      unitsPerPixel: svg ? getSvgUnitsPerPixel(svg) : 1,
      moved,
      captured: moved,
    };
  }, []);

  const beginPinch = useCallback(() => {
    const svg = svgRef.current;
    const stage = stageRef.current;
    const entries = Array.from(activePointersRef.current.entries()).slice(0, 2);
    if (!svg || entries.length < 2) return;

    entries.forEach(([pointerId]) => {
      if (!stage) return;
      try {
        stage.setPointerCapture(pointerId);
      } catch {
        // Capture is best-effort on older browsers.
      }
    });

    const first = entries[0][1];
    const second = entries[1][1];
    const startMid = clientToSvgPoint(
      svg,
      (first.clientX + second.clientX) / 2,
      (first.clientY + second.clientY) / 2,
    );

    pinchRef.current = {
      pointerIds: [entries[0][0], entries[1][0]],
      startDistance: Math.max(
        1,
        Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY),
      ),
      startMid,
      startScale: viewRef.current.scale,
      startTx: viewRef.current.tx,
      startTy: viewRef.current.ty,
    };
    dragRef.current = null;
  }, []);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    labelLayoutRef.current = { scale: 0, unitsPerPixel: 0 };
    writeView(viewRef.current);
  }, [layers, writeView]);

  useEffect(() => {
    if (selectedId === null) {
      resetView();
      return;
    }
    centerOnDistrict(selectedId);
  }, [centerOnDistrict, resetView, selectedId]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const handleResize = () => {
      const id = selectedIdRef.current;
      if (id) {
        centerOnDistrict(id, viewRef.current.scale);
      } else {
        writeView(viewRef.current);
      }
    };

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }

    const observer = new ResizeObserver(handleResize);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [centerOnDistrict, writeView]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'Escape') onSelect(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSelect]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const onWheel = (event: WheelEvent) => {
      if (isWithinMapUi(event.target)) return;
      if (event.deltaY === 0) {
        if (event.deltaX !== 0) event.preventDefault();
        return;
      }
      event.preventDefault();
      const svg = svgRef.current;
      if (!svg) return;
      const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomAtPoint(clientToSvgPoint(svg, event.clientX, event.clientY), factor);
    };

    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [zoomAtPoint]);

  useEffect(
    () => () => {
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
      activePointersRef.current.clear();
      dragRef.current = null;
      pinchRef.current = null;
    },
    [],
  );

  const finishPointer = useCallback(
    (event: PointerEvent) => {
      const stage = stageRef.current;
      const drag = dragRef.current;
      const dragMoved = drag?.pointerId === event.pointerId && drag.moved;
      const wasPinching = pinchRef.current !== null;

      activePointersRef.current.delete(event.pointerId);
      if (stage) {
        try {
          stage.releasePointerCapture(event.pointerId);
        } catch {
          // Capture may already be gone after pointer cancellation.
        }
      }

      if (dragMoved || wasPinching) suppressNextClick();

      if (activePointersRef.current.size === 0) {
        dragRef.current = null;
        pinchRef.current = null;
        stage?.classList.remove('dragging');
        return;
      }

      if (wasPinching) {
        pinchRef.current = null;
        if (activePointersRef.current.size >= 2) {
          beginPinch();
        } else {
          const remaining = Array.from(activePointersRef.current.entries())[0];
          if (remaining) beginPan(remaining[0], remaining[1].clientX, remaining[1].clientY, true);
        }
      } else if (drag?.pointerId === event.pointerId) {
        dragRef.current = null;
      }
    },
    [beginPan, beginPinch, suppressNextClick],
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isWithinMapUi(event.target)) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    const stage = stageRef.current;
    if (!stage) return;
    const target = event.target;
    const isDistrictControl =
      target instanceof SVGPathElement && target.getAttribute('role') === 'button';
    if (!isDistrictControl) stage.focus({ preventScroll: true });
    activePointersRef.current.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });

    stage.classList.add('dragging');
    if (activePointersRef.current.size === 1) {
      beginPan(event.pointerId, event.clientX, event.clientY);
    } else if (activePointersRef.current.size === 2) {
      beginPinch();
    }
  };

  const movePointer = useCallback(
    (event: PointerEvent) => {
      const pointer = activePointersRef.current.get(event.pointerId);
      if (!pointer) return;
      pointer.clientX = event.clientX;
      pointer.clientY = event.clientY;

      const pinch = pinchRef.current;
      if (pinch) {
        const first = activePointersRef.current.get(pinch.pointerIds[0]);
        const second = activePointersRef.current.get(pinch.pointerIds[1]);
        const svg = svgRef.current;
        if (!first || !second || !svg) return;

        const distance = Math.max(
          1,
          Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY),
        );
        const mid = clientToSvgPoint(
          svg,
          (first.clientX + second.clientX) / 2,
          (first.clientY + second.clientY) / 2,
        );
        const nextScale = clampScale(pinch.startScale * (distance / pinch.startDistance));
        const ratio = nextScale / pinch.startScale;
        applyView({
          scale: nextScale,
          tx: mid.x + ratio * (pinch.startTx - pinch.startMid.x),
          ty: mid.y + ratio * (pinch.startTy - pinch.startMid.y),
        });
        return;
      }

      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;

      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
      if (!drag.moved) return;

      if (!drag.captured) {
        drag.captured = true;
        try {
          stageRef.current?.setPointerCapture(event.pointerId);
        } catch {
          // Capture is best-effort; panning still works inside the stage.
        }
      }

      applyView({
        scale: viewRef.current.scale,
        tx: drag.baseTx + dx * drag.unitsPerPixel,
        ty: drag.baseTy + dy * drag.unitsPerPixel,
      });
    },
    [applyView],
  );

  useEffect(() => {
    window.addEventListener('pointermove', movePointer);
    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', finishPointer);
    return () => {
      window.removeEventListener('pointermove', movePointer);
      window.removeEventListener('pointerup', finishPointer);
      window.removeEventListener('pointercancel', finishPointer);
    };
  }, [finishPointer, movePointer]);

  const onMapKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const panStep = 70 * (svgRef.current ? getSvgUnitsPerPixel(svgRef.current) : 1);
    const current = viewRef.current;

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      applyView({ ...current, tx: current.tx + panStep });
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      applyView({ ...current, tx: current.tx - panStep });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      applyView({ ...current, ty: current.ty + panStep });
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      applyView({ ...current, ty: current.ty - panStep });
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoomIn();
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      zoomOut();
    } else if (event.key === '0') {
      event.preventDefault();
      resetView();
    }
  };

  const activateDistrict = useCallback(
    (id: string) => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        return;
      }
      coreRefs.current.get(id)?.focus({ preventScroll: true });
      onSelect(id);
      centerOnDistrict(id);
    },
    [centerOnDistrict, onSelect],
  );

  const onDistrictKeyDown = (event: ReactKeyboardEvent<SVGPathElement>, id: string) => {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    event.preventDefault();
    activateDistrict(id);
  };

  const toggleLayer = useCallback((layer: MapLayerKey) => {
    setLayers((current) => ({ ...current, [layer]: !current[layer] }));
  }, []);

  const hinterlandsInteractive = zoomTier !== 'low';

  return (
    <div
      ref={stageRef}
      className={`map-stage zoom-${zoomTier}${selectedId ? ' has-selection' : ''}`}
      role="group"
      aria-label="Panem map viewport. Use arrow keys to pan, plus and minus to zoom, and zero to reset."
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onMapKeyDown}
    >
      <svg
        ref={svgRef}
        className="panem-svg"
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-labelledby={`${titleId} ${descId}`}
      >
        <title id={titleId}>Inhabited Panem map</title>
        <desc id={descId}>
          An approximate map of Panem showing an altered coastline, floodwater, compact district
          cores, production hinterlands, rail corridors, wilderness ruins, and travel routes. Exact
          borders and geography remain uncertain.
        </desc>
        <defs>
          <pattern
            id={hatchId}
            width="26"
            height="26"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-18)"
          >
            <path className="wilderness-hatch-line" d="M0 26 L26 0" />
          </pattern>
          <clipPath id={landClipId}>
            <path d={landmassPath} />
          </clipPath>
        </defs>

        <g ref={contentRef} className="map-content" transform="translate(0 0) scale(1)">
          <rect className="ocean-base" x="-1200" y="-1200" width="3400" height="3200" />
          <path className="landmass" d={landmassPath} />
          <path className="landmass-texture" d={landmassPath} fill={`url(#${hatchId})`} />

          <g className="floodwater-layer" aria-hidden="true">
            {floodwaterPaths.map((d, index) => (
              <path key={`floodwater-${index}`} className="floodwater" d={d} />
            ))}
          </g>

          {layers.production && (
            <g className="hinterland-layer">
              {districtGeographies.map((geo) =>
                geo.hinterland ? (
                  <path
                    key={`hinterland-${geo.districtId}`}
                    className={`production-hinterland${geo.districtId === selectedId ? ' selected' : ''}${
                      highlightedSet.has(geo.districtId) ? ' highlighted' : ''
                    }`}
                    d={geo.hinterland}
                    role="button"
                    tabIndex={hinterlandsInteractive ? 0 : -1}
                    aria-label={districtHinterlandLabel(geo.districtId)}
                    aria-pressed={geo.districtId === selectedId}
                    onClick={() => activateDistrict(geo.districtId)}
                    onKeyDown={(event) => onDistrictKeyDown(event, geo.districtId)}
                  >
                    <title>{geo.hinterlandNote ?? geo.placementNote}</title>
                  </path>
                ) : null,
              )}
            </g>
          )}

          {layers.ruins && (
            <g className="route-layer" aria-hidden="true">
              {routeFeatures.map((feature) => (
                <g key={feature.id} className={`route-feature route-${feature.kind}`}>
                  <title>{feature.label}</title>
                  <path d={feature.d} />
                </g>
              ))}
            </g>
          )}

          {layers.rail && (
            <g className="rail-layer" aria-hidden="true">
              {railLines.map((line) => (
                <g key={line.id} className="rail-corridor">
                  <title>{line.note || `Rail corridor for District ${line.districtId}`}</title>
                  <path d={line.d} />
                </g>
              ))}
            </g>
          )}

          {layers.ruins && (
            <g className="poi-layer" aria-hidden="true">
              {wildernessPois.map((poi) => (
                <g
                  key={poi.id}
                  className={`wilderness-poi poi-${poi.kind}`}
                  transform={`translate(${poi.x} ${poi.y})`}
                >
                  <title>{poi.label}</title>
                  {poi.kind === 'arena' ? (
                    <circle className="poi-marker" r="5" />
                  ) : poi.kind === 'ruin' ? (
                    <path className="poi-marker" d="M-5 4 L0 -5 L5 4 Z" />
                  ) : (
                    <rect className="poi-marker" x="-4" y="-4" width="8" height="8" />
                  )}
                  <g
                    ref={(element) => {
                      if (element) {
                        poiTextRefs.current.set(poi.id, element);
                      } else {
                        poiTextRefs.current.delete(poi.id);
                      }
                    }}
                    className="poi-text"
                    transform="scale(1)"
                  >
                    <text className="poi-label" x="9" y="3">
                      {poi.label}
                    </text>
                    <text className="poi-kind" x="9" y="14">
                      {poi.kind.replace('-', ' ')}
                    </text>
                  </g>
                </g>
              ))}
            </g>
          )}

          {layers.admin && (
            <g className="admin-overlay" aria-hidden="true" clipPath={`url(#${landClipId})`}>
              {capitolClaims.map((claim) => (
                <path
                  key={`admin-${claim.districtId}`}
                  className={`admin-boundary${claim.districtId === selectedId ? ' selected' : ''}`}
                  d={claim.d}
                />
              ))}
            </g>
          )}

          <g className="core-layer">
            {districtGeographies.map((geo) => (
              <path
                key={`core-${geo.districtId}`}
                ref={(element) => {
                  if (element) {
                    coreRefs.current.set(geo.districtId, element);
                  } else {
                    coreRefs.current.delete(geo.districtId);
                  }
                }}
                className={`district-core${geo.districtId === selectedId ? ' selected' : ''}${
                  highlightedSet.has(geo.districtId) ? ' highlighted' : ''
                }`}
                d={geo.core}
                role="button"
                tabIndex={0}
                aria-label={districtCoreLabel(geo.districtId)}
                aria-pressed={geo.districtId === selectedId}
                onClick={() => activateDistrict(geo.districtId)}
                onKeyDown={(event) => onDistrictKeyDown(event, geo.districtId)}
              >
                <title>{geo.placementNote}</title>
              </path>
            ))}
          </g>

          <g className="district-label-layer" aria-hidden="true">
            {districtGeographies.map((geo) => (
              <g
                key={`label-${geo.districtId}`}
                ref={(element) => {
                  if (element) {
                    labelRefs.current.set(geo.districtId, {
                      element,
                      x: geo.labelX,
                      y: geo.labelY,
                    });
                  } else {
                    labelRefs.current.delete(geo.districtId);
                  }
                }}
                className={`district-label${geo.districtId === selectedId ? ' selected' : ''}${
                  highlightedSet.has(geo.districtId) ? ' highlighted' : ''
                }`}
                transform={`translate(${geo.labelX} ${geo.labelY})`}
              >
                <path className="label-leader" d="M0 -8 L0 -1" />
                <rect x="-15" y="-33" width="30" height="24" rx="2" />
                <text x="0" y="-20">
                  {districtShortLabel(geo.districtId)}
                </text>
              </g>
            ))}
          </g>
        </g>
      </svg>

      <MapControls
        layers={layers}
        onToggleLayer={toggleLayer}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onReset={resetView}
        canZoomIn={zoomAbility.in}
        canZoomOut={zoomAbility.out}
      />

      <div className="map-legend" data-map-ui role="group" aria-label="Map legend">
        <div className="legend-title">Legend</div>
        <div className="legend-row">
          <span className="legend-swatch legend-core" aria-hidden="true" />
          <span>Settled core</span>
        </div>
        <div className="legend-row">
          <span className="legend-swatch legend-hinterland" aria-hidden="true" />
          <span>Production zone</span>
        </div>
        <div className="legend-row">
          <span className="legend-swatch legend-rail" aria-hidden="true" />
          <span>Rail corridor</span>
        </div>
        <div className="legend-row">
          <span className="legend-swatch legend-wilderness" aria-hidden="true" />
          <span>Ruin or route</span>
        </div>
        {layers.admin && (
          <div className="legend-row">
            <span className="legend-swatch legend-admin" aria-hidden="true" />
            <span>Capitol administrative overlay</span>
          </div>
        )}
        <div className="legend-scale" title="Approximate scale; Panem has no exact canon geography">
          <span ref={scaleBarRef} className="scale-bar" aria-hidden="true" />
          <span ref={scaleTextRef}>≈500 km</span>
          <span className="scale-note">approx.</span>
        </div>
      </div>

      <div className="map-hint" data-map-ui>
        <strong>Approximate geography.</strong> Coastlines, settlements, corridors, and ruins are
        interpretive, not exact canon borders. Drag, scroll, pinch, or use arrow keys. Enter selects
        a focused district; Escape clears it.
      </div>
    </div>
  );
}
