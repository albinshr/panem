import { useCallback, useEffect, useMemo, useState } from 'react';
import PanemMap from './features/map/PanemMap';
import DistrictPanel from './features/district/DistrictPanel';
import GamePanel from './features/game/GamePanel';
import PersonPanel from './features/person/PersonPanel';
import HomePanel from './features/home/HomePanel';
import SearchBar from './features/search/SearchBar';
import Timeline from './features/timeline/Timeline';
import { listDistricts, listGames, listPeople } from './data/api';
import { findTributeAppearance, selectionForTribute, selectionLabel } from './features/archive/derive';
import {
  sameSelection,
  selectionFromHash,
  selectionToHash,
  type ArchiveSelection,
} from './features/archive/selection';
import { getDailyQuestion } from './features/engagement/daily';
import { usePassport } from './features/engagement/usePassport';
import type { District, GameFile, Person } from './types/schema';

interface ArchiveData {
  districts: District[];
  games: GameFile[];
  people: Person[];
}

function selectionExists(selection: ArchiveSelection, data: ArchiveData): boolean {
  if (selection.type === 'district') {
    return data.districts.some((district) => district.id === selection.id);
  }
  if (selection.type === 'game') {
    return data.games.some((game) => game.id === selection.id);
  }
  if (selection.type === 'person') {
    return data.people.some((person) => person.id === selection.id);
  }
  return Boolean(findTributeAppearance(data.games, selection.id));
}

function svgIdsForDistrictIds(districtIds: string[], districts: District[]): string[] {
  const svgIdByDistrictId = new Map(
    districts.map((district) => [district.id, district.svgPathId]),
  );
  const svgIds = districtIds
    .map((districtId) => svgIdByDistrictId.get(districtId))
    .filter((svgId): svgId is string => typeof svgId === 'string');
  return [...new Set(svgIds)];
}

function highlightedSvgIdsForSelection(selection: ArchiveSelection, data: ArchiveData): string[] {
  if (selection.type === 'district') {
    return svgIdsForDistrictIds([selection.id], data.districts);
  }

  if (selection.type === 'person') {
    const person = data.people.find((candidate) => candidate.id === selection.id);
    return person ? svgIdsForDistrictIds([person.districtId], data.districts) : [];
  }

  if (selection.type === 'tribute') {
    const appearance = findTributeAppearance(data.games, selection.id);
    return appearance ? svgIdsForDistrictIds([appearance.tribute.districtId], data.districts) : [];
  }

  const game = data.games.find((candidate) => candidate.id === selection.id);
  if (!game) return [];

  const victorDistrictIds = game.victorIds.flatMap((victorId) => {
    const victor = data.people.find((person) => person.id === victorId);
    return victor ? [victor.districtId] : [];
  });
  const districtIds =
    victorDistrictIds.length > 0
      ? victorDistrictIds
      : game.tributes.map((tribute) => tribute.districtId);
  return svgIdsForDistrictIds(districtIds, data.districts);
}

export default function App() {
  const [data, setData] = useState<ArchiveData | null>(null);
  const [selection, setSelection] = useState<ArchiveSelection | null>(() =>
    selectionFromHash(window.location.hash),
  );
  const { passport, markVisited, answerDaily } = usePassport();

  useEffect(() => {
    Promise.all([listDistricts(), listGames(), listPeople()]).then(([districts, games, people]) => {
      setData({ districts, games, people });
    });
  }, []);

  useEffect(() => {
    const syncFromLocation = () => setSelection(selectionFromHash(window.location.hash));
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, []);

  useEffect(() => {
    const hash = selectionToHash(selection);
    if (window.location.hash === hash) return;
    const base = `${window.location.pathname}${window.location.search}`;
    window.history.pushState(null, '', hash || base);
  }, [selection]);

  const openSelection = useCallback((next: ArchiveSelection | null) => {
    setSelection((current) => (sameSelection(current, next) ? current : next));
  }, []);

  const validSelection = useMemo(() => {
    if (!data || !selection || !selectionExists(selection, data)) return null;
    return selection;
  }, [data, selection]);

  useEffect(() => {
    if (!data || !validSelection) return;
    if (validSelection.type === 'tribute') {
      const appearance = findTributeAppearance(data.games, validSelection.id);
      if (appearance) {
        markVisited(selectionForTribute(appearance.tribute));
        return;
      }
    }
    markVisited(validSelection);
  }, [data, validSelection, markVisited]);

  const dailyQuestion = useMemo(
    () => (data ? getDailyQuestion(data.games, data.districts) : null),
    [data],
  );

  useEffect(() => {
    if (!data || !validSelection) {
      document.title = 'Panem Archives';
      return;
    }
    const label = selectionLabel(validSelection, data.games, data.districts, data.people);
    document.title = `${label} — Panem Archives`;
  }, [data, validSelection]);

  const highlightedIds = useMemo(() => {
    if (!data || !validSelection) return [];
    return highlightedSvgIdsForSelection(validSelection, data);
  }, [data, validSelection]);

  const onMapSelect = useCallback(
    (svgId: string | null) => {
      if (!svgId) {
        openSelection(null);
        return;
      }
      const district = data?.districts.find((candidate) => candidate.svgPathId === svgId);
      if (district) openSelection({ type: 'district', id: district.id });
    },
    [data, openSelection],
  );

  if (!data) {
    return (
      <div className="shell">
        <header>
          <div className="brand">PANEM ARCHIVES</div>
        </header>
        <main className="loading-main">
          <div className="loading-note">Opening the archive…</div>
        </main>
      </div>
    );
  }

  const selectedDistrict =
    validSelection?.type === 'district'
      ? data.districts.find((district) => district.id === validSelection.id)
      : undefined;
  const selectedSvgId = selectedDistrict?.svgPathId ?? null;

  let panel = (
    <HomePanel
      games={data.games}
      districts={data.districts}
      people={data.people}
      question={dailyQuestion}
      daily={passport.daily}
      visited={passport.visited}
      onAnswerDaily={answerDaily}
      onOpen={openSelection}
    />
  );

  if (validSelection?.type === 'district' && selectedDistrict) {
    panel = (
      <DistrictPanel
        district={selectedDistrict}
        games={data.games}
        people={data.people}
        onOpen={openSelection}
        onClose={() => openSelection(null)}
      />
    );
  } else if (validSelection?.type === 'game') {
    const game = data.games.find((candidate) => candidate.id === validSelection.id);
    if (game) {
      panel = (
        <GamePanel
          game={game}
          districts={data.districts}
          people={data.people}
          onOpen={openSelection}
          onClose={() => openSelection(null)}
        />
      );
    }
  } else if (validSelection?.type === 'person' || validSelection?.type === 'tribute') {
    panel = (
      <PersonPanel
        selection={validSelection}
        games={data.games}
        districts={data.districts}
        people={data.people}
        onOpen={openSelection}
        onClose={() => openSelection(null)}
      />
    );
  }

  return (
    <div className="shell">
      <header>
        <div className="brand">PANEM ARCHIVES</div>
        <SearchBar
          games={data.games}
          districts={data.districts}
          people={data.people}
          onOpen={openSelection}
        />
        <div className="header-meta">{data.games.length} of 75 games archived</div>
      </header>
      <main>
        <PanemMap selectedId={selectedSvgId} highlightedIds={highlightedIds} onSelect={onMapSelect} />
        {panel}
      </main>
      <Timeline
        games={data.games}
        people={data.people}
        selectedGameId={validSelection?.type === 'game' ? validSelection.id : null}
        onSelect={(gameId) => openSelection({ type: 'game', id: gameId })}
        onSelectPerson={(personId) => openSelection({ type: 'person', id: personId })}
      />
    </div>
  );
}
