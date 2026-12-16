import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoAlbers, geoClipRectangle, geoPath } from 'd3-geo';
import type { GeoContext } from 'd3-geo';
import type { Geometry as GeoJsonGeometry, Polygon as GeoJsonPolygon } from 'geojson';
import { merge } from 'topojson-client';
import type {
  GeometryCollection,
  MultiPolygon as TopoMultiPolygon,
  Polygon as TopoPolygon,
  Topology,
} from 'topojson-specification';

type LonLat = [number, number];
type ScreenPoint = [number, number];
type SourceName = 'canon' | 'fanon' | 'theory';

interface CountryProperties {
  name?: string;
}

type CountryGeometry = TopoPolygon<CountryProperties> | TopoMultiPolygon<CountryProperties>;
type CountryTopology = Topology<{ countries: GeometryCollection<CountryProperties> }>;

interface CapturedRing {
  points: ScreenPoint[];
  closed: boolean;
}

interface DistrictSpec {
  id: string;
  lon: number;
  lat: number;
  source: SourceName;
  placementNote: string;
  rx: number;
  ry: number;
  rotation: number;
  hinterland?: LonLat[];
  hinterlandNote?: string;
}

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, '..');
const outputPath = resolve(repoRoot, 'src/features/map/inhabited-geography.ts');
const worldAtlasPath = resolve(repoRoot, 'node_modules/world-atlas/countries-50m.json');

const radians = Math.PI / 180;

// Regional scope: the inhabited map needs populated Canada, the United States,
// Mexico, northern Central America, and the visible Caribbean edge.
// The straight northern and western edges are map scope, not proposed borders.
const clipWest = -132;
const clipSouth = 13;
const clipEast = -52;
const clipNorth = 58;
const centralMeridianRotation = 98;

const projection = geoAlbers()
  .rotate([centralMeridianRotation, 0])
  .center([0, 43])
  .parallels([24, 54])
  .precision(1)
  .preclip(
    geoClipRectangle(
      (clipWest + centralMeridianRotation) * radians,
      clipSouth * radians,
      (clipEast + centralMeridianRotation) * radians,
      clipNorth * radians,
    ),
  );

const topology = JSON.parse(readFileSync(worldAtlasPath, 'utf8')) as CountryTopology;
const northAmericanCountries = new Set([
  'Canada',
  'United States of America',
  'Mexico',
  'Guatemala',
  'Belize',
  'Honduras',
  'El Salvador',
  'Nicaragua',
  'Costa Rica',
  'Panama',
  'Cuba',
  'Bahamas',
  'Haiti',
  'Dominican Rep.',
  'Jamaica',
  'Puerto Rico',
]);

const countryGeometries = topology.objects.countries.geometries.filter(
  (geometry): geometry is CountryGeometry => {
    const properties = geometry.properties as CountryProperties | undefined;
    return (
      (geometry.type === 'Polygon' || geometry.type === 'MultiPolygon') &&
      northAmericanCountries.has(String(properties?.name))
    );
  },
);

if (countryGeometries.length !== northAmericanCountries.size) {
  const found = new Set(countryGeometries.map((geometry) => String(geometry.properties?.name)));
  const missing = [...northAmericanCountries].filter((name) => !found.has(name));
  throw new Error(`world-atlas country selection failed; missing: ${missing.join(', ')}`);
}

const northAmerica = merge(topology, countryGeometries as Array<TopoPolygon | TopoMultiPolygon>);
projection.fitExtent(
  [
    [15, 15],
    [985, 729],
  ],
  northAmerica,
);

function formatNumber(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

function distance(a: ScreenPoint, b: ScreenPoint): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function haversineKm(a: LonLat, b: LonLat): number {
  const earthRadiusKm = 6371;
  const dLat = (b[1] - a[1]) * radians;
  const dLon = (b[0] - a[0]) * radians;
  const lat1 = a[1] * radians;
  const lat2 = b[1] * radians;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(h));
}

function perpendicularDistance(point: ScreenPoint, start: ScreenPoint, end: ScreenPoint): number {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return distance(point, start);
  const area = Math.abs(dx * (start[1] - point[1]) - (start[0] - point[0]) * dy);
  return area / Math.sqrt(lengthSquared);
}

function dedupePoints(points: ScreenPoint[]): ScreenPoint[] {
  const result: ScreenPoint[] = [];
  for (const point of points) {
    const previous = result[result.length - 1];
    if (!previous || distance(previous, point) > 0.05) result.push(point);
  }
  return result;
}

function rdp(points: ScreenPoint[], tolerance: number): ScreenPoint[] {
  if (points.length <= 2) return points;
  const first = points[0];
  const last = points[points.length - 1];
  let maxDistance = 0;
  let maxIndex = 0;

  for (let index = 1; index < points.length - 1; index += 1) {
    const currentDistance = perpendicularDistance(points[index], first, last);
    if (currentDistance > maxDistance) {
      maxDistance = currentDistance;
      maxIndex = index;
    }
  }

  if (maxDistance <= tolerance) return [first, last];
  const left = rdp(points.slice(0, maxIndex + 1), tolerance);
  const right = rdp(points.slice(maxIndex), tolerance);
  return [...left.slice(0, -1), ...right];
}

function polygonArea(points: ScreenPoint[]): number {
  let area = 0;
  for (let index = 0; index < points.length; index += 1) {
    const next = points[(index + 1) % points.length];
    area += points[index][0] * next[1] - next[0] * points[index][1];
  }
  return area / 2;
}

function simplifyClosedRing(points: ScreenPoint[], tolerance: number, minimumArea: number): ScreenPoint[] | null {
  const deduped = dedupePoints(points);
  if (deduped.length > 1 && distance(deduped[0], deduped[deduped.length - 1]) <= 0.05) deduped.pop();
  if (deduped.length < 3 || Math.abs(polygonArea(deduped)) < minimumArea) return null;
  if (deduped.length <= 5) return deduped;

  const closed = [...deduped, deduped[0]];
  const simplified = rdp(closed, tolerance).slice(0, -1);
  return simplified.length >= 3 ? simplified : deduped;
}

function simplifyOpenLine(points: ScreenPoint[], tolerance: number): ScreenPoint[] {
  const deduped = dedupePoints(points);
  return deduped.length <= 2 ? deduped : rdp(deduped, tolerance);
}

function pathFromPoints(points: ScreenPoint[], closed: boolean): string {
  const [first, ...rest] = points;
  let output = `M${formatNumber(first[0])} ${formatNumber(first[1])}`;
  for (const point of rest) output += `L${formatNumber(point[0])} ${formatNumber(point[1])}`;
  return closed ? `${output}Z` : output;
}

function captureGeometry(geometry: GeoJsonGeometry): CapturedRing[] {
  const rings: CapturedRing[] = [];
  let current: CapturedRing | null = null;
  const context: GeoContext = {
    arc() {
      throw new Error('arc output is not supported by the geometry capture context');
    },
    beginPath() {},
    closePath() {
      if (current) current.closed = true;
      current = null;
    },
    lineTo(x, y) {
      if (!current) throw new Error('lineTo received before moveTo');
      current.points.push([x, y]);
    },
    moveTo(x, y) {
      current = { points: [[x, y]], closed: false };
      rings.push(current);
    },
  };

  geoPath<GeoJsonGeometry>(projection, context)(geometry);
  return rings;
}

function capturedRingsToPath(
  rings: CapturedRing[],
  tolerance: number,
  minimumArea: number,
): string {
  const parts: string[] = [];
  for (const ring of rings) {
    const simplified = ring.closed
      ? simplifyClosedRing(ring.points, tolerance, minimumArea)
      : simplifyOpenLine(ring.points, tolerance);
    if (simplified && simplified.length >= (ring.closed ? 3 : 2)) {
      parts.push(pathFromPoints(simplified, ring.closed));
    }
  }
  return parts.join('');
}

function lonLatRingArea(ring: LonLat[]): number {
  let area = 0;
  for (let index = 0; index < ring.length; index += 1) {
    const next = ring[(index + 1) % ring.length];
    area += ring[index][0] * next[1] - next[0] * ring[index][1];
  }
  return area / 2;
}

function clockwiseForD3(ring: LonLat[]): LonLat[] {
  // d3-geo treats small spherical polygons as clockwise in longitude/latitude order.
  return lonLatRingArea(ring) < 0 ? ring : [...ring].reverse();
}

function closeLonLatRing(ring: LonLat[]): LonLat[] {
  const first = ring[0];
  const last = ring[ring.length - 1];
  return first[0] === last[0] && first[1] === last[1] ? ring : [...ring, first];
}

function projectedPolygonPath(name: string, ring: LonLat[], tolerance = 0.8): string {
  const geometry: GeoJsonPolygon = {
    type: 'Polygon',
    coordinates: [closeLonLatRing(clockwiseForD3(ring))],
  };
  const path = capturedRingsToPath(captureGeometry(geometry), tolerance, 0.4);
  if (!path) throw new Error(`${name} produced an empty polygon path`);
  return path;
}

function projectedLakeHolePath(name: string, ring: LonLat[]): string {
  const geometry: GeoJsonPolygon = {
    type: 'Polygon',
    coordinates: [closeLonLatRing(clockwiseForD3(ring))],
  };
  const parts: string[] = [];
  for (const captured of captureGeometry(geometry)) {
    const simplified = simplifyClosedRing(captured.points, 0.55, 0.2);
    if (!simplified) continue;
    // The mainland rings have positive signed area in screen coordinates.
    // Reversing small lake rings makes them holes under SVG's default nonzero rule.
    const oriented = polygonArea(simplified) > 0 ? [...simplified].reverse() : simplified;
    parts.push(pathFromPoints(oriented, true));
  }
  const path = parts.join('');
  if (!path) throw new Error(`${name} produced an empty lake hole path`);
  return path;
}

function projectPoint(point: LonLat): ScreenPoint {
  const projected = projection(point);
  if (!projected) throw new Error(`point outside projection clip: ${point.join(',')}`);
  return [projected[0], projected[1]];
}

function clipToBisector(
  polygon: ScreenPoint[],
  center: ScreenPoint,
  other: ScreenPoint,
): ScreenPoint[] {
  const a = 2 * (other[0] - center[0]);
  const b = 2 * (other[1] - center[1]);
  const limit = other[0] ** 2 + other[1] ** 2 - center[0] ** 2 - center[1] ** 2;
  const value = (point: ScreenPoint) => a * point[0] + b * point[1] - limit;
  const output: ScreenPoint[] = [];

  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index];
    const next = polygon[(index + 1) % polygon.length];
    const currentValue = value(current);
    const nextValue = value(next);
    const currentInside = currentValue <= 0;
    const nextInside = nextValue <= 0;

    if (currentInside) output.push(current);
    if (currentInside !== nextInside) {
      const ratio = currentValue / (currentValue - nextValue);
      output.push([
        current[0] + (next[0] - current[0]) * ratio,
        current[1] + (next[1] - current[1]) * ratio,
      ]);
    }
  }
  return output;
}

function voronoiCell(center: ScreenPoint, centers: ScreenPoint[]): ScreenPoint[] {
  let cell: ScreenPoint[] = [
    [-240, -240],
    [1240, -240],
    [1240, 984],
    [-240, 984],
  ];
  for (const other of centers) {
    if (other === center) continue;
    cell = clipToBisector(cell, center, other);
    if (cell.length === 0) break;
  }
  return cell;
}

function smoothPath(points: ScreenPoint[]): string {
  if (points.length < 2) throw new Error('smoothPath needs at least two points');
  if (points.length === 2) return pathFromPoints(points, false);

  let output = `M${formatNumber(points[0][0])} ${formatNumber(points[0][1])}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[Math.max(0, index - 1)];
    const current = points[index];
    const next = points[index + 1];
    const afterNext = points[Math.min(points.length - 1, index + 2)];
    const controlOne: ScreenPoint = [
      current[0] + (next[0] - previous[0]) / 6,
      current[1] + (next[1] - previous[1]) / 6,
    ];
    const controlTwo: ScreenPoint = [
      next[0] - (afterNext[0] - current[0]) / 6,
      next[1] - (afterNext[1] - current[1]) / 6,
    ];
    output += `C${formatNumber(controlOne[0])} ${formatNumber(controlOne[1])} ${formatNumber(controlTwo[0])} ${formatNumber(controlTwo[1])} ${formatNumber(next[0])} ${formatNumber(next[1])}`;
  }
  return output;
}

function smoothLonLatLine(points: LonLat[]): string {
  return smoothPath(points.map(projectPoint));
}

function irregularPolygonPath(
  center: ScreenPoint,
  rx: number,
  ry: number,
  rotationDegrees: number,
  variant: number,
): string {
  const multipliers = [1, 0.88, 1.04, 0.92, 0.98, 0.84, 1.02, 0.9];
  const points: ScreenPoint[] = Array.from({ length: multipliers.length }, (_unused, index) => {
    const angle = (rotationDegrees + index * 45) * radians;
    const shapedMultiplier = multipliers[(index + variant) % multipliers.length];
    return [
      center[0] + Math.cos(angle) * rx * shapedMultiplier,
      center[1] + Math.sin(angle) * ry * shapedMultiplier,
    ];
  });
  return pathFromPoints(points, true);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

const districtSpecs: DistrictSpec[] = [
  {
    id: 'capitol',
    lon: -111.89,
    lat: 40.76,
    source: 'canon',
    rx: 10.5,
    ry: 7.4,
    rotation: -8,
    placementNote:
      'Canon places the Capitol in the Rocky Mountains. The exact Salt Lake City site is a fan inference; Denver remains the main alternative.',
  },
  {
    id: '1',
    lon: -110.3,
    lat: 46.6,
    source: 'theory',
    rx: 8.6,
    ry: 6.2,
    rotation: 17,
    placementNote:
      'A Montana minerals and gems core is speculative and disputed. It is kept separate from the grain plains because luxury production does not itself imply a large territory.',
  },
  {
    id: '2',
    lon: -104.82,
    lat: 38.83,
    source: 'fanon',
    rx: 8.8,
    ry: 6.4,
    rotation: 29,
    placementNote:
      'Colorado Springs and Cheyenne Mountain are a common inference because the Nut echoes NORAD. The books do not name the site.',
  },
  {
    id: '3',
    lon: -83.1,
    lat: 42.3,
    source: 'fanon',
    rx: 8.2,
    ry: 6,
    rotation: -22,
    placementNote:
      'A compact Great Lakes electronics and manufacturing core is fanon, not canon. It uses the industrial belt as a logical factory location.',
  },
  {
    id: '4',
    lon: -122.65,
    lat: 37.77,
    source: 'fanon',
    rx: 8.6,
    ry: 6.2,
    rotation: 10,
    placementNote:
      'San Francisco and the flooded Central Valley are a visible fan-cartography solution for a maritime district. Canon evidence for the exact coast is thin.',
    hinterland: [
      [-126.0, 41.0],
      [-124.6, 39.4],
      [-124.0, 37.2],
      [-123.3, 35.6],
      [-121.7, 35.0],
      [-119.4, 35.0],
      [-120.2, 36.5],
      [-121.3, 38.0],
      [-122.1, 39.4],
      [-123.2, 40.6],
    ],
    hinterlandNote:
      'Schematic maritime and flooded-valley working zone linking the San Francisco core to offshore fisheries and the inland sea. It is not a canon border.',
  },
  {
    id: '5',
    lon: -114.74,
    lat: 36.02,
    source: 'theory',
    rx: 8.3,
    ry: 6.1,
    rotation: -31,
    placementNote:
      'The Hoover Dam and Colorado River corridor is a speculative power-district core. Nearby desert solar arrays explain land-intensive generation without giving the district a large continuous footprint.',
  },
  {
    id: '6',
    lon: -87.65,
    lat: 41.85,
    source: 'fanon',
    rx: 8.4,
    ry: 6.2,
    rotation: 6,
    placementNote:
      'Chicago is a logical fanon transportation core because of surviving rail convergence. The books do not fix District 6 there.',
  },
  {
    id: '7',
    lon: -122.3,
    lat: 47.1,
    source: 'fanon',
    rx: 8.6,
    ry: 6.2,
    rotation: -14,
    placementNote:
      'Western Washington is a common inference for the lumber district: wet forests, sawmill towns, ports, and rail all fit. The exact site remains unknown.',
    hinterland: [
      [-125.2, 49.7],
      [-123.8, 50.2],
      [-122.0, 49.7],
      [-121.1, 48.4],
      [-121.3, 46.7],
      [-122.0, 45.5],
      [-123.7, 45.6],
      [-124.9, 46.8],
    ],
    hinterlandNote:
      'Schematic timber-shed across western Washington forests, sawmill ports, and rail valleys. It represents production land, not continuous dense settlement.',
  },
  {
    id: '8',
    lon: -79.2,
    lat: 35.4,
    source: 'fanon',
    rx: 8.4,
    ry: 6.1,
    rotation: 22,
    placementNote:
      'A Carolina Piedmont textile core is fanon chosen for its mill history. It also keeps Bonnie and Twill’s flight toward District 12 geographically plausible without fixing a canon route.',
  },
  {
    id: '9',
    lon: -100.3,
    lat: 47.4,
    source: 'fanon',
    rx: 8.5,
    ry: 6.1,
    rotation: -4,
    placementNote:
      'The northern grain plains are a common inference. The population core stays compact while fields and farm hamlets spread through the hinterland.',
    hinterland: [
      [-106.0, 49.5],
      [-100.0, 50.0],
      [-94.5, 49.0],
      [-93.2, 46.5],
      [-95.5, 43.2],
      [-100.0, 42.7],
      [-104.5, 44.0],
      [-106.5, 46.5],
    ],
    hinterlandNote:
      'Schematic northern grain belt across the Dakotas and the prairie-Canada edge. It shows fields and farm hamlets, not a continuous urban population.',
  },
  {
    id: '10',
    lon: -98.6,
    lat: 34.8,
    source: 'fanon',
    rx: 8.7,
    ry: 6.3,
    rotation: 15,
    placementNote:
      'Texas-Oklahoma livestock country is a common inference. The compact core can represent railheads, stockyards, barracks, and processing plants.',
    hinterland: [
      [-104.0, 37.0],
      [-100.0, 38.0],
      [-96.0, 36.7],
      [-94.6, 33.8],
      [-96.2, 30.5],
      [-99.8, 29.3],
      [-103.0, 31.5],
      [-105.0, 34.5],
    ],
    hinterlandNote:
      'Schematic Texas-Oklahoma grazing country. It is large because livestock production needs land, not because the district is densely settled throughout.',
  },
  {
    id: '11',
    lon: -88.8,
    lat: 34.6,
    source: 'fanon',
    rx: 8.6,
    ry: 6.2,
    rotation: -18,
    placementNote:
      'A lower Mississippi and southeastern agriculture core is a common inference. This core sits on surviving uplands east of the schematic embayment flood.',
    hinterland: [
      [-92.5, 36.5],
      [-89.2, 37.2],
      [-85.4, 35.8],
      [-82.7, 33.8],
      [-84.2, 31.8],
      [-87.5, 31.2],
      [-90.0, 32.0],
      [-91.8, 33.8],
    ],
    hinterlandNote:
      'Schematic field, orchard, and farm-hamlet zone across the lower Mississippi valley and southeastern uplands. Parts intentionally cross the post-flood lowlands.',
  },
  {
    id: '12',
    lon: -80.9,
    lat: 38.2,
    source: 'canon',
    rx: 8.3,
    ry: 6.1,
    rotation: 8,
    placementNote:
      'Canon places District 12 in Appalachia. The West Virginia core fits coal seams and a small walkable settlement, but the exact county is fan inference.',
  },
  {
    id: '13',
    lon: -75.8,
    lat: 43.0,
    source: 'theory',
    rx: 8.5,
    ry: 6.2,
    rotation: -12,
    placementNote:
      'Upstate New York is a disputed theory. The Adirondack edge gives the district mountains, graphite associations, concealment, and surviving military-infrastructure logic.',
  },
];

const districtCenters = new Map<string, LonLat>();
for (const district of districtSpecs) districtCenters.set(district.id, [district.lon, district.lat]);

// Natural Earth's country union treats the Great Lakes as national territory.
// These compact hand-authored cutouts restore the five lakes at map scale.
// They are schematic shorelines, not bathymetry or a second data source.
const lakeSpecs: Array<{ id: string; ring: LonLat[] }> = [
  {
    id: 'lake-superior',
    ring: [
      [-92.1, 46.7],
      [-91.2, 46.9],
      [-90.2, 47.1],
      [-89.0, 47.7],
      [-87.8, 48.1],
      [-86.5, 47.8],
      [-85.3, 47.2],
      [-84.4, 46.6],
      [-85.1, 46.4],
      [-86.4, 46.5],
      [-87.7, 46.7],
      [-89.0, 46.6],
      [-90.3, 46.6],
      [-91.4, 46.5],
    ],
  },
  {
    id: 'lake-michigan',
    ring: [
      [-88.1, 41.6],
      [-87.5, 41.7],
      [-87.1, 42.5],
      [-86.8, 43.5],
      [-86.5, 44.6],
      [-85.8, 45.5],
      [-85.0, 46.0],
      [-84.6, 45.7],
      [-85.0, 44.8],
      [-85.5, 43.8],
      [-85.9, 42.7],
      [-86.4, 41.8],
    ],
  },
  {
    id: 'lake-huron',
    ring: [
      [-84.6, 43.1],
      [-84.0, 43.9],
      [-83.0, 44.6],
      [-81.9, 45.3],
      [-80.6, 46.0],
      [-79.8, 45.8],
      [-80.3, 45.2],
      [-81.2, 44.8],
      [-82.2, 44.2],
      [-82.8, 43.6],
      [-83.6, 43.2],
    ],
  },
  {
    id: 'lake-erie',
    ring: [
      [-83.1, 41.5],
      [-82.2, 41.4],
      [-81.1, 41.5],
      [-80.1, 41.8],
      [-79.1, 42.1],
      [-78.8, 42.3],
      [-80.0, 42.4],
      [-81.3, 42.2],
      [-82.4, 42.0],
      [-83.1, 41.8],
    ],
  },
  {
    id: 'lake-ontario',
    ring: [
      [-79.8, 43.4],
      [-78.8, 43.3],
      [-77.8, 43.4],
      [-76.7, 43.6],
      [-76.0, 43.9],
      [-77.1, 44.0],
      [-78.3, 43.8],
      [-79.3, 43.7],
    ],
  },
];

const floodwaterSpecs: Array<{ id: string; ring: LonLat[] }> = [
  {
    id: 'florida',
    ring: [
      [-88.3, 31.5],
      [-85.5, 31.3],
      [-83.5, 30.7],
      [-81.8, 29.0],
      [-80.0, 26.0],
      [-79.6, 24.6],
      [-81.5, 24.0],
      [-83.4, 25.8],
      [-84.8, 27.5],
      [-86.0, 29.2],
      [-88.0, 29.7],
    ],
  },
  {
    id: 'texas-gulf-coast',
    ring: [
      [-97.9, 27.8],
      [-95.0, 28.9],
      [-93.8, 29.8],
      [-94.8, 30.7],
      [-96.7, 31.0],
      [-98.7, 29.7],
      [-99.3, 28.6],
    ],
  },
  {
    id: 'mississippi-embayment',
    ring: [
      [-93.2, 29.3],
      [-92.0, 28.8],
      [-90.0, 29.3],
      [-88.8, 30.3],
      [-89.0, 31.8],
      [-89.3, 33.5],
      [-89.7, 35.0],
      [-90.2, 36.5],
      [-91.1, 37.0],
      [-91.4, 36.0],
      [-91.9, 34.2],
      [-92.4, 32.5],
      [-92.8, 31.0],
    ],
  },
  {
    id: 'south-atlantic-coastal-plain',
    ring: [
      [-81.8, 31.5],
      [-79.7, 31.8],
      [-78.3, 33.0],
      [-77.6, 34.2],
      [-78.4, 35.0],
      [-80.0, 35.2],
      [-81.8, 34.0],
      [-82.7, 32.8],
      [-82.6, 31.8],
    ],
  },
  {
    id: 'chesapeake-delmarva',
    ring: [
      [-77.8, 34.3],
      [-76.2, 35.0],
      [-75.0, 36.0],
      [-74.2, 37.2],
      [-74.0, 38.7],
      [-74.6, 39.8],
      [-75.4, 40.2],
      [-76.4, 39.5],
      [-77.2, 38.3],
      [-77.8, 36.8],
      [-78.1, 35.4],
    ],
  },
  {
    id: 'california-central-valley',
    ring: [
      [-122.1, 38.8],
      [-121.6, 39.6],
      [-121.0, 39.0],
      [-120.2, 37.8],
      [-119.2, 35.8],
      [-118.7, 35.1],
      [-119.5, 35.0],
      [-120.2, 36.2],
      [-121.0, 37.2],
      [-121.8, 37.8],
      [-122.3, 38.2],
    ],
  },
  {
    id: 'mexican-gulf-coast',
    ring: [
      [-98.0, 26.0],
      [-97.4, 24.5],
      [-97.0, 22.5],
      [-96.4, 19.5],
      [-95.8, 18.7],
      [-96.4, 18.3],
      [-97.2, 19.5],
      [-97.8, 21.5],
      [-98.3, 23.8],
      [-98.6, 25.8],
    ],
  },
  {
    id: 'yucatan-belize-lowlands',
    ring: [
      [-91.8, 18.0],
      [-90.5, 18.5],
      [-88.5, 18.0],
      [-87.2, 17.5],
      [-86.5, 18.8],
      [-86.8, 20.5],
      [-88.0, 21.6],
      [-90.0, 21.5],
      [-91.2, 20.5],
      [-92.0, 19.2],
    ],
  },
  {
    id: 'northern-bahamas',
    ring: [
      [-80.0, 26.7],
      [-78.1, 26.8],
      [-75.9, 25.8],
      [-76.6, 25.0],
      [-78.7, 25.8],
      [-80.1, 26.4],
    ],
  },
  {
    id: 'central-bahamas',
    ring: [
      [-77.4, 25.1],
      [-75.0, 24.0],
      [-73.9, 22.9],
      [-74.8, 22.5],
      [-76.5, 23.6],
    ],
  },
  {
    id: 'turks-caicos-low-cays',
    ring: [
      [-73.7, 22.0],
      [-72.5, 22.2],
      [-71.7, 21.5],
      [-72.8, 21.2],
      [-73.9, 21.6],
    ],
  },
];

function railLine(districtId: string, intermediate: LonLat[], note: string) {
  const capitol = districtCenters.get('capitol');
  const district = districtCenters.get(districtId);
  if (!capitol || !district) throw new Error(`missing rail endpoint for district ${districtId}`);
  return {
    id: `rail-d${districtId}`,
    districtId,
    d: smoothLonLatLine([capitol, ...intermediate, district]),
    note,
  };
}

const railLines = [
  railLine(
    '1',
    [
      [-112.4, 42.6],
      [-112.7, 44.4],
      [-112.0, 45.8],
    ],
    'Approximate corridor through the Idaho and Montana rail valleys; schematic, not surveyed track.',
  ),
  railLine(
    '2',
    [
      [-110.9, 41.3],
      [-108.2, 41.6],
      [-104.9, 41.1],
      [-104.8, 39.8],
    ],
    'Approximate Overland Route proxy through Wyoming, then south along the Front Range toward Cheyenne Mountain.',
  ),
  railLine(
    '3',
    [
      [-110.8, 41.4],
      [-105.5, 41.2],
      [-100.8, 41.1],
      [-95.9, 41.3],
      [-91.5, 41.7],
      [-87.7, 41.9],
      [-84.5, 42.2],
    ],
    'Approximate transcontinental and Great Lakes rail proxy. It intentionally shares trunk mileage with the District 6 corridor.',
  ),
  railLine(
    '4',
    [
      [-112.2, 41.5],
      [-114.5, 41.0],
      [-117.0, 40.5],
      [-119.8, 39.5],
      [-121.5, 38.4],
      [-122.8, 38.0],
    ],
    'Approximate Central Pacific proxy across Nevada, the Sierra crossing, Sacramento, and the bay shore.',
  ),
  railLine(
    '5',
    [
      [-111.7, 38.8],
      [-112.7, 37.5],
      [-114.2, 36.7],
    ],
    'Approximate southern Utah and Las Vegas rail proxy ending at the Colorado River power corridor.',
  ),
  railLine(
    '6',
    [
      [-110.9, 41.3],
      [-107.5, 41.4],
      [-103.8, 41.2],
      [-100.8, 41.1],
      [-97.0, 41.2],
      [-93.6, 41.6],
      [-90.5, 41.8],
    ],
    'Approximate Overland Route and Iowa rail proxy toward the Chicago transportation core.',
  ),
  railLine(
    '7',
    [
      [-112.5, 42.3],
      [-114.5, 43.5],
      [-116.2, 44.8],
      [-117.9, 45.8],
      [-119.5, 46.2],
      [-121.8, 46.5],
    ],
    'Approximate Oregon Short Line and Columbia River rail proxy into western Washington.',
  ),
  railLine(
    '8',
    [
      [-109.5, 40.5],
      [-105.5, 39.7],
      [-101.5, 38.8],
      [-97.5, 38.5],
      [-93.5, 38.9],
      [-89.5, 38.6],
      [-85.5, 38.0],
      [-82.5, 37.0],
      [-80.5, 36.0],
    ],
    'Approximate Denver, Kansas City, St Louis, and Appalachian rail proxy toward the Carolina textile core.',
  ),
  railLine(
    '9',
    [
      [-110.8, 41.4],
      [-105.5, 41.2],
      [-101.0, 42.5],
      [-97.5, 44.0],
      [-97.0, 46.8],
      [-99.0, 47.6],
    ],
    'Approximate northern plains rail proxy through Wyoming, Nebraska, and the upper Midwest.',
  ),
  railLine(
    '10',
    [
      [-109.7, 39.5],
      [-106.5, 38.2],
      [-104.8, 37.5],
      [-103.5, 36.5],
      [-101.8, 35.4],
      [-100.0, 35.0],
    ],
    'Approximate Rocky Mountain, Raton Pass, and southern plains rail proxy toward Texas-Oklahoma stock country.',
  ),
  railLine(
    '11',
    [
      [-110.5, 40.8],
      [-105.5, 39.7],
      [-100.5, 38.8],
      [-96.0, 38.8],
      [-92.0, 37.5],
      [-90.2, 35.5],
    ],
    'Approximate Denver, Kansas City, St Louis, and Memphis rail proxy toward the lower Mississippi valley.',
  ),
  railLine(
    '12',
    [
      [-109.5, 40.4],
      [-105.0, 39.6],
      [-100.0, 39.0],
      [-95.5, 38.8],
      [-91.5, 39.0],
      [-87.5, 38.8],
      [-84.0, 38.4],
    ],
    'Approximate plains, Ohio valley, and Appalachian rail proxy. Grades and exact alignments are schematic.',
  ),
  railLine(
    '13',
    [
      [-110.8, 41.4],
      [-105.5, 41.2],
      [-100.8, 41.1],
      [-95.9, 41.3],
      [-91.5, 41.7],
      [-87.7, 41.9],
      [-83.0, 42.0],
      [-79.5, 42.5],
      [-76.5, 42.9],
    ],
    'Approximate transcontinental, Great Lakes, and New York rail proxy. It shares trunk corridors before turning toward upstate New York.',
  ),
];

const d12Center = projectPoint(districtCenters.get('12') as LonLat);

const routeFeatures = [
  {
    id: 'route-bonnie-twill-d12-d13',
    kind: 'rebel-route',
    d: smoothLonLatLine([
      [-80.9, 38.2],
      [-80.2, 39.0],
      [-79.0, 39.8],
      [-78.2, 40.8],
      [-77.0, 41.5],
      [-76.2, 42.3],
      [-75.8, 43.0],
    ]),
    label: 'Bonnie/Twill-style route',
    source: 'theory',
    note:
      'Bonnie and Twill’s canon journey shows that overland flight toward District 13 was imaginable. This exact alignment through Appalachian and Allegheny woods is speculative.',
  },
  {
    id: 'route-covey-nomadic-circuit',
    kind: 'covey-route',
    d: smoothLonLatLine([
      [-80.8, 38.4],
      [-83.2, 36.8],
      [-86.2, 35.5],
      [-89.0, 36.2],
      [-92.5, 37.4],
      [-95.0, 40.0],
      [-92.5, 42.5],
      [-88.8, 43.7],
      [-84.8, 42.9],
      [-82.0, 40.8],
    ]),
    label: 'Covey nomadic circuit',
    source: 'theory',
    note:
      'The Covey are canonically nomadic, but their range is not mapped. This loose eastern and midwestern circuit is a speculative visualization.',
  },
  {
    id: 'route-d12-fence-loop',
    kind: 'fence',
    d: irregularPolygonPath(d12Center, 17, 14, 11, 3),
    label: 'District 12 fence',
    source: 'canon',
    note:
      'District 12’s fence is canon. This small loop is schematic and represents the walkable settled core, not a surveyed perimeter.',
  },
];

function poi(id: string, kind: 'arena' | 'ruin' | 'dead-city', lonLat: LonLat, label: string, note: string) {
  const [x, y] = projectPoint(lonLat);
  return {
    id,
    kind,
    x: round1(x),
    y: round1(y),
    label,
    source: 'theory',
    note,
  };
}

const wildernessPois = [
  poi(
    'dead-city-drowned-gulf',
    'dead-city',
    [-95.4, 29.8],
    'Drowned Gulf dead city',
    'Exact dead-city locations are not named in the books. This marker uses the drowned Houston-Gulf lowland as a plausible ruin site.',
  ),
  poi(
    'dead-city-desert-basin',
    'dead-city',
    [-112.1, 33.4],
    'Dead desert city',
    'A speculative post-collapse urban ruin in the southwestern basin. Snow’s dead-city remarks support the category, not this location.',
  ),
  poi(
    'dead-city-st-lawrence',
    'dead-city',
    [-73.6, 45.5],
    'Northern dead city',
    'A speculative dead metropolis near the St Lawrence corridor, placed in otherwise empty wilderness.',
  ),
  poi(
    'arena-great-basin',
    'arena',
    [-118.5, 41.5],
    'Possible basin arena',
    'No canon arena location survives. Basin-and-range wilderness gives the map room for a large isolated arena.',
  ),
  poi(
    'arena-boreal-forest',
    'arena',
    [-93.0, 52.5],
    'Possible forest arena',
    'A speculative northern forest arena site. The label marks empty space rather than a known Games location.',
  ),
  poi(
    'arena-coast-mountains',
    'arena',
    [-125.0, 52.0],
    'Possible mountain arena',
    'A speculative Cordilleran arena site with enough isolation for large engineered terrain.',
  ),
  poi(
    'ruin-possible-arena-cache',
    'ruin',
    [-103.0, 42.0],
    'Possible arena cache',
    'A theory-only marker for reused Games infrastructure or a supply cache in plains wilderness. The books do not identify such a site.',
  ),
];

const landmassPath = [
  capturedRingsToPath(captureGeometry(northAmerica), 1.6, 4),
  ...lakeSpecs.map((spec) => projectedLakeHolePath(spec.id, spec.ring)),
].join('');
if (!landmassPath) throw new Error('landmass path generation failed');

const landmassCoordinates = (landmassPath.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
if (landmassCoordinates.length < 6 || landmassCoordinates.length % 2 !== 0) {
  throw new Error('landmass bounds extraction failed');
}
const landmassXs = landmassCoordinates.filter((_value, index) => index % 2 === 0);
const landmassYs = landmassCoordinates.filter((_value, index) => index % 2 === 1);
const landmassBounds = {
  minX: round1(Math.min(...landmassXs)),
  maxX: round1(Math.max(...landmassXs)),
  minY: round1(Math.min(...landmassYs)),
  maxY: round1(Math.max(...landmassYs)),
};

const floodwaterPaths = floodwaterSpecs.map((spec) => projectedPolygonPath(spec.id, spec.ring, 0.8));

const districtGeographies = districtSpecs.map((district, index) => {
  const center = projectPoint([district.lon, district.lat]);
  const output: Record<string, unknown> = {
    districtId: district.id,
    core: irregularPolygonPath(center, district.rx, district.ry, district.rotation, index),
    labelX: round1(center[0]),
    labelY: round1(center[1]),
    source: district.source,
    placementNote: district.placementNote,
  };
  if (district.hinterland && district.hinterlandNote) {
    output.hinterland = projectedPolygonPath(`district-${district.id}-hinterland`, district.hinterland, 1);
    output.hinterlandNote = district.hinterlandNote;
  }
  return output;
});

const scaleReferenceWest = projectPoint([-124.7, 43]);
const scaleReferenceEast = projectPoint([-75, 43]);
const scaleReferenceKm = haversineKm([-124.7, 43], [-75, 43]);
const mapKilometersPerViewWidth = round1(
  (scaleReferenceKm / distance(scaleReferenceWest, scaleReferenceEast)) * 1000,
);

const claimCenters = districtSpecs.map((district) => projectPoint([district.lon, district.lat]));
const capitolClaims = districtSpecs.map((district, index) => {
  const cell = voronoiCell(claimCenters[index], claimCenters);
  if (cell.length < 3 || Math.abs(polygonArea(cell)) < 1) {
    throw new Error(`capitol claim generation failed for district ${district.id}`);
  }
  return {
    districtId: district.id,
    d: pathFromPoints(cell, true),
    source: 'theory',
    note:
      'Schematic contiguous administrative claim derived from compact district placements. It represents Capitol jurisdiction or propaganda, not continuous inhabited settlement.',
  };
});

const allPaths = [
  landmassPath,
  ...floodwaterPaths,
  ...districtGeographies.flatMap((district) => [String(district.core), String(district.hinterland ?? '')]),
  ...capitolClaims.map((claim) => claim.d),
  ...railLines.map((line) => line.d),
  ...routeFeatures.map((route) => route.d),
];

for (const path of allPaths) {
  if (/NaN|Infinity|undefined/.test(path)) throw new Error(`invalid numeric value in path: ${path.slice(0, 120)}`);
}

const header = `// Generated by scripts/generate-inhabited-geography.ts. Do not edit by hand.
// Base land geometry: Natural Earth 1:50m countries via world-atlas 2.0.2,
// converted with topojson-client and projected with d3-geo. Natural Earth data
// is public domain; see https://www.naturalearthdata.com/ and
// https://github.com/topojson/world-atlas.
// Projection: North America Albers, clipped to 132W-52W and 13N-58N, fitted to
// the existing 1000x744 viewBox. The clipped edges are map scope, not borders.
// The Great Lakes are compact hand-authored hole cutouts because the country
// union treats them as territory.
// Floodwater polygons are schematic overlays for roughly 70m sea-level-rise
// storytelling. They are not elevation-model output and must not be read as
// precise inundation boundaries. Districts, rails, routes, hinterlands, and
// wilderness markers are approximate fan cartography unless their source field
// says canon.
`;

const body = `${header}
import type {
  CapitolClaim,
  DistrictGeography,
  RailLine,
  RouteFeature,
  WildernessPoi,
} from './geography-types';

export const landmassPath: string = ${JSON.stringify(landmassPath)};

export const mapKilometersPerViewWidth: number = ${mapKilometersPerViewWidth};

export const landmassBounds = ${JSON.stringify(landmassBounds)} as const;

// Floodwater order: Florida; Texas Gulf coast; Louisiana and the Mississippi
// embayment; South Atlantic coastal plain; Chesapeake and Delmarva; California
// Central Valley; Mexican Gulf coast; Yucatan and Belize lowlands; low
// Caribbean islands. All are schematic water overlays.
export const floodwaterPaths: string[] = ${JSON.stringify(floodwaterPaths, null, 2)};

export const districtGeographies: DistrictGeography[] = ${JSON.stringify(districtGeographies, null, 2)};

export const capitolClaims: CapitolClaim[] = ${JSON.stringify(capitolClaims, null, 2)};

export const railLines: RailLine[] = ${JSON.stringify(railLines, null, 2)};

export const wildernessPois: WildernessPoi[] = ${JSON.stringify(wildernessPois, null, 2)};

export const routeFeatures: RouteFeature[] = ${JSON.stringify(routeFeatures, null, 2)};
`;

writeFileSync(outputPath, body);

console.log(
  [
    `wrote ${outputPath}`,
    `bytes=${Buffer.byteLength(body)}`,
    `landmassChars=${landmassPath.length}`,
    `kmPerViewWidth=${mapKilometersPerViewWidth}`,
    `floodwater=${floodwaterPaths.length}`,
    `districts=${districtGeographies.length}`,
    `capitolClaims=${capitolClaims.length}`,
    `rails=${railLines.length}`,
    `wildernessPois=${wildernessPois.length}`,
    `routeFeatures=${routeFeatures.length}`,
  ].join(' '),
);
