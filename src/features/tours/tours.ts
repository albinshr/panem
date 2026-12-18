import { sameSelection, selectionToPath, type ArchiveSelection } from '../archive/selection';
import { withAtlasQuery } from '../map/atlas-url-state';

export interface StoryTourStop {
  selection: ArchiveSelection;
  title: string;
  note: string;
}

export interface StoryTour {
  id: string;
  title: string;
  summary: string;
  stops: StoryTourStop[];
}

export interface TourPosition {
  tourId: string;
  stopIndex: number;
}

export interface ActiveTour {
  tour: StoryTour;
  stop: StoryTourStop;
  stopIndex: number;
}

export const storyTours: StoryTour[] = [
  {
    id: 'katniss-district-12',
    title: 'Katniss and District 12',
    summary: 'District 12, the 74th Games, Katniss, Peeta, and the 75th Games.',
    stops: [
      {
        selection: { type: 'district', id: '12' },
        title: 'District 12',
        note: 'Start in the home district of Katniss Everdeen and Peeta Mellark.',
      },
      {
        selection: { type: 'game', id: 74 },
        title: 'The 74th Hunger Games',
        note: 'Open the record for the 74th Hunger Games.',
      },
      {
        selection: { type: 'person', id: 'katniss-everdeen' },
        title: 'Katniss Everdeen',
        note: 'Read Katniss Everdeen’s character record.',
      },
      {
        selection: { type: 'person', id: 'peeta-mellark' },
        title: 'Peeta Mellark',
        note: 'Read Peeta Mellark’s character record.',
      },
      {
        selection: { type: 'game', id: 75 },
        title: 'The 75th Hunger Games',
        note: 'Finish with the record for the 75th Hunger Games.',
      },
    ],
  },
  {
    id: 'quarter-quells',
    title: 'The Quarter Quells',
    summary: 'The 25th, 50th, and 75th Hunger Games.',
    stops: [
      {
        selection: { type: 'game', id: 25 },
        title: 'The 25th Hunger Games',
        note: 'Open the first Quarter Quell.',
      },
      {
        selection: { type: 'game', id: 50 },
        title: 'The 50th Hunger Games',
        note: 'Open the second Quarter Quell.',
      },
      {
        selection: { type: 'game', id: 75 },
        title: 'The 75th Hunger Games',
        note: 'Open the third Quarter Quell.',
      },
    ],
  },
  {
    id: 'reading-arenas',
    title: 'Reading the arenas',
    summary: 'The 10th, 50th, 74th, and 75th Games as arena records.',
    stops: [
      {
        selection: { type: 'game', id: 10 },
        title: 'The 10th Hunger Games',
        note: 'Read the earliest arena stop in this sequence.',
      },
      {
        selection: { type: 'game', id: 50 },
        title: 'The 50th Hunger Games',
        note: 'Open the 50th Hunger Games arena material.',
      },
      {
        selection: { type: 'game', id: 74 },
        title: 'The 74th Hunger Games',
        note: 'Open the 74th Hunger Games arena material.',
      },
      {
        selection: { type: 'game', id: 75 },
        title: 'The 75th Hunger Games',
        note: 'Finish with the 75th Hunger Games arena material.',
      },
    ],
  },
];

export function findStoryTour(tourId: string | null | undefined) {
  return storyTours.find((tour) => tour.id === tourId) ?? null;
}

export function parseTourPosition(search: string): TourPosition | null {
  const params = new URLSearchParams(search);
  const tour = findStoryTour(params.get('tour'));
  const stop = Number(params.get('stop'));
  if (!tour || !Number.isInteger(stop) || stop < 1 || stop > tour.stops.length) return null;
  return { tourId: tour.id, stopIndex: stop - 1 };
}

export function resolveActiveTour(position: TourPosition | null, selection: ArchiveSelection | null): ActiveTour | null {
  const tour = findStoryTour(position?.tourId);
  if (!tour || !selection || position.stopIndex >= tour.stops.length) return null;
  const stop = tour.stops[position.stopIndex];
  return sameSelection(stop.selection, selection) ? { tour, stop, stopIndex: position.stopIndex } : null;
}

export function withTourQuery(path: string, currentSearch: string, tourId: string, stopIndex: number) {
  const atlasPath = withAtlasQuery(path, currentSearch);
  const hashIndex = atlasPath.indexOf('#');
  const withoutHash = hashIndex === -1 ? atlasPath : atlasPath.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : atlasPath.slice(hashIndex);
  const queryIndex = withoutHash.indexOf('?');
  const base = queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
  const params = new URLSearchParams(queryIndex === -1 ? '' : withoutHash.slice(queryIndex + 1));
  params.set('tour', tourId);
  params.set('stop', String(stopIndex + 1));
  return `${base}?${params.toString()}${hash}`;
}

export function tourStartPath(tour: StoryTour) {
  return withTourQuery(selectionToPath(tour.stops[0].selection), '', tour.id, 0);
}

export function validateStoryTours(records: {
  districts: { id: string }[];
  games: { id: number }[];
  people: { id: string }[];
}) {
  const errors: string[] = [];
  const districtIds = new Set(records.districts.map((record) => record.id));
  const gameIds = new Set(records.games.map((record) => record.id));
  const personIds = new Set(records.people.map((record) => record.id));
  for (const tour of storyTours) {
    if (tour.stops.length < 2) errors.push(`${tour.id}: needs at least two stops`);
    tour.stops.forEach((stop, index) => {
      const label = `${tour.id} stop ${index + 1}`;
      if (!stop.title.trim()) errors.push(`${label}: missing title`);
      if (stop.selection.type === 'district' && !districtIds.has(stop.selection.id)) errors.push(`${label}: unknown district ${stop.selection.id}`);
      if (stop.selection.type === 'game' && !gameIds.has(stop.selection.id)) errors.push(`${label}: unknown game ${stop.selection.id}`);
      if (stop.selection.type === 'person' && !personIds.has(stop.selection.id)) errors.push(`${label}: unknown person ${stop.selection.id}`);
      if (stop.selection.type === 'tribute' || stop.selection.type === 'fan-tribute') errors.push(`${label}: unsupported selection type ${stop.selection.type}`);
    });
  }
  return errors;
}
