import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App';
import { loadArchive } from './data/api';
import { track } from './lib/metrics';
import { watchRouteHead } from './lib/routeHead';
import './base.css';
import './index.scss';

const root = document.getElementById('root')!;
if (import.meta.env.PROD && root.dataset.page) watchRouteHead(root.dataset.page);
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

try {
  await loadArchive();
  const path = (s: string) => s.replace(/\/+$/, '') || '/';
  if (root.hasChildNodes() && path(root.dataset.page ?? '/') === path(location.pathname)) hydrateRoot(root, app);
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
