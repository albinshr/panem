import { StrictMode } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import App from './App';
import { getArchiveRecordSummaries, getArchiveSnapshot, getCachedFanChronicle, primeFanChronicle } from './data/api';
import type { FanChronicle } from './data/fan-chronicle/schema';
import { fanTributeYearFromId } from './data/fan-chronicle/ids';
import { fanTributeRecords } from './data/fan-chronicle/records';
import type { Theory } from './data/theories/schema';
import FanEditionPage, { editionTitle } from './features/fan-chronicle/FanEditionPage';
import { registerGameAtlas } from './features/arena/arena-loader';
import { registerArenaPanel } from './features/daily-arena/arena-panel-loader';
import { registerReapingSixteenPanel } from './features/reaping-sixteen/reaping-panel-loader';
import TheoryArticlePage, { TheoryIndexPage } from './features/theories/TheoryPages';
import { gameYears } from './features/game/game-register';
import { selectionLabel } from './features/archive/derive';
import { buildFanRecordSummaries, buildTheoryRecordSummaries } from './features/archive/record-summary';
import { selectionFromPath, selectionToPath } from './features/archive/selection';
import { aboutPanelSlot } from './components/archive-guide-slot';
import { AboutPanel } from './components/ArchiveGuide';
import {
  districtPanelSlot,
  fanTributePanelSlot,
  fieldNotesSlot,
  gamePanelSlot,
  homePanelSlot,
  indexPageSlot,
  missingGamePanelSlot,
  personPanelSlot,
  searchPageSlot,
  timelinePageSlot,
} from './features/panels/panel-slots';
import { DistrictPanel, FanTributePanel, GamePanel, MissingGamePanel, PersonPanel } from './features/panels/record-panels';
import { FieldNotes, HomePanel, IndexPage, SearchPage, TimelinePage } from './features/panels/index-panels';
import './index.scss';

aboutPanelSlot.register(AboutPanel);
districtPanelSlot.register(DistrictPanel);
gamePanelSlot.register(GamePanel);
missingGamePanelSlot.register(MissingGamePanel);
personPanelSlot.register(PersonPanel);
fanTributePanelSlot.register(FanTributePanel);
homePanelSlot.register(HomePanel);
fieldNotesSlot.register(FieldNotes);
indexPageSlot.register(IndexPage);
searchPageSlot.register(SearchPage);
timelinePageSlot.register(TimelinePage);

const { default: GameAtlas } = await import('./features/arena/GameAtlas');
const { default: ArenaPanel } = await import('./features/daily-arena/ArenaPanel');
const { default: ReapingSixteenPanel } = await import('./features/reaping-sixteen/ReapingSixteenPanel');
registerGameAtlas(GameAtlas);
registerArenaPanel(ArenaPanel);
registerReapingSixteenPanel(ReapingSixteenPanel);

export function render(path: string): string {
  return renderToString(
    <StrictMode>
      <App initialPath={path} />
    </StrictMode>,
  );
}

export { getArchiveSnapshot, selectionLabel, selectionToPath };

// Build-only: the same validated year backs static readers, dossier HTML and
// the inert hydration payload. Keep eager imports out of the browser module graph.
const fanRecords = import.meta.glob<FanChronicle>('./data/fan-chronicle/*.json', { eager: true, import: 'default' });
for (const record of Object.values(fanRecords)) primeFanChronicle(record.year, record);
const fanEditions = gameYears.map(year => {
  const entry = getCachedFanChronicle(year);
  if (!entry) throw new Error(`Missing fan edition ${year}`);
  return entry;
});
export function getInitialFanEdition(path: string) {
  const selection = selectionFromPath(path);
  if (selection?.type === 'game') return getCachedFanChronicle(selection.id);
  if (selection?.type === 'fan-tribute') {
    const year = fanTributeYearFromId(selection.id);
    return year == null ? undefined : getCachedFanChronicle(year);
  }
  return undefined;
}

export function getFanTributeRecords() {
  return fanEditions.flatMap(entry => fanTributeRecords(entry).map(tribute => ({ entry, tribute })));
}

export function getFanEditions() {
  return fanEditions.map(entry => {
    const indexable = entry.coverage !== 'victor-index';
    const lead = indexable ? entry.summary : `The wiki’s victor list names ${entry.victors.join(' and ')}.`;
    const text = `Fan-written account of the ${entry.title}. ${lead ?? ''}`.trim();
    const description = text.length <= 160 ? text : text.slice(0, 159).replace(/\s+\S*$/, '') + '…';
    return { year: entry.year, title: editionTitle(entry), description, indexable };
  });
}

export function renderFanEdition(year: number) {
  const i = fanEditions.findIndex(entry => entry.year === year);
  if (i < 0) throw new Error(`Unknown fan edition ${year}`);
  return renderToStaticMarkup(<FanEditionPage entry={fanEditions[i]} previous={fanEditions[i - 1]?.year} next={fanEditions[i + 1]?.year} />);
}

// Theories are editorial reading files, so they use the same zero-script static
// delivery as fan editions instead of hydrating the atlas.
const theories = Object.values(import.meta.glob<Theory>('./data/theories/*.json', { eager: true, import: 'default' }))
  .sort((a, b) => a.title.localeCompare(b.title));

export function getTheories() {
  return theories;
}

const buildRecordSummaries = [
  ...getArchiveRecordSummaries(),
  ...buildFanRecordSummaries(fanEditions),
  ...buildTheoryRecordSummaries(theories),
];

/** Build-time record summaries for metadata, previews, share tooling, and machine output. */
export function getBuildRecordSummaries() {
  return buildRecordSummaries;
}

export function renderTheoryIndex() {
  return renderToStaticMarkup(<TheoryIndexPage theories={theories} />);
}

export function renderTheory(id: string) {
  const i = theories.findIndex(theory => theory.id === id);
  if (i < 0) throw new Error(`Unknown theory ${id}`);
  return renderToStaticMarkup(<TheoryArticlePage theory={theories[i]} previous={theories[i - 1]} next={theories[i + 1]} />);
}
