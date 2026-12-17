import { useCallback, useState, useSyncExternalStore } from 'react';
import { getCachedFanChronicle, subscribeFanChronicle } from '../../data/api';
import { referenceArenaStudy, fanArenaStudy } from '../../data/arena-studies';
import PanemMap from '../map/PanemMap';
import ArenaMap from './ArenaMap';
import { gameLabel } from '../archive/format';
import type { GameFile } from '../../types/schema';

/** A year selection owns its atlas state. No coordinates survive a change of Games. */
export default function GameAtlas({ year, game, highlightedIds, fanCanonEnabled, onSelect }: {
  year: number; game?: GameFile; highlightedIds: string[]; fanCanonEnabled: boolean; onSelect: (id: string | null) => void;
}) {
  const [national, setNational] = useState(false);
  const subscribe = useCallback((notify: () => void) => subscribeFanChronicle(year, notify), [year]);
  const snapshot = useCallback(() => getCachedFanChronicle(year), [year]);
  // FanChroniclePanel loads this year's account automatically, including retry. Read the same snapshot.
  const fan = useSyncExternalStore(subscribe, snapshot, snapshot);
  const fanStudy = fanCanonEnabled ? fanArenaStudy(year, fan) : undefined;
  const study = referenceArenaStudy(year, game) ?? fanStudy;
  if (study && !national) return <ArenaMap study={study} onShowPanem={() => setNational(true)} />;
  return <PanemMap selectedId={null} highlightedIds={highlightedIds} onSelect={onSelect}
    atlasNote={study ? undefined : `${gameLabel(year)} · National map. No arena layout is on file.`}
    onReturnToArena={study ? () => setNational(false) : undefined} />;
}
