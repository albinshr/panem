import type { ComponentProps } from 'react';
import { createDeferredComponent } from '../features/panels/deferred';
import type { AboutPanel as AboutPanelComponent } from './ArchiveGuide';

type AboutPanelProps = ComponentProps<typeof AboutPanelComponent>;

function QuickGuideFallback() {
  return <button type="button" className="about-trigger" aria-haspopup="dialog" aria-label="Quick guide about the archive">Quick guide</button>;
}

function AboutFallback() {
  return <aside id="archive-panel" className="panel about-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <h1 id="panel-heading" tabIndex={-1}>About the archive</h1>
    <p className="panel-muted" role="status">Opening the archive guide…</p>
  </aside>;
}

export const archiveGuideSlot = createDeferredComponent<Record<string, never>>(
  () => import('./ArchiveGuide').then((module) => module.default),
  () => <QuickGuideFallback />,
  { restorePanelFocus: false },
);

export const aboutPanelSlot = createDeferredComponent<AboutPanelProps>(
  () => import('./ArchiveGuide').then((module) => module.AboutPanel),
  () => <AboutFallback />,
);
