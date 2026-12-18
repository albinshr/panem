import { SITE_NAME, pageTitle } from './config/site';
import { ROUTE_CHANGE } from './lib/routeHead';
import { FIRST_GAME, LAST_GAME } from './features/game/game-register';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PanemMap from './features/map/PanemMap';
import GameAtlas from './features/arena/arena-loader';
import { useRecordEntry } from './components/ArchiveMotion';
import ExploreMenu from './components/ExploreMenu';
import SectionNav, { sectionForRoute } from './components/SectionNav';
import { aboutPanelSlot } from './components/archive-guide-slot';
import { plainClick } from './components/RecordLink';
import HomeEngagement from './features/home/HomeEngagement';
import ArenaPanel from './features/daily-arena/arena-panel-loader';
import ReapingSixteenPanel from './features/reaping-sixteen/reaping-panel-loader';
import { track } from './lib/metrics';
import SearchBar from './features/search/SearchBar';
import Timeline from './features/timeline/Timeline';
import { getArchiveSnapshot } from './data/api';
import { fanTributeDistrictFromId, fanTributeYearFromId } from './data/fan-chronicle/ids';
import { findTributeAppearance, selectionForTribute, selectionLabel } from './features/archive/derive';
import FanHiddenPanel from './features/fan-chronicle/FanHiddenPanel';
import FanCanonToggle from './components/FanCanonToggle';
import { useFanCanonPreference } from './features/archive/useFanCanon';
import {
  indexFromPath,
  sameSelection,
  selectionFromHash,
  selectionFromPath,
  selectionKey,
  selectionToPath,
  type ArchiveSelection,
  type IndexPath,
} from './features/archive/selection';
import { withAtlasQuery } from './features/map/atlas-url-state';
import { getDailyQuestion } from './features/engagement/daily';
import { chooseMapQuizQuestion, type MapQuizState } from './features/engagement/map-quiz';
import { useReadingHistory } from './features/engagement/reading-history';
import { usePassport } from './features/engagement/usePassport';
import {
  districtPanelSlot,
  fanTributePanelSlot,
  fieldNotesSlot,
  gamePanelSlot,
  homePanelSlot,
  indexPageSlot,
  missingGamePanelSlot,
  personPanelSlot,
  searchPageSlot,
  timelinePageSlot,
} from './features/panels/panel-slots';
import TourControls from './features/tours/TourControls';
import {
  findStoryTour,
  parseTourPosition,
  resolveActiveTour,
  withTourQuery,
  type TourPosition,
} from './features/tours/tours';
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
  if (selection.type === 'fan-tribute') {
    return fanTributeYearFromId(selection.id) != null;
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

  if (selection.type === 'fan-tribute') {
    const districtId = fanTributeDistrictFromId(selection.id);
    return districtId ? svgIdsForDistrictIds([districtId], data.districts) : [];
  }

  const game = data.games.find((candidate) => candidate.id === selection.id);
  if (!game) return [];

  const victorDistrictIds = game.victorIds.flatMap((victorId) => {
    const victor = data.people.find((person) => person.id === victorId);
    return victor ? [victor.districtId] : [];
  });
  return svgIdsForDistrictIds(victorDistrictIds, data.districts);
}

function selectionFromLocation(): ArchiveSelection | null {
  // Old shared links used #/type/id; keep them working.
  return selectionFromHash(window.location.hash) ?? selectionFromPath(window.location.pathname);
}

export default function App({ initialPath }: { initialPath?: string }) {
  const [data] = useState<ArchiveData | null>(getArchiveSnapshot);
  const [selection, setSelection] = useState<ArchiveSelection | null>(() =>
    selectionFromPath(initialPath ?? window.location.pathname),
  );
  const [indexPage, setIndexPage] = useState<IndexPath | null>(() =>
    indexFromPath(initialPath ?? window.location.pathname),
  );
  const { passport, markVisited, answerDaily } = usePassport();
  const visitedDistrictIds = useMemo(
    () => passport.visited.flatMap((key) => key.startsWith('district:') ? [key.slice('district:'.length)] : []),
    [passport.visited],
  );
  const { entries: recentHistory, markOpened, clearHistory } = useReadingHistory();
  const [fanCanonEnabled, setFanCanonEnabled] = useFanCanonPreference();
  const [mapQuiz, setMapQuiz] = useState<MapQuizState | null>(null);
  const [tourPosition, setTourPosition] = useState<TourPosition | null>(null);

  useEffect(() => {
    const syncFromLocation = () => {
      userNavigated.current = true;
      setSelection(selectionFromLocation());
      setIndexPage(indexFromPath(window.location.pathname));
      setTourPosition(parseTourPosition(window.location.search));
    };
    setTourPosition(parseTourPosition(window.location.search));
    if (window.location.pathname.replace(/\/$/, '') === '/search') document.querySelector<HTMLInputElement>('.search-page-input, .archive-search input')?.focus();
    const legacy = selectionFromHash(window.location.hash);
    if (legacy) {
      window.history.replaceState(null, '', withAtlasQuery(selectionToPath(legacy), window.location.search));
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
    setMapQuiz(null);
    setTourPosition(null);
    userNavigated.current = true;
    const origin = document.activeElement;
    if (next && (origin instanceof HTMLElement || origin instanceof SVGElement) && !origin.closest('#archive-panel')) {
      returnFocus.current = origin;
    }
    const basePath = selectionToPath(next);
    const path = withAtlasQuery(basePath, window.location.search);
    if (window.location.pathname !== basePath) {
      window.history.pushState(null, '', path);
      window.dispatchEvent(new Event(ROUTE_CHANGE));
    } else if (parseTourPosition(window.location.search) && `${window.location.pathname}${window.location.search}` !== path) {
      window.history.replaceState(null, '', path);
      window.dispatchEvent(new Event(ROUTE_CHANGE));
    }
    setSelection((current) => (sameSelection(current, next) ? current : next));
    setIndexPage(null);
  }, []);

  const openIndex = useCallback((next: IndexPath) => {
    setMapQuiz(null);
    setTourPosition(null);
    userNavigated.current = true;
    if (document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
    setSelection(null);
    const basePath = `/${next}/`;
    const path = withAtlasQuery(basePath, window.location.search);
    if (window.location.pathname !== basePath) {
      window.history.pushState(null, '', path);
      window.dispatchEvent(new Event(ROUTE_CHANGE));
    }
    setIndexPage(next);
  }, []);

  const validSelection = useMemo(() => {
    if (!data || !selection || !selectionExists(selection, data)) return null;
    return selection;
  }, [data, selection]);
  const fanTributeHidden = validSelection?.type === 'fan-tribute' && !fanCanonEnabled;
  const activeTour = useMemo(
    () => resolveActiveTour(tourPosition, validSelection),
    [tourPosition, validSelection],
  );

  const openTourStop = useCallback((tourId: string, stopIndex: number) => {
    const tour = findStoryTour(tourId);
    const stop = tour?.stops[stopIndex];
    if (!tour || !stop) return;
    setMapQuiz(null);
    userNavigated.current = true;
    const origin = document.activeElement;
    if ((origin instanceof HTMLElement || origin instanceof SVGElement) && !origin.closest('#archive-panel')) {
      returnFocus.current = origin;
    }
    const basePath = selectionToPath(stop.selection);
    const path = withTourQuery(basePath, window.location.search, tour.id, stopIndex);
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (current !== path) {
      window.history.pushState(null, '', path);
      window.dispatchEvent(new Event(ROUTE_CHANGE));
    }
    setTourPosition({ tourId: tour.id, stopIndex });
    setSelection((currentSelection) => (sameSelection(currentSelection, stop.selection) ? currentSelection : stop.selection));
    setIndexPage(null);
  }, []);

  const exitTour = useCallback(() => {
    setTourPosition(null);
    const path = `${withAtlasQuery(window.location.pathname, window.location.search)}${window.location.hash}`;
    window.history.replaceState(null, '', path);
    window.dispatchEvent(new Event(ROUTE_CHANGE));
  }, []);

  useRecordEntry(validSelection ? selectionToPath(validSelection) : indexPage ?? '/');

  useEffect(() => {
    if (!data || !validSelection || fanTributeHidden) return;
    if (validSelection.type === 'tribute') {
      const appearance = findTributeAppearance(data.games, validSelection.id);
      if (appearance) {
        const canonicalSelection = selectionForTribute(appearance.tribute);
        markOpened(canonicalSelection);
        markVisited(canonicalSelection);
        return;
      }
    }
    markOpened(validSelection);
    markVisited(validSelection);
  }, [data, validSelection, fanTributeHidden, markVisited, markOpened]);

  const dailyEngagementRoute = indexPage === 'reading-room' || (!validSelection && !indexPage);

  // Date-dependent: compute after mount so prerendered HTML hydrates cleanly.
  const [dailyQuestion, setDailyQuestion] = useState<ReturnType<typeof getDailyQuestion>>(null);
  const [dailyQuestionReady, setDailyQuestionReady] = useState(false);
  useEffect(() => {
    if (!data || !dailyEngagementRoute) return;
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      const now = new Date();
      setDailyQuestion(getDailyQuestion(data.games, data.districts, now, data.people));
      setDailyQuestionReady(true);
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(refresh, midnight.getTime() - now.getTime() + 50);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [data, dailyEngagementRoute]);

  useEffect(() => {
    track('pageview', { path: !selection && indexPage ? `/${indexPage}` : selectionToPath(selection) });
  }, [selection, indexPage]);

  const answerDailyQuestion = useCallback((correct: boolean, answer: string) => {
    track('daily_question_answer', { path: `/reading-room/daily/${correct ? 'correct' : 'missed'}` });
    answerDaily(correct, answer);
  }, [answerDaily]);

  const openRandomUnopened = useCallback(() => {
    const selections: ArchiveSelection[] = [
      ...data.games.map((game) => ({ type: 'game' as const, id: game.id })),
      ...data.districts.map((district) => ({ type: 'district' as const, id: district.id })),
      ...data.people.map((person) => ({ type: 'person' as const, id: person.id })),
    ];
    const visited = new Set(passport.visited);
    const unopened = selections.filter((candidate) => !visited.has(selectionKey(candidate)));
    const pool = unopened.length > 0 ? unopened : selections;
    if (pool.length > 0) openSelection(pool[Math.floor(Math.random() * pool.length)]);
  }, [data, passport.visited, openSelection]);

  const fanTitleOverride = useRef(false);
  useEffect(() => {
    // Production titles normally come from the route head. Override only while
    // a fan record is hidden, then restore that record's title if it is switched back on.
    if (!import.meta.env.DEV && !fanTributeHidden && !fanTitleOverride.current) return;
    if (!data) return;
    if (fanTributeHidden) document.title = pageTitle('Fan canon hidden');
    else if (validSelection) document.title = pageTitle(selectionLabel(validSelection, data.games, data.districts, data.people));
    else if (import.meta.env.DEV) {
      document.title = indexPage
        ? pageTitle(indexPage === 'field-notes' ? 'Fan archive' : indexPage === 'reading-room' ? 'Reading room' : indexPage === 'arena' ? 'Daily arena' : indexPage === 'reaping' ? 'Reaping Sixteen' : indexPage[0].toUpperCase() + indexPage.slice(1))
        : SITE_NAME;
    }
    fanTitleOverride.current = fanTributeHidden;
  }, [data, validSelection, indexPage, fanTributeHidden]);

  const announcement =
    data && validSelection
      ? fanTributeHidden ? 'Fan canon hidden' : selectionLabel(validSelection, data.games, data.districts, data.people)
      : indexPage === 'arena' ? 'Daily arena' : indexPage === 'reaping' ? 'Reaping Sixteen' : indexPage ? `${indexPage} index` : 'Atlas home';

  useEffect(() => {
    if (!userNavigated.current) return;
    userNavigated.current = false;
    if (validSelection || indexPage) {
      document.querySelector<HTMLElement>('#panel-heading')?.focus({ preventScroll: window.scrollY === 0 });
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
    if (!data || !validSelection || fanTributeHidden) return [];
    return highlightedSvgIdsForSelection(validSelection, data);
  }, [data, validSelection, fanTributeHidden]);

  const startMapQuiz = useCallback((excludeId?: string) => {
    if (!data) return;
    const question = chooseMapQuizQuestion(data.districts, excludeId);
    if (question) setMapQuiz({ question });
  }, [data]);

  const answerMapQuiz = useCallback((districtId: string) => {
    setMapQuiz((current) => current && current.chosenId === undefined ? { ...current, chosenId: districtId } : current);
  }, []);

  const onMapSelect = useCallback(
    (svgId: string | null) => {
      const quizModeActive = Boolean(mapQuiz && !selection && !indexPage);
      const quizAwaitingAnswer = Boolean(mapQuiz && mapQuiz.chosenId === undefined && quizModeActive);
      if (!svgId) {
        if (!quizModeActive) openSelection(null);
        return;
      }
      const district = data?.districts.find((candidate) => candidate.svgPathId === svgId);
      if (!district) return;
      if (quizModeActive) {
        if (quizAwaitingAnswer) answerMapQuiz(district.id);
        return;
      }
      track('map_click', { path: `/districts/${district.id}` });
      openSelection({ type: 'district', id: district.id });
    },
    [answerMapQuiz, data, indexPage, mapQuiz, openSelection, selection],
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

  const AboutPanel = aboutPanelSlot.Component;
  const DistrictPanel = districtPanelSlot.Component;
  const GamePanel = gamePanelSlot.Component;
  const MissingGamePanel = missingGamePanelSlot.Component;
  const PersonPanel = personPanelSlot.Component;
  const FanTributePanel = fanTributePanelSlot.Component;
  const HomePanel = homePanelSlot.Component;
  const FieldNotes = fieldNotesSlot.Component;
  const IndexPage = indexPageSlot.Component;
  const SearchPage = searchPageSlot.Component;
  const TimelinePage = timelinePageSlot.Component;

  let panel = indexPage === 'reading-room' ? (
    <HomePanel
      games={data.games}
      districts={data.districts}
      people={data.people}
      question={dailyQuestion}
      daily={passport.daily}
      visited={passport.visited}
      recentHistory={recentHistory}
      fanCanonEnabled={fanCanonEnabled}
      onClearRecentHistory={clearHistory}
      onClose={() => openSelection(null)}
      onAnswerDaily={answerDailyQuestion}
      onOpen={openSelection}
    />
  ) : null;

  if (!validSelection && indexPage === 'arena') {
    panel = (
      <ArenaPanel
        fanCanonEnabled={fanCanonEnabled}
        visitedCount={passport.visited.length}
        onEnableFanCanon={() => setFanCanonEnabled(true)}
        onOpen={openSelection}
        onClose={() => openSelection(null)}
      />
    );
  } else if (!validSelection && indexPage === 'reaping') {
    panel = (
      <ReapingSixteenPanel
        games={data.games}
        districts={data.districts}
        people={data.people}
        onOpen={openSelection}
        onClose={() => openSelection(null)}
      />
    );
  } else if (!validSelection && indexPage === 'about') {
    panel = <AboutPanel onClose={() => openSelection(null)} />;
  } else if (!validSelection && indexPage === 'field-notes') {
    panel = fanCanonEnabled
      ? <FieldNotes onOpen={openSelection} onClose={() => openSelection(null)} />
      : <FanHiddenPanel onClose={() => openSelection(null)} onEnable={() => setFanCanonEnabled(true)} />;
  } else if (!validSelection && indexPage === 'timeline') {
    panel = <TimelinePage games={data.games} people={data.people} onOpen={openSelection} onClose={() => openSelection(null)} />;
  } else if (!validSelection && indexPage === 'search') {
    panel = <SearchPage games={data.games} districts={data.districts} people={data.people} fanCanonEnabled={fanCanonEnabled} onOpen={openSelection} onClose={() => openSelection(null)} />;
  } else if (!validSelection && indexPage && indexPage !== 'field-notes' && indexPage !== 'reading-room' && indexPage !== 'arena' && indexPage !== 'reaping' && indexPage !== 'about' && indexPage !== 'timeline' && indexPage !== 'search') {
    panel = (
      <IndexPage
        key={indexPage}
        kind={indexPage}
        districts={data.districts}
        games={data.games}
        people={data.people}
        fanCanonEnabled={fanCanonEnabled}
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
      panel = <MissingGamePanel year={validSelection.id} people={data.people} fanCanonEnabled={fanCanonEnabled} onOpen={openSelection} onClose={() => openSelection(null)} />;
    } else {
      panel = (
        <GamePanel
          game={game}
          districts={data.districts}
          people={data.people}
          fanCanonEnabled={fanCanonEnabled}
          onOpen={openSelection}
          onClose={() => openSelection(null)}
        />
      );
    }
  } else if (validSelection?.type === 'fan-tribute') {
    panel = fanCanonEnabled ? (
      <FanTributePanel
        key={validSelection.id}
        selection={validSelection}
        districts={data.districts}
        onOpen={openSelection}
        onClose={() => openSelection(null)}
      />
    ) : <FanHiddenPanel onClose={() => openSelection(null)} onEnable={() => setFanCanonEnabled(true)} />;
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

  const home = !validSelection && !indexPage;
  const selectedGame = validSelection?.type === 'game' ? data.games.find(game => game.id === validSelection.id) : undefined;
  const homeEngagement = home ? (
    <HomeEngagement
      question={dailyQuestion}
      questionReady={dailyQuestionReady}
      daily={passport.daily}
      games={data.games}
      districts={data.districts}
      people={data.people}
      onAnswerDaily={answerDailyQuestion}
      mapQuiz={mapQuiz}
      onStartMapQuiz={() => startMapQuiz()}
      onAnswerMapQuiz={answerMapQuiz}
      onNextMapQuiz={() => startMapQuiz(mapQuiz?.question.districtId)}
      onCloseMapQuiz={() => setMapQuiz(null)}
      onOpen={openSelection}
      onOpenRandom={openRandomUnopened}
    />
  ) : undefined;
  const map = validSelection?.type === 'game'
    ? <GameAtlas key={`game-atlas-${validSelection.id}`} year={validSelection.id} game={selectedGame} highlightedIds={highlightedIds} fanCanonEnabled={fanCanonEnabled} onSelect={onMapSelect} />
    : <PanemMap key="atlas" selectedId={selectedSvgId} highlightedIds={highlightedIds} visitedIds={visitedDistrictIds} onSelect={onMapSelect} showHomeGuide={home} homeEngagement={homeEngagement} />;
  const tourControls = activeTour ? (
    <TourControls
      active={activeTour}
      onMove={(stopIndex) => openTourStop(activeTour.tour.id, stopIndex)}
      onExit={exitTour}
    />
  ) : null;
  const file = tourControls
    ? <div key="file" className="record-column">{tourControls}{panel}</div>
    : <Fragment key="file">{panel}</Fragment>;
  const indexReadLabel = indexPage === 'field-notes' ? 'Fan archive'
    : indexPage === 'reading-room' ? 'Reading room'
    : indexPage === 'arena' ? 'daily arena'
    : indexPage === 'reaping' ? 'Reaping Sixteen'
    : indexPage === 'about' ? 'About the archive'
    : indexPage ? indexPage[0].toUpperCase() + indexPage.slice(1)
    : null;
  const selectedReadLabel = validSelection ? selectionLabel(validSelection, data.games, data.districts, data.people) : null;
  const readLabel = fanTributeHidden ? 'fan canon notice'
    : validSelection?.type === 'fan-tribute' && selectedReadLabel === validSelection.id ? 'fan tribute record'
    : selectedReadLabel ?? indexReadLabel;
  const readBelow = readLabel ? <a key="read-below" className="read-below" href="#panel-heading" onClick={(event) => {
    event.preventDefault();
    const heading = document.querySelector<HTMLElement>('#panel-heading');
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
  }}><span>Read {readLabel}</span><span aria-hidden="true">↓</span></a> : null;
  const backToMap = readLabel ? <a key="back-to-map" className="back-to-map" href="#atlas-main" onClick={(event) => {
    event.preventDefault();
    const target = document.querySelector<HTMLElement>('#atlas-main');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'start' });
  }}><span aria-hidden="true">↑</span><span>Back to map</span></a> : null;
  return (
    <div className="shell" data-view={validSelection?.type ?? indexPage ?? 'home'}>
      <a className="skip-link" href={panel ? '#archive-panel' : '#atlas-main'}>{panel ? 'Skip to archive panel' : 'Skip to map'}</a>
      <div className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div>
      <header>
        <div className="brand"><a className="brand-link" href="/" onClick={event => {
          if (!plainClick(event)) return;
          event.preventDefault(); openSelection(null);
        }}><img className="brand-seal" src="/atlas-seal.svg" alt="" width="36" height="36" /><span>{SITE_NAME}</span></a></div>
        <SearchBar
          games={data.games}
          districts={data.districts}
          people={data.people}
          fanCanonEnabled={fanCanonEnabled}
          onOpen={openSelection}
          onOpenFan={year => {
            openSelection({ type: 'game', id: year });
            window.history.replaceState(null, '', withAtlasQuery(`${selectionToPath({ type: 'game', id: year })}#fan-chronicle`, window.location.search));
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          }}
        />
        <div className="header-actions">
          <FanCanonToggle enabled={fanCanonEnabled} onChange={setFanCanonEnabled} />
          <ExploreMenu current={validSelection ? null : indexPage} fanCanonEnabled={fanCanonEnabled} onOpen={openIndex} />
        </div>
        <SectionNav active={sectionForRoute(validSelection, indexPage)} fanCanonEnabled={fanCanonEnabled} onOpen={openIndex} />
      </header>
      <main id="atlas-main" tabIndex={-1}>
        {[map, readBelow, backToMap, file]}
      </main>
      <Timeline
        games={data.games}
        fanCanonEnabled={fanCanonEnabled}
        selectedGameId={validSelection?.type === 'game' ? validSelection.id : null}
        onSelect={(gameId) => openSelection({ type: 'game', id: gameId })}
      />
    </div>
  );
}
