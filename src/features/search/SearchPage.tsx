import { useEffect, useMemo, useState } from 'react';
import { EvidenceBadge } from '../../components/Badge';
import Breadcrumbs from '../../components/Breadcrumbs';
import RecordLink from '../../components/RecordLink';
import { selectionToPath, type ArchiveSelection } from '../archive/selection';
import { track } from '../../lib/metrics';
import type { District, GameFile, Person } from '../../types/schema';
import { getArchiveRecordSummaries } from '../../data/api';
import { buildItems, searchArchiveItems, type SearchItem } from './SearchBar';
import './search-page.scss';

const groupTitles = [
  ['district', 'Districts'],
  ['game', 'Games'],
  ['person', 'People'],
  ['tribute', 'Tributes'],
] as const;

export default function SearchPage({ games, districts, people, fanCanonEnabled = false, onOpen, onClose }: {
  games: GameFile[];
  districts: District[];
  people: Person[];
  fanCanonEnabled?: boolean;
  onOpen: (selection: ArchiveSelection) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  useEffect(() => {
    const readQuery = () => setQuery(new URLSearchParams(window.location.search).get('q') ?? '');
    readQuery();
    window.addEventListener('popstate', readQuery);
    return () => window.removeEventListener('popstate', readQuery);
  }, []);

  const items = useMemo(() => buildItems(games, districts, people, getArchiveRecordSummaries(), fanCanonEnabled), [games, districts, people, fanCanonEnabled]);
  const results = useMemo(() => searchArchiveItems(items, query), [items, query]);
  const groups = groupTitles.map(([group, title]) => ({
    group,
    title,
    items: results.filter((item) => item.group === group && 'selection' in item),
  }));

  const updateQuery = (value: string) => {
    setQuery(value);
    const params = new URLSearchParams(window.location.search);
    if (value.trim()) params.set('q', value.trim());
    else params.delete('q');
    const suffix = params.toString();
    window.history.replaceState(null, '', `/search/${suffix ? `?${suffix}` : ''}`);
  };

  const choose = (item: SearchItem) => {
    if (!('selection' in item)) return;
    track('search', { path: `/search${selectionToPath(item.selection)}`.slice(0, 64) });
    onOpen(item.selection);
  };

  return <aside className="panel index-panel register-index search-page" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <button className="panel-close" onClick={onClose} aria-label="Close search">✕</button>
    <Breadcrumbs onHome={onClose} current="Search" />
    <h1 id="panel-heading" tabIndex={-1}>Search</h1>
    <p className="register-intro">Search district names, Games years, tributes and victors. The address updates as you type, so a result set can be shared.</p>
    <form className="index-controls search-page-controls" role="search" onSubmit={(event) => {
      event.preventDefault();
      if (results[0]) choose(results[0]);
    }}>
      <label className="sr-only" htmlFor="search-page-query">Search the archive</label>
      <input id="search-page-query" className="search-page-input" type="search" value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="Search the archive…" autoComplete="off" />
      <button type="submit">Search</button>
    </form>
    <p className="index-count" role="status" aria-live="polite">{query.trim() ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'Type to search the archive'}</p>
    {query.trim() && results.length === 0 && <p className="register-empty">No records match “{query.trim()}”.</p>}
    {groups.map(({ group, title, items: groupItems }) => groupItems.length > 0 && <section key={group} className="search-group" aria-labelledby={`search-group-${group}`}>
      <h2 id={`search-group-${group}`}>{title}</h2>
      <ul className="index-list">
        {groupItems.map((item) => 'selection' in item && <li key={item.key}>
          <RecordLink selection={item.selection} onOpen={() => choose(item)}>
            <span className="register-entry">
              <span className="index-label">{item.label} {item.basis && <EvidenceBadge basis={item.basis} />}</span>
              <span className="index-meta">{item.detail}</span>
            </span>
            <span className="register-caret" aria-hidden="true">›</span>
          </RecordLink>
        </li>)}
      </ul>
    </section>)}
  </aside>;
}
