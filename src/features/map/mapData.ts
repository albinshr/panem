import svgText from './panem-map.svg?raw';

export interface DistrictPath {
  id: string;
  d: string;
  fill: string;
  labelX: number;
  labelY: number;
}

function parseDistricts(): DistrictPath[] {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  return Array.from(doc.querySelectorAll('path.district')).map((el) => ({
    id: el.getAttribute('data-id') ?? '',
    d: el.getAttribute('d') ?? '',
    fill: el.getAttribute('fill') ?? '#444',
    labelX: Number(el.getAttribute('data-label-x') ?? 0),
    labelY: Number(el.getAttribute('data-label-y') ?? 0),
  }));
}

export const districtPaths: DistrictPath[] = parseDistricts();
