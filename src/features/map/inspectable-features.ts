import {
  districtGeographies,
  railLines,
  routeFeatures,
  wildernessPois,
} from './inhabited-geography';

export interface MapFeatureDetails {
  id: string;
  typeLabel: string;
  label: string;
  note: string;
  relatedDistrictId?: string;
  layer: 'production' | 'rail' | 'ruins';
}

function routeType(kind: string) {
  if (kind === 'rebel-route') return 'rebel route';
  if (kind === 'covey-route') return 'Covey route';
  return 'fence';
}

export const inspectableFeatures: MapFeatureDetails[] = [
  ...districtGeographies.flatMap((geo) => geo.hinterland ? [{
    id: `production-${geo.districtId}`,
    typeLabel: 'production zone',
    label: `Production zone for District ${geo.districtId}`,
    note: geo.hinterlandNote ?? geo.placementNote,
    relatedDistrictId: geo.districtId,
    layer: 'production' as const,
  }] : []),
  ...routeFeatures.map((feature) => ({
    id: feature.id,
    typeLabel: routeType(feature.kind),
    label: feature.label,
    note: feature.note,
    layer: 'ruins' as const,
  })),
  ...railLines.map((line) => ({
    id: line.id,
    typeLabel: 'rail corridor',
    label: `Rail corridor for District ${line.districtId}`,
    note: line.note,
    relatedDistrictId: line.districtId,
    layer: 'rail' as const,
  })),
  ...wildernessPois.map((poi) => ({
    id: poi.id,
    typeLabel: poi.kind.replace('-', ' '),
    label: poi.label,
    note: poi.note,
    layer: 'ruins' as const,
  })),
];

export const inspectableFeatureById = new Map(inspectableFeatures.map((feature) => [feature.id, feature]));
