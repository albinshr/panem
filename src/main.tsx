import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App';
import { getFanChronicle, loadArchive, primeFanChronicle } from './data/api';
import { fanTributeYearFromId } from './data/fan-chronicle/ids';
import { indexFromPath, selectionFromPath } from './features/archive/selection';
import { loadGameAtlas } from './features/arena/arena-loader';
import { loadArenaPanel } from './features/daily-arena/arena-panel-loader';
import { loadReapingSixteenPanel } from './features/reaping-sixteen/reaping-panel-loader';
import { loadIndexPanels, loadRecordPanels } from './features/panels/panel-slots';
import { track } from './lib/metrics';
import { registerOfflineArchive } from './lib/offline';
import { watchRouteHead } from './lib/routeHead';
import './base.css';
import './index.scss';

const root = document.getElementById('root')!;
registerOfflineArchive();
if (import.meta.env.PROD && root.dataset.page) watchRouteHead(root.dataset.page);
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

try {
  const path = (s: string) => s.replace(/\/+$/, '') || '/';
  const hydrate = root.hasChildNodes() && path(root.dataset.page ?? '/') === path(location.pathname);
  const selection = selectionFromPath(location.pathname);
  const restoreInitialFan = async () => {
    const fanYear = selection?.type === 'game' ? selection.id
      : selection?.type === 'fan-tribute' ? fanTributeYearFromId(selection.id)
      : null;
    if (!hydrate || fanYear == null) return;
    const seed = document.getElementById('initial-fan-edition');
    if (seed?.textContent) {
      try {
        primeFanChronicle(fanYear, JSON.parse(seed.textContent));
        return;
      } catch { /* Stale or damaged HTML: get only this year's validated asset. */ }
    }
    await getFanChronicle(fanYear);
  };
  const indexPage = indexFromPath(location.pathname);
  const arena = selection?.type === 'game' ? loadGameAtlas() : Promise.resolve();
  const dailyPanel = indexPage === 'arena' ? loadArenaPanel() : indexPage === 'reaping' ? loadReapingSixteenPanel() : Promise.resolve();
  const recordPanels = selection ? loadRecordPanels() : Promise.resolve();
  const indexPanels = indexPage && indexPage !== 'arena' && indexPage !== 'reaping' ? loadIndexPanels() : Promise.resolve();
  await Promise.all([loadArchive(), restoreInitialFan(), arena, dailyPanel, recordPanels, indexPanels]);
  if (hydrate) hydrateRoot(root, app);
  else createRoot(root).render(app);
} catch {
  // Leave the prerendered record and its links readable when the data asset is unavailable.
  track('archive_error');
  const note = document.createElement('aside');
  note.className = 'archive-offline';
  note.setAttribute('role', 'alert');
  note.append('The interactive archive could not load. ');
  const retry = document.createElement('button');
  retry.type = 'button'; retry.textContent = 'Try again';
  retry.addEventListener('click', () => location.reload());
  note.append(retry); document.body.prepend(note);
}
