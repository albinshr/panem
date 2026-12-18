import { useEffect, useRef, useState } from 'react';
import { archiveGuideSlot } from './archive-guide-slot';
import { plainClick } from './RecordLink';
import type { IndexPath } from '../features/archive/selection';

const entries: [IndexPath, string][] = [['timeline', 'Timeline'], ['arena', 'Daily arena'], ['reaping', 'Reaping Sixteen'], ['districts', 'Districts'], ['games', 'Games'], ['people', 'People'], ['field-notes', 'Fan archive'], ['reading-room', 'Reading room'], ['about', 'About']];

const ArchiveGuide = archiveGuideSlot.Component;

export default function ExploreMenu({ current, fanCanonEnabled, onOpen }: { current: IndexPath | null; fanCanonEnabled: boolean; onOpen: (next: IndexPath) => void }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const [hasOpened, setHasOpened] = useState(false);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    const close = () => { if (menu.current) menu.current.open = false; };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('popstate', close);
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('popstate', close); };
  }, []);
  return <details className="explore-menu" ref={menu} onToggle={event => {
    if (event.currentTarget.open) setHasOpened(true);
  }} onKeyDown={event => {
    if (event.key !== 'Escape' || !menu.current?.open || menu.current.querySelector('dialog[open]')) return;
    event.preventDefault(); event.stopPropagation();
    menu.current.open = false; menu.current.querySelector('summary')?.focus();
  }} onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) event.currentTarget.open = false;
  }}>
    <summary>Explore</summary>
    <div className="explore-sheet"><nav className="header-nav explore-links" aria-label="Browse">
      {entries.filter(([kind]) => fanCanonEnabled || kind !== 'field-notes').map(([kind, title]) => <a key={kind} href={`/${kind}/`} aria-current={current === kind ? 'page' : undefined} onClick={event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        if (menu.current) { menu.current.open = false; menu.current.querySelector('summary')?.focus({ preventScroll: true }); }
        onOpen(kind);
      }}>{title}</a>)}
      <a href="/theories/" onClick={() => { if (menu.current) menu.current.open = false; }}>Theories</a>
    </nav>{hasOpened && <ArchiveGuide />}</div>
  </details>;
}
