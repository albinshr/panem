import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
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
import { usePlateEntry } from '../../components/ArchiveMotion';
import HomeMapGuide from '../home/HomeMapGuide';
import AtlasMinimap from './AtlasMinimap';
import AtlasOrientation from './AtlasOrientation';
import DistrictPreviewCard from './DistrictPreviewCard';
import MapFeatureInspector from './MapFeatureInspector';
import MapControls from './MapControls';
import type { MapLayerKey, MapLayerState } from './MapControls';
import type { AtlasMode } from './MapControls';
import {
  ATLAS_LAYER_KEYS,
  ATLAS_MAX_SCALE,
  ATLAS_MIN_SCALE,
  DEFAULT_ATLAS_LAYERS,
  defaultViewportForMode,
  hasAtlasViewportParams,
  parseAtlasUrlState,
  writeAtlasQueryParams,
} from './atlas-url-state';
import { inspectableFeatures, inspectableFeatureById, type MapFeatureDetails } from './inspectable-features';
import { districtNames, districtPaths } from './mapData';
import { getArchiveSnapshot } from '../../data/api';
import { Compass, EngravingDefs, Relief } from './AtlasEngraving';
import './map.scss';

interface Props {
  selectedId: string | null;
  highlightedIds?: string[];
  visitedIds?: string[];
  atlasNote?: string;
  showHomeGuide?: boolean;
  homeEngagement?: ReactNode;
  onReturnToArena?: () => void;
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
const MIN_SCALE = ATLAS_MIN_SCALE;
const MAX_SCALE = ATLAS_MAX_SCALE;
const LOW_DETAIL_BELOW = 0.98;
const HIGH_DETAIL_AT = 2.45;
const MAP_WIDTH_KM = mapKilometersPerViewWidth;
const SCALE_TARGET_PIXELS = 120;
const SCALE_DISTANCES_KM = [100, 200, 500, 1000];
const TOUCH_PREVIEW_SUPPRESS_MS = 700;
const MIN_LABEL_SCREEN_WIDTH = 22;
const LABEL_WIDTH_UNITS = 30;
// These horizontal strips lie seaward of the original district polygons.
// Keeping type and land in one coordinate system preserves that clearance when panning.
const seas = [
  { name: 'Pacific Ocean', x: 99, y: 584, width: 154 },
  { name: 'Atlantic Ocean', x: 780, y: 544, width: 164 },
] as const;
const PAN_MARGIN = 180;
const LAND_BOUNDS = landmassBounds;

function clampScale(scale: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

function clampAxis(value: number, min: number, max: number) {
  if (min > max) return (min + max) / 2;
  return Math.min(max, Math.max(min, value));
}

type LabelAnchor = { element: SVGGElement; x: number; y: number };
type Point = { x: number; y: number };

// Work in CSS pixels: a 22px badge stays 22px even when its whole continent
// fits into a phone's short edge. Only displace labels that collide.
function placeDistrictLabels(labels: ReadonlyMap<string, LabelAnchor>, leaders: ReadonlyMap<string, SVGPathElement>, view: ViewState, unitsPerPixel: number, boost: number, width: number, height: number) {
  const pixel = boost / unitsPerPixel;
  const halfW = 15 * pixel, halfH = 12 * pixel;
  const gapX = halfW * 2 + 2, gapY = halfH * 2 + 2;
  const ox = (width - VIEW_WIDTH / unitsPerPixel) / 2;
  const oy = (height - VIEW_HEIGHT / unitsPerPixel) / 2;
  if (!labels.size) return;
  const anchors = Array.from(labels, ([id, label]) => ({ ...label, id,
    ax: ox + (label.x * view.scale + view.tx) / unitsPerPixel,
    ay: oy + (label.y * view.scale + view.ty) / unitsPerPixel,
  })).sort((a, b) => a.ax - b.ax);
  const west = anchors[0].ax, east = anchors[anchors.length - 1].ax;
  // At postcard scale the labels would blanket all the settlements. Use the
  // water on either side for callouts, if the viewport has room for both.
  const banks = east - west < 5 * gapX && west > 2.5 * gapX && east < width - 2.5 * gapX;
  const placed: Point[] = [];
  for (const [i, {element, id, x, y, ax, ay}] of anchors.entries()) {
    const visible = ax >= 0 && ax <= width && ay >= 0 && ay <= height;
    const xs = (v: number) => visible ? clampAxis(v, halfW + 3, width - halfW - 3) : v;
    const ys = (v: number) => visible ? clampAxis(v, halfH + 3, height - halfH - 3) : v;
    const left = i < anchors.length / 2;
    const natural = banks
      ? { x: xs(left ? west - gapX : east + gapX), y: ys(ay) }
      : { x: xs(ax), y: ys(ay - 21 * pixel) };
    const fits = (px: number, py: number) => placed.every(p => Math.abs(p.x - px) >= gapX - .01 || Math.abs(p.y - py) >= gapY - .01);
    let best = natural;
    if (!fits(best.x, best.y)) {
      // Any nearest free rectangle touches an occupied rectangle on an x or
      // y edge, or keeps its preferred coordinate on that axis.
      const xx = [natural.x, ...placed.flatMap(p => [xs(p.x - gapX), xs(p.x + gapX)])];
      const yy = [natural.y, ...placed.flatMap(p => [ys(p.y - gapY), ys(p.y + gapY)])];
      let cost = Infinity;
      for (const px of xx) for (const py of yy) {
        const distance = (natural.x - px) ** 2 + (natural.y - py) ** 2;
        if (distance >= cost || !fits(px, py) || (banks && (left ? px > natural.x : px < natural.x))) continue;
        const coversMarker = anchors.some(a => Math.abs(a.ax - px) < halfW + 1 && Math.abs(a.ay - py) < halfH + 1);
        const score = distance + (coversMarker ? gapX * gapY : 0);
        if (score < cost) { best = { x: px, y: py }; cost = score; }
      }
    }
    placed.push(best);
    const dx = (best.x - ax) / pixel, dy = (best.y - ay) / pixel;
    element.setAttribute('transform', `translate(${x} ${y}) scale(${boost / view.scale})`);
    element.firstElementChild?.setAttribute('transform', `translate(${dx} ${dy})`);
    const k = boost / view.scale;
    leaders.get(id)?.setAttribute('d', `M${x} ${y}l${(dx - clampAxis(dx, -15, 15)) * k} ${(dy - clampAxis(dy, -12, 12)) * k}`);
  }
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

function screenDistancesToPath(path: SVGPathElement, clientX: number, clientY: number) {
  const matrix = path.getScreenCTM();
  if (!matrix) return { distance: Number.POSITIVE_INFINITY, endDistance: Number.POSITIVE_INFINITY };
  const length = path.getTotalLength();
  const step = Math.max(4, length / 80);
  let nearest = Number.POSITIVE_INFINITY;
  for (let at = 0; at <= length; at += step) {
    const point = path.getPointAtLength(at);
    const screen = new DOMPoint(point.x, point.y).matrixTransform(matrix);
    nearest = Math.min(nearest, Math.hypot(screen.x - clientX, screen.y - clientY));
  }
  const end = path.getPointAtLength(length);
  const endScreen = new DOMPoint(end.x, end.y).matrixTransform(matrix);
  const endDistance = Math.hypot(endScreen.x - clientX, endScreen.y - clientY);
  return { distance: Math.min(nearest, endDistance), endDistance };
}

function isWithinMapUi(target: EventTarget | null) {
  return target instanceof Element && target.closest('[data-map-ui]') !== null;
}

function districtShortLabel(id: string) {
  return id === 'capitol' ? 'C' : id;
}

function VisitStamp({ capitol, x = 0, y = 0 }: { capitol: boolean; x?: number; y?: number }) {
  return (
    <g className={`visited-stamp${capitol ? ' capitol' : ''}`} transform={`translate(${x} ${y})`}>
      {capitol
        ? <path className="stamp-shape stamp-diamond" d="M0 -7 L7 0 L0 7 L-7 0 Z" />
        : <circle className="stamp-shape stamp-circle" r="6.5" />}
      <path className="stamp-check" d="M-3.2 .4 L-.9 2.6 L3.5 -2.7" />
    </g>
  );
}

const initialZoomTier = tierForScale(1);

export default function PanemMap({ selectedId, highlightedIds, visitedIds, onSelect, atlasNote, showHomeGuide = false, homeEngagement, onReturnToArena }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const titleId = `${uid}-panem-map-title`;
  const descId = `${uid}-panem-map-desc`;
  const [mode, setMode] = useState<AtlasMode>('districts');
  const [activeId, setActiveId] = useState(selectedId ?? '1');
  const legacy = mode === 'districts';
  const home = useMemo(() => defaultViewportForMode(mode), [mode]);
  const landClipId = `${uid}-land-clip`;

  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  usePlateEntry(mode, svgRef);
  const contentRef = useRef<SVGGElement>(null);
  const oceanRefs = useRef(new Map<string, SVGTextElement>());
  const coreRefs = useRef(new Map<string, SVGPathElement>());
  const labelRefs = useRef(new Map<string, LabelAnchor>());
  const leaderRefs = useRef(new Map<string, SVGPathElement>());
  const poiTextRefs = useRef(new Map<string, SVGGElement>());
  const scaleBarRef = useRef<HTMLSpanElement>(null);
  const scaleTextRef = useRef<HTMLSpanElement>(null);
  const minimapRectRef = useRef<SVGRectElement>(null);
  const minimapVisibleRef = useRef(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const featureInspectorRef = useRef<HTMLDivElement>(null);
  const featureRefs = useRef(new Map<string, SVGElement>());
  const previewIdRef = useRef<string | null>(null);
  const inspectedFeatureRef = useRef<MapFeatureDetails | null>(null);
  const previewCloseTimerRef = useRef<number | null>(null);
  const previewPressTimerRef = useRef<number | null>(null);
  const suppressPreviewFocusRef = useRef(false);
  const touchPointerDownAtRef = useRef(0);
  const labelLayoutRef = useRef('');
  const viewRef = useRef<ViewState>({ scale: 1, tx: 0, ty: 0 });
  const zoomTierRef = useRef<ZoomTier>(initialZoomTier);
  const dragRef = useRef<DragState | null>(null);
  const pinchRef = useRef<PinchState | null>(null);
  const activePointersRef = useRef(new Map<number, { clientX: number; clientY: number }>());
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);
  const selectedIdRef = useRef(selectedId);
  const requestedFlight = useRef<string | null>(null);
  const flightFrame = useRef<number | null>(null);

  const [zoomTier, setZoomTier] = useState<ZoomTier>(initialZoomTier);
  const [zoomAbility, setZoomAbility] = useState({ in: true, out: true });
  const [minimapVisible, setMinimapVisible] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [inspectedFeature, setInspectedFeature] = useState<MapFeatureDetails | null>(null);
  const [layers, setLayers] = useState<MapLayerState>({ ...DEFAULT_ATLAS_LAYERS });
  const visibleInspectableFeatures = useMemo(
    () => inspectableFeatures.filter((feature) => layers[feature.layer]),
    [layers],
  );
  const [activeFeatureId, setActiveFeatureId] = useState(visibleInspectableFeatures[0]?.id ?? '');
  const [urlRestoreVersion, setUrlRestoreVersion] = useState(0);
  const modeRef = useRef(mode);
  const layersRef = useRef(layers);
  useEffect(() => {
    if (!visibleInspectableFeatures.some((feature) => feature.id === activeFeatureId)) {
      setActiveFeatureId(visibleInspectableFeatures[0]?.id ?? '');
    }
  }, [activeFeatureId, visibleInspectableFeatures]);
  const viewportAutomaticRef = useRef(true);
  const restoredViewportRef = useRef<{ mode: AtlasMode; viewport: ViewState } | null>(null);
  const deferredRestoreRef = useRef<number | null>(null);
  const lastUrlModeRef = useRef(mode);
  const lastUrlRestoreVersionRef = useRef(0);
  const atlasUrlTimerRef = useRef<number | null>(null);

  const highlightedSet = useMemo(() => new Set(highlightedIds ?? []), [highlightedIds]);
  const visitedSet = useMemo(() => new Set(visitedIds ?? []), [visitedIds]);
  const districtRecords = useMemo(() => new Map(getArchiveSnapshot().districts.map((district) => [district.id, district])), []);
  const victorCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const person of getArchiveSnapshot().people) {
      if (person.gamesWon.length > 0 || (person.uncertain ?? []).includes('gamesWon')) {
        counts.set(person.districtId, (counts.get(person.districtId) ?? 0) + 1);
      }
    }
    return counts;
  }, []);

  const cancelPreviewClose = useCallback(() => {
    if (previewCloseTimerRef.current !== null) {
      window.clearTimeout(previewCloseTimerRef.current);
      previewCloseTimerRef.current = null;
    }
  }, []);

  const schedulePreviewClose = useCallback(() => {
    cancelPreviewClose();
    previewCloseTimerRef.current = window.setTimeout(() => {
      previewCloseTimerRef.current = null;
      const active = document.activeElement;
      if (active instanceof Node && previewRef.current?.contains(active)) return;
      previewIdRef.current = null;
      setPreviewId(null);
    }, 160);
  }, [cancelPreviewClose]);

  const showDistrictPreview = useCallback((id: string) => {
    cancelPreviewClose();
    previewIdRef.current = id;
    setPreviewId(id);
  }, [cancelPreviewClose]);

  const closeDistrictPreview = useCallback((restoreFocus = false) => {
    cancelPreviewClose();
    const id = previewIdRef.current;
    previewIdRef.current = null;
    setPreviewId(null);
    if (restoreFocus && id) {
      suppressPreviewFocusRef.current = true;
      coreRefs.current.get(id)?.focus({ preventScroll: true });
      window.setTimeout(() => { suppressPreviewFocusRef.current = false; }, 0);
    }
  }, [cancelPreviewClose]);

  const closeFeatureInspector = useCallback((restoreFocus = false) => {
    const feature = inspectedFeatureRef.current;
    inspectedFeatureRef.current = null;
    setInspectedFeature(null);
    if (restoreFocus && feature) featureRefs.current.get(feature.id)?.focus({ preventScroll: true });
  }, []);

  const inspectFeature = useCallback((feature: MapFeatureDetails) => {
    closeDistrictPreview();
    inspectedFeatureRef.current = feature;
    setInspectedFeature(feature);
  }, [closeDistrictPreview]);

  const cancelPreviewPress = useCallback(() => {
    if (previewPressTimerRef.current !== null) {
      window.clearTimeout(previewPressTimerRef.current);
      previewPressTimerRef.current = null;
    }
  }, []);

  const preventPreviewContextMenu = useCallback((event: ReactMouseEvent<SVGElement>, id: string) => {
    if (previewIdRef.current === id) event.preventDefault();
  }, []);

  const showHoverDistrictPreview = useCallback((id: string) => {
    // Touch taps produce compatibility hover events before the click.
  if (performance.now() - touchPointerDownAtRef.current < TOUCH_PREVIEW_SUPPRESS_MS) return;
    showDistrictPreview(id);
  }, [showDistrictPreview]);

  const startPreviewPress = useCallback((event: ReactPointerEvent<SVGElement>, id: string) => {
    if (event.pointerType === 'mouse') return;
    touchPointerDownAtRef.current = performance.now();
    cancelPreviewPress();
    previewPressTimerRef.current = window.setTimeout(() => {
      previewPressTimerRef.current = null;
      suppressClickRef.current = true;
      setActiveId(id);
      showDistrictPreview(id);
    }, 540);
  }, [cancelPreviewPress, showDistrictPreview]);

  const writeAtlasUrl = useCallback(() => {
    const url = new URL(window.location.href);
    writeAtlasQueryParams(url.searchParams, {
      mode: modeRef.current,
      layers: layersRef.current,
      viewport: viewportAutomaticRef.current ? undefined : viewRef.current,
      homeViewport: defaultViewportForMode(modeRef.current),
      homeViewportImplied: selectedIdRef.current == null,
    });
    const next = `${url.pathname}${url.search}${url.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next !== current) window.history.replaceState(null, '', next);
  }, []);

  const scheduleAtlasUrlSync = useCallback(() => {
    if (atlasUrlTimerRef.current !== null) window.clearTimeout(atlasUrlTimerRef.current);
    atlasUrlTimerRef.current = window.setTimeout(() => {
      atlasUrlTimerRef.current = null;
      writeAtlasUrl();
    }, 140);
  }, [writeAtlasUrl]);

  const flushAtlasUrlSync = useCallback(() => {
    if (atlasUrlTimerRef.current === null) return;
    window.clearTimeout(atlasUrlTimerRef.current);
    atlasUrlTimerRef.current = null;
    writeAtlasUrl();
  }, [writeAtlasUrl]);

  const writeView = useCallback((next: ViewState) => {
    contentRef.current?.setAttribute(
      'transform',
      `translate(${next.tx} ${next.ty}) scale(${next.scale})`,
    );

    const svg = svgRef.current;
    const unitsPerPixel = svg ? getSvgUnitsPerPixel(svg) : 1;
    const width = svg?.clientWidth ?? 0, height = svg?.clientHeight ?? 0;
    const showMinimap = next.scale > defaultViewportForMode(modeRef.current).scale * 1.08;
    if (showMinimap !== minimapVisibleRef.current) {
      minimapVisibleRef.current = showMinimap;
      setMinimapVisible(showMinimap);
    }
    const minimapRect = minimapRectRef.current;
    if (minimapRect) {
      minimapRect.setAttribute('x', String((0 - next.tx) / next.scale));
      minimapRect.setAttribute('y', String((0 - next.ty) / next.scale));
      minimapRect.setAttribute('width', String(VIEW_WIDTH / next.scale));
      minimapRect.setAttribute('height', String(VIEW_HEIGHT / next.scale));
    }
    const layoutKey = `${next.scale}/${unitsPerPixel}/${width}/${height}/${next.tx}/${next.ty}`;
    if (labelLayoutRef.current === layoutKey) return;
    labelLayoutRef.current = layoutKey;
    // Omit a caption if the lettering would be tiny, clipped, or under the
    // compass, plate number or switch. Never move it inland to make it fit.
    if (oceanRefs.current.size) {
      const scale = next.scale / unitsPerPixel;
      for (const sea of seas) {
        const cx = (width - VIEW_WIDTH / unitsPerPixel) / 2 + next.tx / unitsPerPixel + sea.x * scale;
        const cy = (height - VIEW_HEIGHT / unitsPerPixel) / 2 + next.ty / unitsPerPixel + sea.y * scale;
        const margin = sea.width * scale / 2 + 4;
        const fits = width >= 640 && height >= 330 && scale >= .63 && scale <= 1.8 &&
          cx - margin >= 20 && cx + margin <= width - 20 && cy - 20 * scale > 106 && cy + 8 * scale < height - 72;
        oceanRefs.current.get(sea.name)?.setAttribute('visibility', fits ? 'visible' : 'hidden');
      }
    }
    const unscaledLabelWidth = LABEL_WIDTH_UNITS / unitsPerPixel;
    const legibilityBoost = Math.max(1, MIN_LABEL_SCREEN_WIDTH / unscaledLabelWidth);
    const poiInverseScale = legibilityBoost / Math.pow(next.scale, 0.75);
    placeDistrictLabels(labelRefs.current, leaderRefs.current, next, unitsPerPixel, legibilityBoost, width, height);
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
    (next: ViewState, share = false) => {
      if (flightFrame.current !== null) cancelAnimationFrame(flightFrame.current);
      flightFrame.current = null;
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

      if (share) {
        viewportAutomaticRef.current = false;
        scheduleAtlasUrlSync();
      } else {
        viewportAutomaticRef.current = true;
        if (hasAtlasViewportParams(window.location.search)) scheduleAtlasUrlSync();
      }
    },
    [scheduleAtlasUrlSync, writeView],
  );

  const resetViewManually = useCallback(() => {
    applyView(home, true);
  }, [applyView, home]);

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
      }, true);
    },
    [applyView],
  );

  const zoomIn = useCallback(() => {
    zoomAtPoint(MAP_CENTER, 1.35);
  }, [zoomAtPoint]);

  const zoomOut = useCallback(() => {
    zoomAtPoint(MAP_CENTER, 1 / 1.35);
  }, [zoomAtPoint]);

  const centerOnOverviewPoint = useCallback((point: Point) => {
    const scale = viewRef.current.scale;
    applyView({
      scale,
      tx: MAP_CENTER.x - point.x * scale,
      ty: MAP_CENTER.y - point.y * scale,
    }, true);
  }, [applyView]);

  const stepOverview = useCallback((dx: -1 | 0 | 1, dy: -1 | 0 | 1) => {
    const view = viewRef.current;
    const center = {
      x: (MAP_CENTER.x - view.tx) / view.scale,
      y: (MAP_CENTER.y - view.ty) / view.scale,
    };
    centerOnOverviewPoint({
      x: center.x + dx * (VIEW_WIDTH / view.scale) * 0.22,
      y: center.y + dy * (VIEW_HEIGHT / view.scale) * 0.22,
    });
  }, [centerOnOverviewPoint]);

  const centerOverviewMap = useCallback(() => {
    centerOnOverviewPoint(MAP_CENTER);
  }, [centerOnOverviewPoint]);

  const centerOnDistrict = useCallback(
    (id: string, targetScale?: number, fly = false) => {
      const element = coreRefs.current.get(id);
      if (!element) return;

      let bounds: DOMRect;
      try {
        bounds = element.getBBox();
      } catch {
        return;
      }

      const largestSide = Math.max(bounds.width, bounds.height, 1);
      const scale = targetScale ?? Math.min(2.65, Math.max(1.5, 500 / largestSide));
      const centerX = bounds.x + bounds.width / 2;
      const centerY = bounds.y + bounds.height / 2;
      const end = clampView({ scale, tx: MAP_CENTER.x - centerX * scale, ty: MAP_CENTER.y - centerY * scale });
      if (!fly) return applyView(end);
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (motion.matches) return applyView(end);
      const start = viewRef.current;
      if (flightFrame.current !== null) cancelAnimationFrame(flightFrame.current);
      const started = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - started) / 260));
        if (t === 1 || motion.matches) return applyView(end);
        const ease = 1 - (1 - t) ** 3;
        const mix = (a: number, b: number) => a + (b - a) * ease;
        // Update the real SVG transform and gesture origin together. React only
        // needs the final zoom tier, not the intermediate animation frames.
        viewRef.current = { scale: mix(start.scale, end.scale), tx: mix(start.tx, end.tx), ty: mix(start.ty, end.ty) };
        writeView(viewRef.current);
        flightFrame.current = requestAnimationFrame(step);
      };
      flightFrame.current = requestAnimationFrame(step);
    },
    [applyView, writeView],
  );

  useEffect(() => {
    const interrupt = () => {
      if (flightFrame.current !== null) applyView(viewRef.current);
    };
    const inputs = ['pointerdown', 'keydown', 'wheel'] as const;
    inputs.forEach(type => window.addEventListener(type, interrupt, { capture: true, passive: true }));
    return () => {
      inputs.forEach(type => window.removeEventListener(type, interrupt, true));
      if (flightFrame.current !== null) cancelAnimationFrame(flightFrame.current);
      flightFrame.current = null;
    };
  }, [applyView]);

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
    const restoreFromUrl = (notify: boolean) => {
      const parsed = parseAtlasUrlState(window.location.search);
      if (modeRef.current !== parsed.mode) {
        modeRef.current = parsed.mode;
        setMode(parsed.mode);
      }
      if (ATLAS_LAYER_KEYS.some((key) => layersRef.current[key] !== parsed.layers[key])) {
        layersRef.current = parsed.layers;
        setLayers(parsed.layers);
      }
      restoredViewportRef.current = parsed.viewport
        ? { mode: parsed.mode, viewport: parsed.viewport }
        : null;
      if (notify) setUrlRestoreVersion((version) => version + 1);
    };
    restoreFromUrl(false);
    const onPopState = () => restoreFromUrl(true);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    labelLayoutRef.current = '';
    writeView(viewRef.current);
  }, [layers, mode, writeView]);

  useEffect(() => {
    if (restoredViewportRef.current !== null) {
      if (selectedId !== null) setActiveId(selectedId);
      return;
    }
    const fly = requestedFlight.current === selectedId;
    requestedFlight.current = null;
    if (selectedId === null) {
      applyView(defaultViewportForMode(modeRef.current));
      return;
    }
    setActiveId(selectedId);
    centerOnDistrict(selectedId, undefined, fly);
  }, [applyView, centerOnDistrict, selectedId]);

  useEffect(() => {
    const pending = restoredViewportRef.current;
    const modeChanged = lastUrlModeRef.current !== mode;
    const restoreChanged = lastUrlRestoreVersionRef.current !== urlRestoreVersion;
    lastUrlModeRef.current = mode;
    lastUrlRestoreVersionRef.current = urlRestoreVersion;

    if (pending) {
      if (pending.mode !== mode) return;
      restoredViewportRef.current = null;
      if (deferredRestoreRef.current !== null) window.clearTimeout(deferredRestoreRef.current);
      const viewport = pending.viewport;
      // Selection effects from the same popstate can be committed separately;
      // the explicit URL viewport wins after they settle.
      deferredRestoreRef.current = window.setTimeout(() => {
        deferredRestoreRef.current = null;
        applyView(viewport, true);
      }, 0);
      return;
    }
    if (!modeChanged && !restoreChanged) return;
    const id = selectedIdRef.current;
    if (id) centerOnDistrict(id);
    else applyView(defaultViewportForMode(mode));
  }, [applyView, centerOnDistrict, mode, urlRestoreVersion]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const handleResize = () => {
      const id = selectedIdRef.current;
      // Opening a record can narrow the viewport mid-flight. Its SVG viewBox
      // is unchanged, so keep the destination and refresh screen-sized labels.
      if (id && flightFrame.current === null) {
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
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open], [aria-modal="true"]')) {
        if (inspectedFeatureRef.current) {
          event.preventDefault();
          const active = document.activeElement;
          closeFeatureInspector(active instanceof Node && featureInspectorRef.current?.contains(active) === true);
          return;
        }
        if (previewIdRef.current) {
          event.preventDefault();
          const active = document.activeElement;
          closeDistrictPreview(active instanceof Node && previewRef.current?.contains(active) === true);
          return;
        }
        flushAtlasUrlSync();
        onSelect(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeDistrictPreview, closeFeatureInspector, flushAtlasUrlSync, onSelect]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const onWheel = (event: WheelEvent) => {
      if (isWithinMapUi(event.target) || !(event.ctrlKey || event.metaKey || stage.contains(document.activeElement))) return;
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
      if (atlasUrlTimerRef.current !== null) window.clearTimeout(atlasUrlTimerRef.current);
      if (deferredRestoreRef.current !== null) window.clearTimeout(deferredRestoreRef.current);
      if (previewCloseTimerRef.current !== null) window.clearTimeout(previewCloseTimerRef.current);
      if (previewPressTimerRef.current !== null) window.clearTimeout(previewPressTimerRef.current);
      activePointersRef.current.clear();
      dragRef.current = null;
      pinchRef.current = null;
    },
    [],
  );

  const finishPointer = useCallback(
    (event: PointerEvent) => {
      cancelPreviewPress();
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
    [beginPan, beginPinch, cancelPreviewPress, suppressNextClick],
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isWithinMapUi(event.target)) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // Suppress the click emitted by the drag itself, never the next deliberate tap.
    if (activePointersRef.current.size === 0) suppressClickRef.current = false;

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
        }, true);
        return;
      }

      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;

      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (Math.abs(dx) + Math.abs(dy) > 5) {
        drag.moved = true;
        cancelPreviewPress();
      }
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
      }, true);
    },
    [applyView, cancelPreviewPress],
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
    if (isWithinMapUi(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;

    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      if (event.target === event.currentTarget && event.key !== 'Home' && event.key !== 'End') {
        const svg = svgRef.current;
        const step = 48 * (svg ? getSvgUnitsPerPixel(svg) : 1);
        applyView({
          scale: viewRef.current.scale,
          tx: viewRef.current.tx + (event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0),
          ty: viewRef.current.ty + (event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0),
        }, true);
        return;
      }
      const ids = districtPaths.map(d => d.id);
      const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? ids.length - 1 : (ids.indexOf(activeId) + direction + ids.length) % ids.length;
      const id = ids[index];
      setActiveId(id);
      coreRefs.current.get(id)?.focus({ preventScroll: true });
      if (viewRef.current.scale !== home.scale || viewRef.current.tx !== home.tx || viewRef.current.ty !== home.ty) centerOnDistrict(id, viewRef.current.scale);
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoomIn();
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      zoomOut();
    } else if (event.key === '0') {
      event.preventDefault();
      resetViewManually();
    }
  };

  const activateDistrict = useCallback(
    (id: string) => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        return;
      }
      setActiveId(id);
      coreRefs.current.get(id)?.focus({ preventScroll: true });
      closeDistrictPreview();
      closeFeatureInspector();
      if (selectedIdRef.current === id) centerOnDistrict(id, undefined, true);
      else requestedFlight.current = id;
      flushAtlasUrlSync();
      onSelect(id);
    },
    [centerOnDistrict, closeDistrictPreview, closeFeatureInspector, flushAtlasUrlSync, onSelect],
  );

  const onDistrictKeyDown = (event: ReactKeyboardEvent<SVGPathElement>, id: string) => {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    event.preventDefault();
    activateDistrict(id);
  };

  const chooseMode = useCallback((nextMode: AtlasMode) => {
    if (modeRef.current === nextMode) return;
    closeFeatureInspector();
    modeRef.current = nextMode;
    setMode(nextMode);
    scheduleAtlasUrlSync();
  }, [closeFeatureInspector, scheduleAtlasUrlSync]);

  const toggleLayer = useCallback((layer: MapLayerKey) => {
    closeFeatureInspector();
    const next = { ...layersRef.current, [layer]: !layersRef.current[layer] };
    layersRef.current = next;
    setLayers(next);
    scheduleAtlasUrlSync();
  }, [closeFeatureInspector, scheduleAtlasUrlSync]);

  const bindDistrict = (id: string) => ({
    ref: (element: SVGPathElement | null) => { if (element) coreRefs.current.set(id, element); else coreRefs.current.delete(id); },
    role: 'button', tabIndex: activeId === id ? 0 : -1,
    'aria-label': `${id === 'capitol' ? 'The Capitol, seat of government' : `District ${id}, ${districtNames[id]}`}.${visitedSet.has(id) ? ' Archive record visited.' : ''} Open district record`,
    'aria-pressed': selectedId === id,
    'aria-describedby': previewId === id ? 'district-preview-copy' : undefined,
    onFocus: () => {
      setActiveId(id);
      if (suppressPreviewFocusRef.current || performance.now() - touchPointerDownAtRef.current < TOUCH_PREVIEW_SUPPRESS_MS) {
        suppressPreviewFocusRef.current = false;
        return;
      }
      showDistrictPreview(id);
    },
    onBlur: schedulePreviewClose,
    onMouseEnter: () => showHoverDistrictPreview(id),
    onPointerDown: (event: ReactPointerEvent<SVGPathElement>) => startPreviewPress(event, id),
    onContextMenu: (event: ReactMouseEvent<SVGPathElement>) => preventPreviewContextMenu(event, id),
    onClick: () => activateDistrict(id),
    onKeyDown: (event: ReactKeyboardEvent<SVGPathElement>) => onDistrictKeyDown(event, id),
  });
  const inspectNearestLinearFeature = (event: ReactMouseEvent<SVGElement>, fallback: MapFeatureDetails) => {
    const linearFeatures = railLines.some((line) => line.id === fallback.id) ? railLines : routeFeatures;
    let nearest: { id: string; score: number } | null = null;
    for (const linear of linearFeatures) {
      const element = featureRefs.current.get(linear.id);
      if (!(element instanceof SVGPathElement)) continue;
      const { distance, endDistance } = screenDistancesToPath(element, event.clientX, event.clientY);
      // Shared trunk corridors overlap. Near a terminus, prefer the line ending there so each corridor remains selectable.
      const score = distance - Math.max(0, 26 - endDistance) * 2;
      if (!nearest || score < nearest.score) nearest = { id: linear.id, score };
    }
    inspectFeature(inspectableFeatureById.get(nearest?.id ?? fallback.id) ?? fallback);
  };

  const focusNeighborFeature = (currentId: string, key: string) => {
    const ids = visibleInspectableFeatures.map((feature) => feature.id);
    const index = ids.indexOf(currentId);
    if (index < 0) return;
    const nextIndex = key === 'Home'
      ? 0
      : key === 'End'
        ? ids.length - 1
        : (index + (key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1) + ids.length) % ids.length;
    const nextId = ids[nextIndex];
    if (nextId) featureRefs.current.get(nextId)?.focus({ preventScroll: true });
  };

  const bindFeature = (id: string) => {
    const feature = inspectableFeatureById.get(id)!;
    return {
      ref: (element: SVGElement | null) => { if (element) featureRefs.current.set(id, element); else featureRefs.current.delete(id); },
      role: 'button',
      tabIndex: activeFeatureId === id ? 0 : -1,
      'aria-label': `Inspect ${feature.label}`,
      'aria-describedby': inspectedFeature?.id === id ? 'feature-inspector-copy' : undefined,
      'data-feature-id': id,
      onFocus: () => setActiveFeatureId(id),
      onPointerDown: (event: ReactPointerEvent<SVGElement>) => event.stopPropagation(),
      onClick: (event: ReactMouseEvent<SVGElement>) => {
        if (railLines.some((line) => line.id === id) || routeFeatures.some((route) => route.id === id)) inspectNearestLinearFeature(event, feature);
        else inspectFeature(feature);
      },
      onKeyDown: (event: ReactKeyboardEvent<SVGElement>) => {
        if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
          event.preventDefault();
          event.stopPropagation();
          inspectFeature(feature);
        } else if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          event.preventDefault();
          event.stopPropagation();
          focusNeighborFeature(id, event.key);
        }
      },
    };
  };

  const markState = (id: string) => `${selectedId === id ? ' selected' : ''}${highlightedSet.has(id) ? ' highlighted' : ''}${visitedSet.has(id) ? ' visited' : ''}`;
  const previewDistrict = previewId ? districtRecords.get(previewId) : undefined;

  return (
    <section className="atlas" aria-label="Interactive atlas of Panem">
      <div className={`map-stage zoom-${zoomTier}${selectedId ? ' has-selection' : ''} ${mode}`} ref={stageRef}
        role="group" aria-label="Map. When the map is focused, arrow keys pan. When a district is focused, arrow keys move between districts. Enter opens a record. Plus and minus zoom; zero resets."
        tabIndex={0} onPointerDown={onPointerDown} onPointerLeave={(event) => { if (event.pointerType !== 'touch') schedulePreviewClose(); }} onKeyDown={onMapKeyDown}>
        <div className="atlas-modes" data-map-ui role="group" aria-label="Map view">
          <button type="button" aria-pressed={legacy} onClick={() => chooseMode('districts')}>District map</button>
          <button type="button" aria-pressed={!legacy} onClick={() => chooseMode('geography')}>North America</button>
        </div>
        <div className="atlas-frame" aria-hidden="true"/><Compass/>
        <div className="atlas-plate" aria-hidden="true">PLATE {legacy ? 'I' : 'II'}</div>
      <svg
        ref={svgRef}
        className="panem-svg"
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-labelledby={`${titleId} ${descId}`}
      >
        <title id={titleId}>{legacy ? 'Hunger Games district map of Panem' : 'Inhabited North America'}</title>
        <desc id={descId}>{legacy ? 'Thirteen districts and the Capitol in the original fan map.' : 'Settlements, production zones and rail corridors on a North American coastline.'} Placements are approximate.</desc>
        <defs>
          <EngravingDefs id={uid}/>
          <clipPath id={landClipId}>{legacy ? districtPaths.map(p => <path key={p.id} d={p.d}/>) : <path d={landmassPath}/>}</clipPath>
        </defs>
        <g ref={contentRef} className="map-content" transform={`translate(${home.tx} ${home.ty}) scale(${home.scale})`}>
          {legacy ? <>
            <g className="atlas-shore" aria-hidden="true">{districtPaths.map(p => <path key={p.id} d={p.d}/>)}</g>
            {districtPaths.map(p => <path key={p.id} className={`legacy-region district-${p.id}${markState(p.id)}`} d={p.d} {...bindDistrict(p.id)}/>)}
            <g clipPath={`url(#${landClipId})`} className="engraving-overlay" aria-hidden="true">
              <rect width="1000" height="744" fill={`url(#${uid}-contours)`}/><rect width="1000" height="744" fill={`url(#${uid}-grain)`}/><Relief id={uid} mode={mode}/>
            </g>
            <g className="legacy-labels" aria-hidden="true">{districtPaths.map(p => (
              <g key={p.id}>
                <text className="legacy-number" x={p.labelX} y={p.labelY}>
                  {districtShortLabel(p.id)}
                </text>
                {visitedSet.has(p.id) && (
                  <VisitStamp
                    capitol={p.id === 'capitol'}
                    x={p.labelX + (p.id === 'capitol' ? 17 : p.id.length === 2 ? 24 : 17)}
                    y={p.labelY - 18}
                  />
                )}
              </g>
            ))}</g>
            <g className="atlas-sea-names" aria-hidden="true">{seas.map(sea => (
              <text key={sea.name} x={sea.x} y={sea.y} textLength={sea.width} lengthAdjust="spacingAndGlyphs"
                ref={el => { if (el) oceanRefs.current.set(sea.name, el); else oceanRefs.current.delete(sea.name); }}>
                {sea.name}
              </text>
            ))}</g>
          </> : <>
          <path className="atlas-shore" d={landmassPath}/>
          <path className="landmass" d={landmassPath}/>
          <g clipPath={`url(#${landClipId})`} className="engraving-overlay" aria-hidden="true">
            <rect width="1000" height="744" fill={`url(#${uid}-contours)`}/><rect width="1000" height="744" fill={`url(#${uid}-grain)`}/><Relief id={uid} mode={mode}/>
          </g>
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
                    {...bindFeature(`production-${geo.districtId}`)}
                  />
                ) : null,
              )}
            </g>
          )}

          {layers.ruins && (
            <g className="route-layer">
              {routeFeatures.map((feature) => (
                <g key={feature.id} className={`route-feature route-${feature.kind}`}>
                  <path className="route-line" d={feature.d} aria-hidden="true" />
                  <path
                    className="feature-hit route-hit"
                    d={feature.d}
                    fill="none"
                    stroke="#000"
                    strokeOpacity={0}
                    strokeWidth={24}
                    vectorEffect="non-scaling-stroke"
                    {...bindFeature(feature.id)}
                  />
                </g>
              ))}
            </g>
          )}

          {layers.rail && (
            <g className="rail-layer">
              {railLines.map((line) => (
                <g key={line.id} className="rail-corridor">
                  <path className="rail-line" d={line.d} aria-hidden="true" />
                  <path
                    className="feature-hit rail-hit"
                    d={line.d}
                    fill="none"
                    stroke="#000"
                    strokeOpacity={0}
                    strokeWidth={24}
                    vectorEffect="non-scaling-stroke"
                    {...bindFeature(line.id)}
                  />
                </g>
              ))}
            </g>
          )}

          {layers.ruins && (
            <g className="poi-layer">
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
                  <circle
                    className="feature-hit poi-hit"
                    r="8"
                    fill="#000"
                    fillOpacity={0}
                    stroke="#000"
                    strokeOpacity={0}
                    strokeWidth={24}
                    vectorEffect="non-scaling-stroke"
                    {...bindFeature(poi.id)}
                  />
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

          <g aria-hidden="true" className="label-leaders">
            {districtGeographies.map(g => <path key={g.districtId} className="label-leader" d={`M${g.labelX} ${g.labelY}v-9`}
              ref={el => { if (el) leaderRefs.current.set(g.districtId, el); else leaderRefs.current.delete(g.districtId); }}/>) }
          </g>
          <g className="core-layer">
            {districtGeographies.map((geo) => (
              <path
                key={`core-${geo.districtId}`}
                className={`district-core${markState(geo.districtId)}`}
                d={geo.core} {...bindDistrict(geo.districtId)}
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
                className={`district-label${activeId === geo.districtId ? ' kbd-current' : ''}${geo.districtId === selectedId ? ' selected' : ''}${
                  highlightedSet.has(geo.districtId) ? ' highlighted' : ''
                }${visitedSet.has(geo.districtId) ? ' visited' : ''}`}
                transform={`translate(${geo.labelX} ${geo.labelY})`}
                onMouseEnter={() => showHoverDistrictPreview(geo.districtId)}
                onPointerDown={(event) => startPreviewPress(event, geo.districtId)}
                onContextMenu={(event) => preventPreviewContextMenu(event, geo.districtId)}
                onClick={() => activateDistrict(geo.districtId)}
              >
                <g transform="translate(0 -21)">
                  <rect className="district-label-hit" x="-16.5" y="-16.5" width="33" height="33" rx="4" />
                  <rect className="district-label-badge" x="-15" y="-12" width="30" height="24" rx="2" />
                  <text x="0" y="1">{districtShortLabel(geo.districtId)}</text>
                  {visitedSet.has(geo.districtId) && <VisitStamp capitol={geo.districtId === 'capitol'} x={13} y={-10} />}
                </g>
              </g>
            ))}
          </g>
          </>}
        </g>
      </svg>
      <AtlasMinimap
        legacy={legacy}
        visible={minimapVisible}
        rectRef={minimapRectRef}
        onNavigate={centerOnOverviewPoint}
        onStep={stepOverview}
        onHome={centerOverviewMap}
      />
      {showHomeGuide && <AtlasOrientation onShowDistrict={() => activateDistrict('12')} />}
      </div>
      {previewDistrict && <DistrictPreviewCard
        district={previewDistrict}
        victorCount={victorCounts.get(previewDistrict.id) ?? 0}
        cardRef={previewRef}
        onOpen={() => activateDistrict(previewDistrict.id)}
        onDismiss={() => closeDistrictPreview(true)}
        onCancelClose={cancelPreviewClose}
        onScheduleClose={schedulePreviewClose}
      />}
      {inspectedFeature && <MapFeatureInspector
        feature={inspectedFeature}
        cardRef={featureInspectorRef}
        onClose={() => closeFeatureInspector(true)}
      />}
      <MapControls mode={mode} layers={layers} onToggleLayer={toggleLayer} onZoomIn={zoomIn} onZoomOut={zoomOut} onReset={resetViewManually} canZoomIn={zoomAbility.in} canZoomOut={zoomAbility.out} scaleBarRef={scaleBarRef} scaleTextRef={scaleTextRef}/>
      {homeEngagement}
      {showHomeGuide && <HomeMapGuide />}
      {(onReturnToArena || atlasNote) && <div className="atlas-context">{onReturnToArena ? <button type="button" onClick={onReturnToArena}>Back to arena</button> : atlasNote}</div>}
    </section>
  );
}
