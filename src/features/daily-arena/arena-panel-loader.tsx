import { useEffect, useState, type ComponentType } from 'react';
import type { Props } from './ArenaPanel';

let registered: ComponentType<Props> | null = null;
let loading: Promise<ComponentType<Props>> | null = null;

export function registerArenaPanel(component: ComponentType<Props>) {
  registered = component;
}

export function loadArenaPanel() {
  loading ??= import('./ArenaPanel').then(module => {
    registerArenaPanel(module.default);
    return module.default;
  });
  return loading;
}

export default function ArenaPanelSlot(props: Props) {
  const [component, setComponent] = useState(() => registered);
  useEffect(() => {
    if (component) return;
    let current = true;
    void loadArenaPanel().then(loaded => {
      if (current) setComponent(() => loaded);
    });
    return () => { current = false; };
  }, [component]);

  if (!component) {
    return <aside className="panel daily-arena" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
      <div className="reading-room-mast daily-arena-mast"><h1 id="panel-heading" tabIndex={-1}>Daily arena</h1></div>
      <section className="arena-card arena-status" aria-live="polite"><h2>Preparing today’s arena</h2><p>Loading the arena…</p></section>
    </aside>;
  }
  const ArenaPanel = component;
  return <ArenaPanel {...props} />;
}
