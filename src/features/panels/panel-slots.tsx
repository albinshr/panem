import type { ComponentProps } from 'react';
import type DistrictPanelComponent from '../district/DistrictPanel';
import type GamePanelComponent from '../game/GamePanel';
import type { MissingGamePanel as MissingGamePanelComponent } from '../game/GamePanel';
import type PersonPanelComponent from '../person/PersonPanel';
import type FanTributePanelComponent from '../fan-chronicle/FanTributePanel';
import type HomePanelComponent from '../home/HomePanel';
import type FieldNotesComponent from '../field-notes/FieldNotes';
import type IndexPageComponent from '../index-pages/IndexPage';
import type SearchPageComponent from '../search/SearchPage';
import type TimelinePageComponent from '../timeline/TimelinePage';
import { createDeferredComponent } from './deferred';
import { aboutPanelSlot } from '../../components/archive-guide-slot';

function archiveFallback(label: string) {
  return () => <aside className="panel record-panel" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <h1 id="panel-heading" tabIndex={-1}>{label}</h1>
    <p className="panel-muted" role="status">Opening the archive…</p>
  </aside>;
}

type DistrictPanelProps = ComponentProps<typeof DistrictPanelComponent>;
type GamePanelProps = ComponentProps<typeof GamePanelComponent>;
type MissingGamePanelProps = ComponentProps<typeof MissingGamePanelComponent>;
type PersonPanelProps = ComponentProps<typeof PersonPanelComponent>;
type FanTributePanelProps = ComponentProps<typeof FanTributePanelComponent>;
type HomePanelProps = ComponentProps<typeof HomePanelComponent>;
type FieldNotesProps = ComponentProps<typeof FieldNotesComponent>;
type IndexPageProps = ComponentProps<typeof IndexPageComponent>;
type SearchPageProps = ComponentProps<typeof SearchPageComponent>;
type TimelinePageProps = ComponentProps<typeof TimelinePageComponent>;

export const districtPanelSlot = createDeferredComponent<DistrictPanelProps>(
  () => import('./record-panels').then((module) => module.DistrictPanel),
  archiveFallback('District record'),
);
export const gamePanelSlot = createDeferredComponent<GamePanelProps>(
  () => import('./record-panels').then((module) => module.GamePanel),
  archiveFallback('Games record'),
);
export const missingGamePanelSlot = createDeferredComponent<MissingGamePanelProps>(
  () => import('./record-panels').then((module) => module.MissingGamePanel),
  archiveFallback('Games record'),
);
export const personPanelSlot = createDeferredComponent<PersonPanelProps>(
  () => import('./record-panels').then((module) => module.PersonPanel),
  archiveFallback('Person record'),
);
export const fanTributePanelSlot = createDeferredComponent<FanTributePanelProps>(
  () => import('./record-panels').then((module) => module.FanTributePanel),
  archiveFallback('Fan tribute record'),
);

export const homePanelSlot = createDeferredComponent<HomePanelProps>(
  () => import('./index-panels').then((module) => module.HomePanel),
  archiveFallback('Reading room'),
);
export const fieldNotesSlot = createDeferredComponent<FieldNotesProps>(
  () => import('./index-panels').then((module) => module.FieldNotes),
  archiveFallback('Fan archive'),
);
export const indexPageSlot = createDeferredComponent<IndexPageProps>(
  () => import('./index-panels').then((module) => module.IndexPage),
  archiveFallback('Archive index'),
);
export const searchPageSlot = createDeferredComponent<SearchPageProps>(
  () => import('./index-panels').then((module) => module.SearchPage),
  archiveFallback('Search'),
);
export const timelinePageSlot = createDeferredComponent<TimelinePageProps>(
  () => import('./index-panels').then((module) => module.TimelinePage),
  archiveFallback('Timeline'),
);

export function loadRecordPanels() {
  return Promise.all([
    districtPanelSlot.load(),
    gamePanelSlot.load(),
    missingGamePanelSlot.load(),
    personPanelSlot.load(),
    fanTributePanelSlot.load(),
  ]).then(() => undefined);
}

export function loadIndexPanels() {
  return Promise.all([
    aboutPanelSlot.load(),
    homePanelSlot.load(),
    fieldNotesSlot.load(),
    indexPageSlot.load(),
    searchPageSlot.load(),
    timelinePageSlot.load(),
  ]).then(() => undefined);
}
