export type AtlasMode = 'districts' | 'geography';
export type AtlasLayerKey = 'production' | 'rail' | 'ruins' | 'admin';
export type AtlasLayerState = Record<AtlasLayerKey, boolean>;

export interface AtlasViewport {
  scale: number;
  tx: number;
  ty: number;
}

export interface ParsedAtlasUrlState {
  mode: AtlasMode;
  layers: AtlasLayerState;
  viewport?: AtlasViewport;
}

export const ATLAS_MIN_SCALE = 0.8;
export const ATLAS_MAX_SCALE = 5.5;
export const ATLAS_LAYER_KEYS: AtlasLayerKey[] = ['production', 'rail', 'ruins', 'admin'];
export const DEFAULT_ATLAS_LAYERS: AtlasLayerState = {
  production: true,
  rail: true,
  ruins: true,
  admin: false,
};

const CONTROLLED_KEYS = ['atlas', 'scale', 'x', 'y', 'layers'] as const;

export function defaultViewportForMode(mode: AtlasMode): AtlasViewport {
  return mode === 'districts'
    ? { scale: 0.93, tx: 40, ty: 32 }
    : { scale: 1.42, tx: -88, ty: -80 };
}

function clampScale(scale: number) {
  return Math.min(ATLAS_MAX_SCALE, Math.max(ATLAS_MIN_SCALE, scale));
}

function isLayerKey(value: string): value is AtlasLayerKey {
  return (ATLAS_LAYER_KEYS as string[]).includes(value);
}

function finiteNumber(value: string | null) {
  if (value === null || value.trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function parseAtlasUrlState(search: string): ParsedAtlasUrlState {
  const params = new URLSearchParams(search);
  const mode = params.get('atlas') === 'geography' ? 'geography' : 'districts';
  let layers = { ...DEFAULT_ATLAS_LAYERS };

  const rawLayers = params.get('layers');
  if (rawLayers !== null) {
    const active = new Set(rawLayers.split(',').map((token) => token.trim()).filter(isLayerKey));
    if (rawLayers.trim() === '' || active.size > 0) {
      layers = Object.fromEntries(ATLAS_LAYER_KEYS.map((key) => [key, active.has(key)])) as AtlasLayerState;
    }
  }

  let viewport: AtlasViewport | undefined;
  if (params.has('scale') || params.has('x') || params.has('y')) {
    const scale = finiteNumber(params.get('scale'));
    const tx = finiteNumber(params.get('x'));
    const ty = finiteNumber(params.get('y'));
    if (scale !== null && scale > 0 && tx !== null && ty !== null) {
      viewport = { scale: clampScale(scale), tx, ty };
    }
  }

  return { mode, layers, viewport };
}

export function hasAtlasViewportParams(search: string) {
  const params = new URLSearchParams(search);
  return params.has('scale') || params.has('x') || params.has('y');
}

function rounded(value: number, digits: number) {
  return Number(value.toFixed(digits));
}

function roundedViewport(viewport: AtlasViewport): AtlasViewport {
  return {
    scale: rounded(viewport.scale, 3),
    tx: rounded(viewport.tx, 1),
    ty: rounded(viewport.ty, 1),
  };
}

function sameViewport(a: AtlasViewport, b: AtlasViewport) {
  return a.scale === b.scale && a.tx === b.tx && a.ty === b.ty;
}

export function writeAtlasQueryParams(params: URLSearchParams, state: {
  mode: AtlasMode;
  layers: AtlasLayerState;
  viewport?: AtlasViewport;
  homeViewport: AtlasViewport;
  homeViewportImplied: boolean;
}) {
  for (const key of CONTROLLED_KEYS) params.delete(key);

  if (state.mode !== 'districts') params.set('atlas', state.mode);

  if (state.viewport) {
    const viewport = roundedViewport(state.viewport);
    const home = roundedViewport(state.homeViewport);
    if (!state.homeViewportImplied || !sameViewport(viewport, home)) {
      params.set('scale', String(viewport.scale));
      params.set('x', String(viewport.tx));
      params.set('y', String(viewport.ty));
    }
  }

  if (ATLAS_LAYER_KEYS.some((key) => state.layers[key] !== DEFAULT_ATLAS_LAYERS[key])) {
    params.set('layers', ATLAS_LAYER_KEYS.filter((key) => state.layers[key]).join(','));
  }
}

export function atlasQueryString(search: string) {
  const source = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const key of CONTROLLED_KEYS) {
    if (source.has(key)) kept.set(key, source.get(key) ?? '');
  }
  return kept.toString();
}

export function withAtlasQuery(path: string, currentSearch: string) {
  const query = atlasQueryString(currentSearch);
  if (!query) return path;
  const hashIndex = path.indexOf('#');
  const base = hashIndex === -1 ? path : path.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : path.slice(hashIndex);
  return `${base}${base.includes('?') ? '&' : '?'}${query}${hash}`;
}
