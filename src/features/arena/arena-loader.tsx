import { useEffect, useState, type ComponentType } from 'react';
import PanemMap from '../map/PanemMap';
import type { GameFile } from '../../types/schema';

export interface GameAtlasProps {
  year: number;
  game?: GameFile;
  highlightedIds: string[];
  fanCanonEnabled: boolean;
  onSelect: (id: string | null) => void;
}

let registered: ComponentType<GameAtlasProps> | null = null;
let loading: Promise<ComponentType<GameAtlasProps>> | null = null;

export function registerGameAtlas(component: ComponentType<GameAtlasProps>) {
  registered = component;
}

export function loadGameAtlas() {
  loading ??= import('./GameAtlas').then(module => {
    registerGameAtlas(module.default);
    return module.default;
  });
  return loading;
}

export default function GameAtlasSlot(props: GameAtlasProps) {
  const [component, setComponent] = useState(() => registered);
  useEffect(() => {
    if (component) return;
    let current = true;
    void loadGameAtlas().then(loaded => {
      if (current) setComponent(() => loaded);
    });
    return () => { current = false; };
  }, [component]);

  if (!component) {
    return <PanemMap selectedId={null} highlightedIds={props.highlightedIds} onSelect={props.onSelect}
      atlasNote="Loading the arena map…" />;
  }
  const GameAtlas = component;
  return <GameAtlas {...props} />;
}
