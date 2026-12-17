import { hasFanChronicle } from '../../data/api';
import { gameYears } from '../game/game-register';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { District, GameFile, Person } from '../../types/schema';
import { EvidenceBadge } from '../../components/Badge';
import { EVIDENCE_LABELS, evidenceFor, type EvidenceKind } from '../../components/evidence';
import { gameLabel } from '../archive/format';
import { victorByUnarchivedGameYear } from '../archive/record-utils';
import { selectionToPath, type ArchiveSelection } from '../archive/selection';
import { plainClick } from '../../components/RecordLink';
import { track } from '../../lib/metrics';
import { diverseSearchResults, groupSearchResults, searchGroupOrder, searchGroupTitles, type SearchGroup, type SearchItem } from './search-groups';

export type { SearchItem } from './search-groups';

function itemPath(item: SearchItem): string {
  if ('fanYear' in item) return `/games/${item.fanYear}/#fan-chronicle`;
  if ('path' in item) return item.path;
  return selectionToPath(item.selection);
}

export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function scoreText(text: string, normalizedQuery: string, fuzzy = true): number {
  const normalizedText = normalize(text);
  if (!normalizedQuery) return -1;
  if (normalizedText === normalizedQuery) return 100;
  if (normalizedText.startsWith(normalizedQuery)) return 80 - normalizedText.length / 100;
  if (normalizedText.includes(normalizedQuery)) {
    return 60 - normalizedText.indexOf(normalizedQuery) / 10;
  }

  if (!fuzzy) return -1;
  let queryIndex = 0;
  for (const character of normalizedText) {
    if (character === normalizedQuery[queryIndex]) queryIndex += 1;
    if (queryIndex === normalizedQuery.length) break;
  }
  if (queryIndex !== normalizedQuery.length) return -1;
  return 20 - (normalizedText.length - normalizedQuery.length) / 100;
}

// A district can be named in the books while its industry comes from a film.
// Qualify only details whose source differs from the badge beside the result name.
function previewField<T extends District | GameFile>(record: T, field: keyof T & string, headline?: EvidenceKind): string {
  const value = record[field];
  if (typeof value !== 'string' || value === 'Unknown') return '';
  const basis = evidenceFor(record, field);
  return basis && basis !== headline ? `${value} (${EVIDENCE_LABELS[basis]})` : value;
}

export function buildItems(games: GameFile[], districts: District[], people: Person[], fanCanonEnabled = false): SearchItem[] {
  const districtById = new Map(districts.map((district) => [district.id, district]));
  const items: SearchItem[] = [
    ...districts.map((district) => {
      const basis = evidenceFor(district, 'name');
      return {
        key: `district:${district.id}`, label: district.name, basis, group: 'district' as const,
        detail: [previewField(district, 'industry', basis), previewField(district, 'region', basis)].filter(Boolean).join(' · '),
        selection: { type: 'district' as const, id: district.id },
      };
    }),
    ...games.map((game) => {
      const basis = evidenceFor(game);
      return {
        key: `game:${game.id}`, label: game.name, basis, group: 'game' as const,
        detail: [previewField(game, 'era', basis), previewField(game, 'arena', basis)].filter(Boolean).join(' · '),
        selection: { type: 'game' as const, id: game.id },
      };
    }),
    ...people.map((person) => ({
      key: `person:${person.id}`,
      label: person.name,
      detail: `${districtById.get(person.districtId)?.name ?? `District ${person.districtId}`} · ${person.gamesWon.length || person.uncertain?.includes('gamesWon') ? 'victor' : 'person'}`,
      basis: evidenceFor(person, 'name'), group: 'person' as const,
      selection: { type: 'person' as const, id: person.id },
    })),
  ];

  const partialVictorByYear = victorByUnarchivedGameYear(
    people,
    new Set(games.map((game) => game.id)),
  );
  for (const [gameYear, person] of [...partialVictorByYear.entries()].sort((a, b) => a[0] - b[0])) {
    items.push({
      key: `partial-game:${gameYear}`,
      label: gameLabel(gameYear),
      detail: `Game file is not archived · opens the victor record for ${person.name}`,
      basis: evidenceFor(person, 'gamesWon'), group: 'game' as const,
      selection: { type: 'person', id: person.id },
    });
  }

  for (const year of gameYears) {
    if (games.some(g => g.id === year) || partialVictorByYear.has(year)) continue;
    const fanAvailable = fanCanonEnabled && hasFanChronicle(year);
    items.push({ key: `year:${year}`, label: gameLabel(year), detail: fanAvailable ? 'Fan-written · No book or film file' : 'No book or film file', basis: fanAvailable ? 'fan-story' : undefined, group: 'game' as const, selection: { type: 'game', id: year } });
  }

  for (const game of games) {
    for (const tribute of game.tributes) {
      if (tribute.personId) continue;
      items.push({
        key: `tribute:${tribute.id}`,
        label: tribute.name,
        detail: `${districtById.get(tribute.districtId)?.name ?? `District ${tribute.districtId}`} · ${gameLabel(game.id)}`,
        basis: evidenceFor(tribute, 'name'), group: 'tribute' as const,
        selection: { type: 'tribute', id: tribute.id },
      });
    }
  }
  return items;
}

export function searchArchiveItems(items: SearchItem[], query: string, limit?: number): SearchItem[] {
  const term = normalize(query);
  if (!term) return [];
  const results = items
    .map((item) => {
      // Name matches only; district and year queries should still lead to archive records.
      if ('fanYear' in item) return { item, score: scoreText(item.label, term, false) };
      const labelScore = scoreText(item.label, term);
      const detailScore = scoreText(item.detail, term) - 20;
      return { item, score: Math.max(labelScore, detailScore) };
    })
    .filter((result) => result.score >= 0)
    .sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label))
    .map((result) => result.item);
  return limit === undefined ? results : results.slice(0, limit);
}

interface Props {
  games: GameFile[];
  districts: District[];
  people: Person[];
  fanCanonEnabled: boolean;
  onOpen: (selection: ArchiveSelection) => void;
  onOpenFan?: (year: number) => void;
}

export default function SearchBar({ games, districts, people, fanCanonEnabled, onOpen, onOpenFan }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string>();
  const [typeFilter, setTypeFilter] = useState<'all' | SearchGroup>('all');
  const [fanItems, setFanItems] = useState<SearchItem[] | null>(null);
  const [theoryItems, setTheoryItems] = useState<SearchItem[] | null>(null);
  const [fanError, setFanError] = useState(false);
  const [theoryError, setTheoryError] = useState(false);
  const showResults = open && Boolean(query.trim());
  useEffect(() => {
    if (!showResults || fanItems || !fanCanonEnabled || !['all', 'fan'].includes(typeFilter)) return;
    let current = true;
    setFanError(false);
    import('virtual:fan-search-index').then(({ default: rows }) => {
      if (!current) return;
      setFanItems(rows.map(([name, year, district, victor, id], i) => ({
        key: `fan:${i}`, label: name, basis: 'fan-story' as const, group: 'fan' as const,
        detail: ['Fan-written', gameLabel(year), district && `District ${district}`, victor ? 'victor' : 'tribute'].filter(Boolean).join(' · '),
        ...(id ? { selection: { type: 'fan-tribute' as const, id } } : { fanYear: year }),
      })));
    }).catch(() => { if (current) setFanError(true); });
    return () => { current = false; };
  }, [showResults, fanItems, fanCanonEnabled, typeFilter]);
  useEffect(() => {
    if (!showResults || theoryItems || !['all', 'theory'].includes(typeFilter)) return;
    let current = true;
    setTheoryError(false);
    import('virtual:theory-search-index').then(({ default: rows }) => {
      if (!current) return;
      setTheoryItems(rows.map(([title, id, question]) => ({
        key: `theory:${id}`, label: title, basis: 'theory' as const, group: 'theory' as const,
        detail: question,
        path: `/theories/${id}/`,
      })));
    }).catch(() => { if (current) setTheoryError(true); });
    return () => { current = false; };
  }, [showResults, theoryItems, typeFilter]);
  const items = useMemo(() => buildItems(games, districts, people, fanCanonEnabled), [games, districts, people, fanCanonEnabled]);
  const rankedResults = useMemo(() => searchArchiveItems([
    ...items,
    ...(fanCanonEnabled ? fanItems ?? [] : []),
    ...(theoryItems ?? []),
  ], query), [items, fanItems, theoryItems, query, fanCanonEnabled]);
  const limitedResults = useMemo(() => diverseSearchResults(
    typeFilter === 'all' ? rankedResults : rankedResults.filter((item) => item.group === typeFilter),
  ), [rankedResults, typeFilter]);
  const groupedResults = useMemo(() => groupSearchResults(limitedResults), [limitedResults]);
  const results = useMemo(() => groupedResults.flatMap(({ items: groupItems }) => groupItems), [groupedResults]);
  const activeIndex = results.findIndex(item => item.key === activeKey);

  useEffect(() => {
    if (!fanCanonEnabled && typeFilter === 'fan') setTypeFilter('all');
  }, [fanCanonEnabled, typeFilter]);

  useEffect(() => {
    const active = results[activeIndex];
    if (!open || !active) return;
    document
      .getElementById(`search-result-${active.key}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open, results]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const closeOnBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
  };

  const choose = (item: SearchItem) => {
    // Fan entries never resolve to official people, even when a name matches exactly.
    const path = itemPath(item);
    // Record the chosen result's path, never the raw query text.
    track('search', { path: `/search${path}`.slice(0, 64) });
    if ('fanYear' in item) {
      if (onOpenFan) onOpenFan(item.fanYear);
      else window.location.assign(path);
    } else if ('path' in item) window.location.assign(item.path);
    else onOpen(item.selection);
    setQuery('');
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && results.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActiveKey(results[activeIndex < 0 ? 0 : (activeIndex + 1) % results.length].key);
    } else if (event.key === 'ArrowUp' && results.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActiveKey(results[activeIndex < 0 ? results.length - 1 : (activeIndex - 1 + results.length) % results.length].key);
    } else if (event.key === 'Enter' && results.length > 0) {
      event.preventDefault();
      choose(activeIndex >= 0 ? results[activeIndex] : results[0]);
    } else if (event.key === 'Escape') {
      setQuery('');
      setOpen(false);
    }
  };

  const showOptions = showResults && results.length > 0;
  const fanRelevant = fanCanonEnabled && ['all', 'fan'].includes(typeFilter);
  const theoryRelevant = ['all', 'theory'].includes(typeFilter);
  const fanReady = !fanRelevant || fanItems != null;
  const theoryReady = !theoryRelevant || theoryItems != null;
  const fanFailure = fanRelevant && fanError;
  const theoryFailure = theoryRelevant && theoryError;
  const loadingMessage = fanRelevant && theoryRelevant ? 'Searching the fan archive and theories…' : fanRelevant ? 'Searching the fan archive…' : 'Searching theories…';

  return (
    <div className="archive-search" ref={rootRef} onBlur={closeOnBlur}>
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showOptions}
        aria-controls={showOptions ? 'archive-search-results' : undefined}
        aria-activedescendant={
          showResults && results[activeIndex] ? `search-result-${results[activeIndex].key}` : undefined
        }
        aria-label="Search the archives"
        placeholder="Search the archive…"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveKey(undefined);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {showResults && <div className="search-results">
        <select
          className="search-type-select"
          aria-label="Filter search results by type"
          value={typeFilter}
          onChange={(event) => {
            setTypeFilter(event.target.value as 'all' | SearchGroup);
            setActiveKey(undefined);
            inputRef.current?.focus();
          }}
        >
          <option value="all">All types</option>
          {searchGroupOrder.filter((group) => group !== 'fan' || fanCanonEnabled).map((group) => <option key={group} value={group}>{searchGroupTitles[group]}</option>)}
        </select>
        {(!fanReady || !theoryReady || !showOptions) && <div className="search-empty" role="status" aria-live="polite">{
          fanFailure || theoryFailure ? (showOptions ? 'Some archive results are unavailable.' : 'No matching archive records. Some archive results are unavailable.')
          : !fanReady || !theoryReady ? loadingMessage : 'No matching records. Try a name, district number, or Games year.'
        }</div>}
        {showOptions && <div id="archive-search-results" role="listbox" aria-label="Matching archive records">
          {groupedResults.map(({ group, title, items: groupItems }) => (
            <div role="group" aria-labelledby={`search-group-${group}`} key={group}>
              <div className="search-group-heading" id={`search-group-${group}`}>
                <span>{title}</span>
                <span className="search-group-count">{groupItems.length} {groupItems.length === 1 ? 'result' : 'results'}</span>
              </div>
              {groupItems.map((item) => {
                const index = results.indexOf(item);
                return <a
                  href={itemPath(item)}
                  role="option"
                  aria-selected={index === activeIndex}
                  id={`search-result-${item.key}`}
                  className={`search-result${index === activeIndex ? ' active' : ''}`}
                  key={item.key}
                  tabIndex={-1}
                  onClick={(event) => {
                    if (!plainClick(event)) return;
                    event.preventDefault();
                    choose(item);
                  }}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveKey(item.key)}
                >
                  <span className="result-label">
                    <span>{item.label}</span>
                    {item.basis && <EvidenceBadge basis={item.basis} />}
                  </span>
                  <span className="result-detail">{item.detail}</span>
                </a>;
              })}
            </div>
          ))}
        </div>}
      </div>}
    </div>
  );
}
