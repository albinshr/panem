import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PanemMap from './features/map/PanemMap';
import DistrictPanel from './features/district/DistrictPanel';
import GamePanel from './features/game/GamePanel';
import PersonPanel from './features/person/PersonPanel';
import HomePanel from './features/home/HomePanel';
import { track } from './lib/metrics';
import SearchBar from './features/search/SearchBar';
import Timeline from './features/timeline/Timeline';
import { getArchiveSnapshot } from './data/api';
import { findTributeAppearance, selectionForTribute, selectionLabel } from './features/archive/derive';
import IndexPage from './features/index-pages/IndexPage';
import {
  indexFromPath,
  sameSelection,
  selectionFromHash,
  selectionFromPath,
  selectionToPath,
  type ArchiveSelection,
  type IndexPath,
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

function selectionFromLocation(): ArchiveSelection | null {
  // Old shared links used #/type/id; keep them working.
  return selectionFromHash(window.location.hash) ?? selectionFromPath(window.location.pathname);
}

export default function App({ initialPath }: { initialPath?: string }) {
  const [data] = useState<ArchiveData | null>(getArchiveSnapshot);
  const [selection, setSelection] = useState<ArchiveSelection | null>(() =>
    initialPath !== undefined ? selectionFromPath(initialPath) : selectionFromLocation(),
  );
  const [indexPage, setIndexPage] = useState<IndexPath | null>(() =>
    indexFromPath(initialPath ?? window.location.pathname),
  );
  const { passport, markVisited, answerDaily } = usePassport();

  useEffect(() => {
    const syncFromLocation = () => {
      setSelection(selectionFromLocation());
      setIndexPage(indexFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, []);

  useEffect(() => {
    const path = !selection && indexPage ? `/${indexPage}` : selectionToPath(selection);
    if (window.location.hash) {
      window.history.replaceState(null, '', path);
      return;
    }
    const current = window.location.pathname;
    // /timeline and /search are landing aliases for the home view.
    if (current === path || (!selection && !indexPage && !selectionFromPath(current) && !indexFromPath(current))) return;
    window.history.pushState(null, '', path);
  }, [selection, indexPage]);

  // Set when the user opens or closes a record, so focus moves only then.
  const userNavigated = useRef(false);
  const returnFocus = useRef<HTMLElement | null>(null);

  const openSelection = useCallback((next: ArchiveSelection | null) => {
    userNavigated.current = true;
    if (next && document.activeElement instanceof HTMLElement) {
      returnFocus.current = document.activeElement;
    }
    setSelection((current) => (sameSelection(current, next) ? current : next));
    setIndexPage(null);
  }, []);

  const openIndex = useCallback((next: IndexPath) => {
    userNavigated.current = true;
    setSelection(null);
    setIndexPage(next);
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

  // Date-dependent: compute after mount so prerendered HTML hydrates cleanly.
  const [dailyQuestion, setDailyQuestion] = useState<ReturnType<typeof getDailyQuestion>>(null);
  useEffect(() => {
    setDailyQuestion(data ? getDailyQuestion(data.games, data.districts) : null);
  }, [data]);

  useEffect(() => {
    track('pageview', { path: !selection && indexPage ? `/${indexPage}` : selectionToPath(selection) });
  }, [selection, indexPage]);

  useEffect(() => {
    if (!data || !validSelection) {
      document.title = indexPage
        ? `${indexPage[0].toUpperCase()}${indexPage.slice(1)} — Panem Archives`
        : 'Panem Archives';
      return;
    }
    const label = selectionLabel(validSelection, data.games, data.districts, data.people);
    document.title = `${label} — Panem Archives`;
  }, [data, validSelection, indexPage]);

  const announcement =
    data && validSelection
      ? selectionLabel(validSelection, data.games, data.districts, data.people)
      : '';

  useEffect(() => {
    if (!userNavigated.current) return;
    userNavigated.current = false;
    if (validSelection || indexPage) {
      document.querySelector<HTMLElement>('#panel-heading')?.focus();
      return;
    }
    const target =
      returnFocus.current && returnFocus.current.isConnected && !returnFocus.current.closest('#archive-panel')
        ? returnFocus.current
        : document.querySelector<HTMLElement>('.map-stage');
    returnFocus.current = null;
    target?.focus();
  }, [validSelection, indexPage]);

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
      if (!district) return;
      track('map_click', { path: `/districts/${district.id}` });
      openSelection({ type: 'district', id: district.id });
    },
    [data, openSelection],
  );

  if (!data) {
    return (
      <div className="shell">
        <header>
          <h1 className="brand">PANEM ARCHIVES</h1>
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

  if (!validSelection && indexPage) {
    panel = (
      <IndexPage
        key={indexPage}
        kind={indexPage}
        districts={data.districts}
        games={data.games}
        people={data.people}
        onOpen={openSelection}
        onClose={() => openSelection(null)}
      />
    );
  } else if (validSelection?.type === 'district' && selectedDistrict) {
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
      <a className="skip-link" href="#archive-panel">Skip to archive panel</a>
      <div className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div>
      <header>
        <h1 className="brand">PANEM ARCHIVES</h1>
        <SearchBar
          games={data.games}
          districts={data.districts}
          people={data.people}
          onOpen={openSelection}
        />
        <nav className="header-nav" aria-label="Browse">
          {(['districts', 'games', 'people'] as const).map((kind) => (
            <a
              key={kind}
              href={`/${kind}`}
              aria-current={!validSelection && indexPage === kind ? 'page' : undefined}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                event.preventDefault();
                openIndex(kind);
              }}
            >
              {kind[0].toUpperCase() + kind.slice(1)}
            </a>
          ))}
        </nav>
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
