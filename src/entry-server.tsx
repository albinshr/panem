import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';
import { getArchiveSnapshot } from './data/api';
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
