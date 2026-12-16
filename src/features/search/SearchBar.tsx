import { useEffect, useMemo, useRef, useState } from 'react';
import type { District, GameFile, Person, Source } from '../../types/schema';
import Badge from '../../components/Badge';
import { gameLabel } from '../archive/format';
import type { ArchiveSelection } from '../archive/selection';

interface SearchItem {
  key: string;
  label: string;
  detail: string;
  source: Source;
  selection: ArchiveSelection;
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreText(text: string, query: string): number {
  const normalizedText = normalize(text);
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return -1;
  if (normalizedText === normalizedQuery) return 100;
  if (normalizedText.startsWith(normalizedQuery)) return 80 - normalizedText.length / 100;
  if (normalizedText.includes(normalizedQuery)) {
    return 60 - normalizedText.indexOf(normalizedQuery) / 10;
  }

  let queryIndex = 0;
  for (const character of normalizedText) {
    if (character === normalizedQuery[queryIndex]) queryIndex += 1;
    if (queryIndex === normalizedQuery.length) break;
  }
  if (queryIndex !== normalizedQuery.length) return -1;
  return 20 - (normalizedText.length - normalizedQuery.length) / 100;
}

function buildItems(games: GameFile[], districts: District[], people: Person[]): SearchItem[] {
  const districtById = new Map(districts.map((district) => [district.id, district]));
  const items: SearchItem[] = [
    ...districts.map((district) => ({
      key: `district:${district.id}`,
      label: district.name,
      detail: `${district.industry} · ${district.region}`,
      source: district.source,
      selection: { type: 'district' as const, id: district.id },
    })),
    ...games.map((game) => ({
      key: `game:${game.id}`,
      label: game.name,
      detail: [game.era, game.arena].filter(Boolean).join(' · '),
      source: game.source,
      selection: { type: 'game' as const, id: game.id },
    })),
    ...people.map((person) => ({
      key: `person:${person.id}`,
      label: person.name,
      detail: `${districtById.get(person.districtId)?.name ?? `District ${person.districtId}`} · victor archive`,
      source: person.source,
      selection: { type: 'person' as const, id: person.id },
    })),
  ];

  for (const game of games) {
    for (const tribute of game.tributes) {
      if (tribute.personId) continue;
      items.push({
        key: `tribute:${tribute.id}`,
        label: tribute.name,
        detail: `${districtById.get(tribute.districtId)?.name ?? `District ${tribute.districtId}`} · ${gameLabel(game.id)}`,
        source: tribute.source,
        selection: { type: 'tribute', id: tribute.id },
      });
    }
  }
  return items;
}

interface Props {
  games: GameFile[];
  districts: District[];
  people: Person[];
  onOpen: (selection: ArchiveSelection) => void;
}

export default function SearchBar({ games, districts, people, onOpen }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const items = useMemo(() => buildItems(games, districts, people), [games, districts, people]);

  const results = useMemo(() => {
    if (!normalize(query)) return [];
    return items
      .map((item) => {
        const labelScore = scoreText(item.label, query);
        const detailScore = scoreText(item.detail, query) - 20;
        return { item, score: Math.max(labelScore, detailScore) };
      })
      .filter((result) => result.score >= 0)
      .sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label))
      .slice(0, 8)
      .map((result) => result.item);
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const choose = (item: SearchItem) => {
    onOpen(item.selection);
    setQuery('');
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && results.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (index + 1) % results.length);
    } else if (event.key === 'ArrowUp' && results.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (index - 1 + results.length) % results.length);
    } else if (event.key === 'Enter' && results.length > 0) {
      event.preventDefault();
      choose(results[activeIndex] ?? results[0]);
    } else if (event.key === 'Escape') {
      setQuery('');
      setOpen(false);
    }
  };

  return (
    <div className="archive-search" ref={rootRef}>
      <input
        type="search"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="archive-search-results"
        aria-activedescendant={results[activeIndex] ? `search-result-${results[activeIndex].key}` : undefined}
        aria-label="Search the archives"
        placeholder="Search tributes, victors, districts"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {open && normalize(query) && (
        <div className="search-results" id="archive-search-results" role="listbox">
          {results.length === 0 && <div className="search-empty">No archive records match.</div>}
          {results.map((item, index) => (
            <button
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              id={`search-result-${item.key}`}
              className={`search-result${index === activeIndex ? ' active' : ''}`}
              key={item.key}
              onClick={() => choose(item)}
              onMouseEnter={() => setActiveIndex(index)}
            >
              <span className="result-label">
                <Badge source={item.source} />
                {item.label}
              </span>
              <span className="result-detail">{item.detail}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
