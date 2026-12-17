import { useMemo, useState } from 'react';
import { EvidenceBadge } from '../../components/Badge';
import { EVIDENCE_LABELS, evidenceFor, type EvidenceKind } from '../../components/evidence';
import PlayerMark from '../../components/PlayerMark';
import RecordLink from '../../components/RecordLink';
import Breadcrumbs from '../../components/Breadcrumbs';
import { selectionKey, type ArchiveSelection } from '../archive/selection';
import { fanChronicleCoverage, hasFanChronicle } from '../../data/api';
import { unlinkedTributes } from '../archive/derive';
import { gameLabel } from '../archive/format';
import { fanCoverageLabels, gameCoverageForYear, gameYears, primaryCoverageLabels, type FanCoverageState, type PrimaryCoverageState } from '../game/game-register';
import type { District, EvidenceBasis, GameFile, Person } from '../../types/schema';
import './register.scss';

export type IndexKind = 'districts' | 'games' | 'people';
interface Row { districtId?: string; gameId?: number; basis?: EvidenceKind; detailBasis?: EvidenceBasis; label: string; meta: string; order: number; number?: string; selection: ArchiveSelection; primaryCoverage?: PrimaryCoverageState; fanCoverage?: FanCoverageState }
const headings = { districts: 'Districts', games: 'Games', people: 'People' };

export default function IndexPage({ kind, districts, games, people, fanCanonEnabled, onOpen, onClose }: {
  kind: IndexKind; districts: District[]; games: GameFile[]; people: Person[]; fanCanonEnabled: boolean;
  onOpen: (selection: ArchiveSelection) => void; onClose: () => void;
}) {
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState<'order' | 'name'>(kind === 'people' ? 'name' : 'order');
  const [coverageFilter, setCoverageFilter] = useState('all');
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
      const fanAvailable = fanCanonEnabled && hasFanChronicle(year);
      const coverage = gameCoverageForYear(year, games, people, fanChronicleCoverage(year));
      return { label: g?.name ?? gameLabel(year), basis: g ? evidenceFor(g) : fanAvailable ? 'fan-story' : undefined,
        meta: g ? (g[detail] ?? g.era) : fanAvailable ? 'The Hunger Games Archives Wiki' : 'No book or film account on file', detailBasis: evidenceFor(g, detail), order: year,
        number: String(year).padStart(3, '0'), selection: { type: 'game', id: year },
        primaryCoverage: coverage.primary, fanCoverage: coverage.fan };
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
  }, [kind, districts, games, people, fanCanonEnabled]);
  const q = filter.trim().toLowerCase();
  const matchesCoverage = (row: Row) => {
    if (kind !== 'games' || coverageFilter === 'all') return true;
    const [continuity, state] = coverageFilter.split(':');
    return continuity === 'primary' ? row.primaryCoverage === state : row.fanCoverage === state;
  };
  const visible = rows.filter(r => matchesCoverage(r) && `${r.label} ${r.meta} ${r.number ?? ''} ${r.basis ? EVIDENCE_LABELS[r.basis] : ''} ${r.detailBasis ? EVIDENCE_LABELS[r.detailBasis] : ''} ${r.primaryCoverage ? primaryCoverageLabels[r.primaryCoverage] : ''} ${r.fanCoverage ? fanCoverageLabels[r.fanCoverage] : ''}`.toLowerCase().includes(q))
    .sort((a, b) => (sort === 'name' ? 0 : a.order - b.order) || a.label.localeCompare(b.label));
  const intro = kind === 'games'
    ? fanCanonEnabled ? 'Browse all 75 Hunger Games by year. Each account labels book canon, film canon, inference, and fan-written history separately.' : 'Browse all 75 Hunger Games by year. Fan-written accounts are hidden.'
    : kind === 'people' ? 'Look up Hunger Games characters, tributes, and victors by name, district, or Games year.' : 'Browse the Capitol and all 13 districts of Panem. The books place District 12 in Appalachia and the Capitol in the Rockies, but they do not print official borders. Each district page separates book canon, adaptation evidence, and map interpretation.';
  return <aside className="panel index-panel register-index" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <button className="panel-close" onClick={onClose} aria-label={`Close ${heading} list`}>✕</button>
    <Breadcrumbs onHome={onClose} current={heading} />
    <h1 id="panel-heading" tabIndex={-1}>{heading}</h1><p className="register-intro">{intro}{kind === 'people' && <> Portraits are AI interpretations.</>}</p>
    <div className="index-controls"><input type="search" value={filter} onChange={e => setFilter(e.target.value)} placeholder={`Filter ${heading.toLowerCase()}`} aria-label={`Filter ${heading.toLowerCase()}`} />
      <select value={sort} onChange={e => setSort(e.target.value as 'order' | 'name')} aria-label="Sort by">
        <option value="order">{kind === 'people' ? 'By Games year' : 'By number'}</option><option value="name">By name</option>
      </select>
      {kind === 'games' && <select value={coverageFilter} onChange={e => setCoverageFilter(e.target.value)} aria-label="Filter by coverage">
        <option value="all">All coverage</option>
        <option value="primary:detailed-file">Detailed primary files</option>
        <option value="primary:victor-reference">Primary victor references</option>
        <option value="primary:no-primary-account">No primary account</option>
        <option value="fan:edition">Fan editions</option>
        <option value="fan:victor-index">Fan victor index</option>
        <option value="fan:no-fan-account">No fan account</option>
      </select>}
    </div>
    <p className="index-count" role="status">{visible.length} of {rows.length} {kind === 'games' ? 'years' : 'entries'}</p>
    {visible.length === 0 && <p className="register-empty">No matches. <button type="button" onClick={() => setFilter('')}>Clear filter</button></p>}
    <ul className="index-list">{visible.map(r => <li key={`${r.selection.type}-${r.selection.id}`}><RecordLink selection={r.selection} onOpen={onOpen}>
      {kind === 'people' && <span className="register-mark" aria-hidden="true">
        <PlayerMark recordKey={selectionKey(r.selection)} name={r.label} districtId={r.districtId} gameId={r.gameId} />
      </span>}
      {r.number && <span aria-hidden="true" className="register-no">{r.number}</span>}
      <span className="register-entry"><span className="index-label">{r.label} <EvidenceBadge basis={r.basis} /></span><span className="index-meta">{r.meta} <EvidenceBadge basis={r.detailBasis} unless={r.basis} /></span>
        {kind === 'games' && r.primaryCoverage && r.fanCoverage && <span className="register-coverage" aria-label={`${primaryCoverageLabels[r.primaryCoverage]}; ${fanCoverageLabels[r.fanCoverage]}`}>
          <span className={`coverage-tag coverage-tag--primary coverage-tag--${r.primaryCoverage}`}>{primaryCoverageLabels[r.primaryCoverage]}</span>
          <span className={`coverage-tag coverage-tag--fan coverage-tag--${r.fanCoverage}`}>{fanCoverageLabels[r.fanCoverage]}</span>
        </span>}
      </span>
      <span className="register-caret" aria-hidden="true">›</span>
    </RecordLink></li>)}</ul>
  </aside>;
}
