import { SITE_NAME, pageTitle } from './config/site';
import { ROUTE_CHANGE } from './lib/routeHead';
import { FIRST_GAME, LAST_GAME } from './features/game/game-register';
import { Fragment, useSyncExternalStore, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PanemMap from './features/map/PanemMap';
import DistrictPanel from './features/district/DistrictPanel';
import { useRecordEntry } from './components/ArchiveMotion';
import ExploreMenu from './components/ExploreMenu';
import { AboutPanel } from './components/ArchiveGuide';
import { plainClick } from './components/RecordLink';
import GamePanel, { MissingGamePanel } from './features/game/GamePanel';
import PersonPanel from './features/person/PersonPanel';
import HomePanel from './features/home/HomePanel';
import { track } from './lib/metrics';
import SearchBar from './features/search/SearchBar';
import SearchPage from './features/search/SearchPage';
import Timeline from './features/timeline/Timeline';
import TimelinePage from './features/timeline/TimelinePage';
import { getArchiveSnapshot } from './data/api';
import { findTributeAppearance, selectionForTribute, selectionLabel } from './features/archive/derive';
import FieldNotes from './features/field-notes/FieldNotes';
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
    return selection.id >= FIRST_GAME && selection.id <= LAST_GAME;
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

// Match sequential keyboard navigation to the reading order of the stacked layout.
const compactQuery = '(max-width: 800px)';
const compactSnapshot = () => window.matchMedia(compactQuery).matches;
function onLayoutChange(notify: () => void) {
  const media = window.matchMedia(compactQuery);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
}
const serverLayout = () => false;

export default function App({ initialPath }: { initialPath?: string }) {
  const [data] = useState<ArchiveData | null>(getArchiveSnapshot);
  const [selection, setSelection] = useState<ArchiveSelection | null>(() =>
    selectionFromPath(initialPath ?? window.location.pathname),
  );
  const [indexPage, setIndexPage] = useState<IndexPath | null>(() =>
    indexFromPath(initialPath ?? window.location.pathname),
  );
  const compact = useSyncExternalStore(onLayoutChange, compactSnapshot, serverLayout);
  const { passport, markVisited, answerDaily } = usePassport();

  useEffect(() => {
    const syncFromLocation = () => {
      userNavigated.current = true;
      setSelection(selectionFromLocation());
      setIndexPage(indexFromPath(window.location.pathname));
    };
    if (window.location.pathname.replace(/\/$/, '') === '/search') document.querySelector<HTMLInputElement>('.search-page-input, .archive-search input')?.focus();
    const legacy = selectionFromHash(window.location.hash);
    if (legacy) {
      window.history.replaceState(null, '', selectionToPath(legacy));
      window.dispatchEvent(new Event(ROUTE_CHANGE));
      syncFromLocation();
    }
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, []);

  // Set when the user opens or closes a record, so focus moves only then.
  const userNavigated = useRef(false);
  const returnFocus = useRef<HTMLElement | SVGElement | null>(null);

  const openSelection = useCallback((next: ArchiveSelection | null) => {
    userNavigated.current = true;
    const origin = document.activeElement;
    if (next && (origin instanceof HTMLElement || origin instanceof SVGElement) && !origin.closest('#archive-panel')) {
      returnFocus.current = origin;
    }
    const path = selectionToPath(next);
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
      window.dispatchEvent(new Event(ROUTE_CHANGE));
    }
    setSelection((current) => (sameSelection(current, next) ? current : next));
    setIndexPage(null);
  }, []);

  const openIndex = useCallback((next: IndexPath) => {
    userNavigated.current = true;
    if (document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
    setSelection(null);
    const path = `/${next}/`;
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
      window.dispatchEvent(new Event(ROUTE_CHANGE));
    }
    setIndexPage(next);
  }, []);

  const validSelection = useMemo(() => {
    if (!data || !selection || !selectionExists(selection, data)) return null;
    return selection;
  }, [data, selection]);

  useRecordEntry(validSelection ? selectionToPath(validSelection) : indexPage ?? '/');

  useEffect(() => {
    if (!data || !validSelection) return;
    if (validSelection.type === 'game' && !data.games.some(g => g.id === validSelection.id)) return;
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
    if (!data || indexPage !== 'reading-room') return;
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      const now = new Date();
      setDailyQuestion(getDailyQuestion(data.games, data.districts, now, data.people));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(refresh, midnight.getTime() - now.getTime() + 50);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [data, indexPage]);

  useEffect(() => {
    track('pageview', { path: !selection && indexPage ? `/${indexPage}` : selectionToPath(selection) });
  }, [selection, indexPage]);

  useEffect(() => {
    if (!import.meta.env.DEV) return; // Production titles come from the same head as the static HTML.
    if (!data || !validSelection) {
      document.title = indexPage
        ? pageTitle(indexPage === 'field-notes' ? 'Fan archive' : indexPage === 'reading-room' ? 'Reading room' : indexPage[0].toUpperCase() + indexPage.slice(1))
        : SITE_NAME;
      return;
    }
    const label = selectionLabel(validSelection, data.games, data.districts, data.people);
    document.title = pageTitle(label);
  }, [data, validSelection, indexPage]);

  const announcement =
    data && validSelection
      ? selectionLabel(validSelection, data.games, data.districts, data.people)
      : indexPage ? `${indexPage} index` : 'Atlas home';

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
          <h1 className="brand">{SITE_NAME}</h1>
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

  let panel = indexPage === 'reading-room' ? (
    <HomePanel
      games={data.games}
      districts={data.districts}
      people={data.people}
      question={dailyQuestion}
      daily={passport.daily}
      visited={passport.visited}
      onClose={() => openSelection(null)}
      onAnswerDaily={answerDaily}
      onOpen={openSelection}
    />
  ) : null;

  if (!validSelection && indexPage === 'about') {
    panel = <AboutPanel onClose={() => openSelection(null)} />;
  } else if (!validSelection && indexPage === 'field-notes') {
    panel = <FieldNotes onOpen={openSelection} onClose={() => openSelection(null)} />;
  } else if (!validSelection && indexPage === 'timeline') {
    panel = <TimelinePage games={data.games} people={data.people} onOpen={openSelection} onClose={() => openSelection(null)} />;
  } else if (!validSelection && indexPage === 'search') {
    panel = <SearchPage games={data.games} districts={data.districts} people={data.people} onOpen={openSelection} onClose={() => openSelection(null)} />;
  } else if (!validSelection && indexPage && indexPage !== 'field-notes' && indexPage !== 'reading-room' && indexPage !== 'about' && indexPage !== 'timeline' && indexPage !== 'search') {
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
    if (!game) {
      panel = <MissingGamePanel year={validSelection.id} people={data.people} onOpen={openSelection} onClose={() => openSelection(null)} />;
    } else {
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

  const map = <PanemMap key="atlas" selectedId={selectedSvgId} highlightedIds={highlightedIds} onSelect={onMapSelect} />;
  const file = <Fragment key="file">{panel}</Fragment>;
  const Masthead = panel ? 'div' : 'h1';
  return (
    <div className="shell" data-view={validSelection?.type ?? indexPage ?? 'home'}>
      <a className="skip-link" href={panel ? '#archive-panel' : '#atlas-main'}>{panel ? 'Skip to archive panel' : 'Skip to map'}</a>
      <div className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div>
      <header>
        <Masthead className="brand"><a className="brand-link" href="/" onClick={event => {
          if (!plainClick(event)) return;
          event.preventDefault(); openSelection(null);
        }}><img className="brand-seal" src="/atlas-seal.svg" alt="" width="36" height="36" /><span>{SITE_NAME}</span></a>{!panel && <span className="sr-only">: Hunger Games map and archive</span>}</Masthead>
        <SearchBar
          games={data.games}
          districts={data.districts}
          people={data.people}
          onOpen={openSelection}
          onOpenFan={year => {
            openSelection({ type: 'game', id: year });
            window.history.replaceState(null, '', `${selectionToPath({ type: 'game', id: year })}#fan-chronicle`);
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          }}
        />
        <ExploreMenu current={validSelection ? null : indexPage} onOpen={openIndex} />
      </header>
      <main id="atlas-main" tabIndex={-1}>
        {compact && (validSelection || indexPage) ? [file, map] : [map, file]}
      </main>
      <Timeline
        games={data.games}
        selectedGameId={validSelection?.type === 'game' ? validSelection.id : null}
        onSelect={(gameId) => openSelection({ type: 'game', id: gameId })}
      />
    </div>
  );
}
