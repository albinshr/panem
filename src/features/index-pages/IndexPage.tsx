import { useMemo, useState } from 'react';
import type { ArchiveSelection } from '../archive/selection';
import { selectionToPath } from '../archive/selection';
import type { District, GameFile, Person } from '../../types/schema';

export type IndexKind = 'districts' | 'games' | 'people';

interface Row {
  key: string;
  label: string;
  meta: string;
  order: number;
  selection: ArchiveSelection;
}

const headings: Record<IndexKind, string> = { districts: 'Districts', games: 'Games', people: 'People' };

export default function IndexPage({
  kind,
  districts,
  games,
  people,
  onOpen,
  onClose,
}: {
  kind: IndexKind;
  districts: District[];
  games: GameFile[];
  people: Person[];
  onOpen: (selection: ArchiveSelection) => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState<'order' | 'name'>('order');

  const rows = useMemo<Row[]>(() => {
    const districtName = new Map(districts.map((d) => [d.id, d.name]));
    if (kind === 'districts') {
      return districts.map((d, i) => ({
        key: d.id, label: d.name, meta: d.industry, order: Number(d.id) || i,
        selection: { type: 'district', id: d.id },
      }));
    }
    if (kind === 'games') {
      return games.map((g) => ({
        key: String(g.id), label: g.name, meta: `Year ${g.year}`, order: g.id,
        selection: { type: 'game', id: g.id },
      }));
    }
    return people.map((p) => ({
      key: p.id, label: p.name,
      meta: [districtName.get(p.districtId) ?? `District ${p.districtId}`, p.gamesWon.length ? `won Games ${p.gamesWon.join(', ')}` : '']
        .filter(Boolean).join(' · '),
      order: p.gamesWon[0] ?? Number.MAX_SAFE_INTEGER,
      selection: { type: 'person', id: p.id },
    }));
  }, [kind, districts, games, people]);

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = q ? rows.filter((r) => `${r.label} ${r.meta}`.toLowerCase().includes(q)) : rows.slice();
    return list.sort((a, b) => (sort === 'name' ? 0 : a.order - b.order) || a.label.localeCompare(b.label));
  }, [rows, filter, sort]);

  const heading = headings[kind];
  return (
    <aside className="panel index-panel" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
      <button className="panel-close" onClick={onClose} aria-label={`Close ${heading} list`}>✕</button>
      <h2 id="panel-heading" tabIndex={-1}>{heading}</h2>
      <div className="index-controls">
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={`Filter ${heading.toLowerCase()}`}
          aria-label={`Filter ${heading.toLowerCase()}`}
        />
        <select value={sort} onChange={(e) => setSort(e.target.value as 'order' | 'name')} aria-label="Sort by">
          <option value="order">{kind === 'people' ? 'By Games won' : 'By number'}</option>
          <option value="name">By name</option>
        </select>
      </div>
      <p className="index-count">{visible.length} of {rows.length}</p>
      <ul className="index-list">
        {visible.map((r) => (
          <li key={r.key}>
            <a
              href={selectionToPath(r.selection)}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                onOpen(r.selection);
              }}
            >
              <span className="index-label">{r.label}</span>
              {r.meta && <span className="index-meta">{r.meta}</span>}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}
