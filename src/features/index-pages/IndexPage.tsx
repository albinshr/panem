import { useMemo, useState } from 'react';
import { EvidenceBadge } from '../../components/Badge';
import { EVIDENCE_LABELS, evidenceFor } from '../../components/evidence';
import PlayerMark from '../../components/PlayerMark';
import RecordLink from '../../components/RecordLink';
import Breadcrumbs from '../../components/Breadcrumbs';
import { selectionKey, type ArchiveSelection } from '../archive/selection';
import { unlinkedTributes } from '../archive/derive';
import { gameLabel } from '../archive/format';
import { gameYears } from '../game/game-register';
import type { District, EvidenceBasis, GameFile, Person } from '../../types/schema';
import './register.scss';

export type IndexKind = 'districts' | 'games' | 'people';
interface Row { districtId?: string; gameId?: number; basis?: EvidenceBasis; detailBasis?: EvidenceBasis; label: string; meta: string; order: number; number?: string; selection: ArchiveSelection }
const headings = { districts: 'Districts', games: 'Games', people: 'People' };

export default function IndexPage({ kind, districts, games, people, onOpen, onClose }: {
  kind: IndexKind; districts: District[]; games: GameFile[]; people: Person[];
  onOpen: (selection: ArchiveSelection) => void; onClose: () => void;
}) {
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState<'order' | 'name'>(kind === 'people' ? 'name' : 'order');
  const heading = headings[kind];
  const rows = useMemo<Row[]>(() => {
    const districtName = new Map(districts.map(d => [d.id, d.name]));
    if (kind === 'districts') return districts.map(d => ({
      label: d.name, basis: evidenceFor(d), meta: d.industry, detailBasis: evidenceFor(d, 'industry'), order: Number(d.id) || 99, number: d.id === 'capitol' ? 'C' : d.id.padStart(2, '0'),
      selection: { type: 'district', id: d.id },
    }));
    if (kind === 'games') return gameYears.map(year => {
      const g = games.find(g => g.id === year);
      const detail = g?.era.includes('Quell') ? 'era' : 'arena';
      return { label: g?.name ?? gameLabel(year), basis: evidenceFor(g), meta: g ? (g[detail] ?? 'Game file') : 'No game file', detailBasis: evidenceFor(g, detail), order: year,
        number: String(year).padStart(3, '0'), selection: { type: 'game', id: year } };
    });
    const profiles: Row[] = people.map(p => {
      const appearances = games.filter(g => g.tributes.some(t => t.personId === p.id)).map(g => g.id);
      let meta = districtName.get(p.districtId) ?? `District ${p.districtId}`;
      if (p.gamesWon.length) {
        const source = p.uncertain?.includes('gamesWon') ? ' (year unconfirmed)' : '';
        meta += ` · Victor, Games ${p.gamesWon.join(', ')}${source}`;
      } else if (p.uncertain?.includes('gamesWon')) meta += ' · Victor, year unknown';
      else if (appearances.length) meta += ` · Tribute, Games ${appearances.join(', ')}`;
      return { label: p.name, districtId: p.districtId, basis: evidenceFor(p, 'name') ?? evidenceFor(p), detailBasis: evidenceFor(p, p.gamesWon.length ? 'gamesWon' : 'districtId'), meta, order: Math.min(...p.gamesWon, ...appearances), selection: { type: 'person', id: p.id } };
    });
    return [...profiles, ...unlinkedTributes(games).map(({ game, tribute }): Row => ({
      label: tribute.name, districtId: tribute.districtId, gameId: game.id, basis: evidenceFor(tribute, 'name') ?? evidenceFor(tribute), detailBasis: evidenceFor(tribute, 'gameId'), meta: `${districtName.get(tribute.districtId) ?? `District ${tribute.districtId}`} · Tribute, Games ${game.id}`,
      order: game.id, selection: { type: 'tribute', id: tribute.id },
    }))];
  }, [kind, districts, games, people]);
  const q = filter.trim().toLowerCase();
  const visible = rows.filter(r => `${r.label} ${r.meta} ${r.number ?? ''} ${r.basis ? EVIDENCE_LABELS[r.basis] : ''} ${r.detailBasis ? EVIDENCE_LABELS[r.detailBasis] : ''}`.toLowerCase().includes(q))
    .sort((a, b) => (sort === 'name' ? 0 : a.order - b.order) || a.label.localeCompare(b.label));
  const intro = kind === 'games' ? `All 75 years, including the gaps. ${games.length} have a game file.` : kind === 'people' ? 'Look up a tribute or victor by name, district or Games.' : 'Browse the Capitol and the thirteen districts of Panem.';
  return <aside className="panel index-panel register-index" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <button className="panel-close" onClick={onClose} aria-label={`Close ${heading} list`}>✕</button>
    <Breadcrumbs onHome={onClose} current={heading} />
    <h1 id="panel-heading" tabIndex={-1}>{heading}</h1><p className="register-intro">{intro}</p>
    <div className="index-controls"><input type="search" value={filter} onChange={e => setFilter(e.target.value)} placeholder={`Filter ${heading.toLowerCase()}`} aria-label={`Filter ${heading.toLowerCase()}`} />
      <select value={sort} onChange={e => setSort(e.target.value as 'order' | 'name')} aria-label="Sort by">
        <option value="order">{kind === 'people' ? 'By Games year' : 'By number'}</option><option value="name">By name</option>
      </select>
    </div>
    <p className="index-count" role="status">{visible.length} of {rows.length} {kind === 'games' ? 'years' : 'entries'}</p>
    {visible.length === 0 && <p className="register-empty">No matches. <button type="button" onClick={() => setFilter('')}>Clear filter</button></p>}
    <ul className="index-list">{visible.map(r => <li key={`${r.selection.type}-${r.selection.id}`}><RecordLink selection={r.selection} onOpen={onOpen}>
      {kind === 'people' && <span className="register-mark" aria-hidden="true">
        <PlayerMark recordKey={selectionKey(r.selection)} name={r.label} districtId={r.districtId} gameId={r.gameId} />
      </span>}
      {r.number && <span aria-hidden="true" className="register-no">{r.number}</span>}
      <span className="register-entry"><span className="index-label">{r.label} <EvidenceBadge basis={r.basis} /></span><span className="index-meta">{r.meta} <EvidenceBadge basis={r.detailBasis} unless={r.basis} /></span></span>
      <span className="register-caret" aria-hidden="true">›</span>
    </RecordLink></li>)}</ul>
  </aside>;
}
