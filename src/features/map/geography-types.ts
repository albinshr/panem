import type { Source } from '../../types/schema';

export interface DistrictGeography {
  districtId: string;
  core: string;
  labelX: number;
  labelY: number;
  source: Source;
  placementNote: string;
  hinterland?: string;
  hinterlandNote?: string;
}

export interface RailLine {
  id: string;
  districtId: string;
  d: string;
  note: string;
}

export interface CapitolClaim {
  districtId: string;
  d: string;
  source: Source;
  note: string;
}

export type WildernessPoiKind = 'arena' | 'ruin' | 'dead-city';

export interface WildernessPoi {
  id: string;
  kind: WildernessPoiKind;
  x: number;
  y: number;
  label: string;
  source: Source;
  note: string;
}

export type RouteKind = 'rebel-route' | 'covey-route' | 'fence';

export interface RouteFeature {
  id: string;
  kind: RouteKind;
  d: string;
  label: string;
  source: Source;
  note: string;
}
