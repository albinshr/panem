import { useEffect, useState, type ComponentType } from 'react';
import type { Props } from './ReapingSixteenPanel';

let registered: ComponentType<Props> | null = null;
let loading: Promise<ComponentType<Props>> | null = null;

export function registerReapingSixteenPanel(component: ComponentType<Props>) {
  registered = component;
}

export function loadReapingSixteenPanel() {
  loading ??= import('./ReapingSixteenPanel').then(module => {
    registerReapingSixteenPanel(module.default);
    return module.default;
  });
  return loading;
}

export default function ReapingSixteenPanelSlot(props: Props) {
  const [component, setComponent] = useState(() => registered);
  useEffect(() => {
    if (component) return;
    let current = true;
    void loadReapingSixteenPanel().then(loaded => {
      if (current) setComponent(() => loaded);
    });
    return () => { current = false; };
  }, [component]);

  if (!component) {
    return <aside className="panel reaping-sixteen" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
      <div className="reaping-header"><div><p className="reaping-kicker">Daily puzzle</p><h1 id="panel-heading" tabIndex={-1}>Reaping Sixteen</h1></div></div>
      <p className="reaping-loading">Preparing today’s puzzle…</p>
    </aside>;
  }
  const ReapingSixteenPanel = component;
  return <ReapingSixteenPanel {...props} />;
}
