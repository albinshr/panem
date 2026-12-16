import { StrictMode } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import App from './App';
import { getArchiveSnapshot, getFanChronicle, hasFanChronicle } from './data/api';
import FanEditionPage, { editionTitle } from './features/fan-chronicle/FanEditionPage';
import { gameYears } from './features/game/game-register';
import { selectionLabel } from './features/archive/derive';
import { selectionToPath } from './features/archive/selection';
import './index.scss';

export function render(path: string): string {
  return renderToString(
    <StrictMode>
      <App initialPath={path} />
    </StrictMode>,
  );
}

export { getArchiveSnapshot, selectionLabel, selectionToPath };

// Build-only: reuse the same validated records as the on-demand Games disclosure.
const fanEditions = await Promise.all(gameYears.filter(hasFanChronicle).map(async year => {
  const entry = await getFanChronicle(year);
  if (!entry) throw new Error(`Missing fan edition ${year}`);
  return entry;
}));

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
