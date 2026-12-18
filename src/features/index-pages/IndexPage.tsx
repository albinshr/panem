import { useEffect, useMemo, useRef, useState } from 'react';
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
type SortOrder = 'order' | 'name';

interface Row {
  districtId?: string;
  districtName?: string;
  gameId?: number;
  gamesYears?: number[];
  personKind?: 'victor' | 'tribute' | 'character';
  region?: string;
  industry?: string;
  era?: string;
  arena?: string;
  basis?: EvidenceKind;
  detailBasis?: EvidenceBasis;
  label: string;
  meta: string;
  order: number;
  number?: string;
  selection: ArchiveSelection;
  primaryCoverage?: PrimaryCoverageState;
  fanCoverage?: FanCoverageState;
}

interface FacetDef {
  key: string;
  label: string;
  values: (row: Row) => Array<string | undefined>;
  labelValue?: (value: string) => string;
}

interface Facet extends FacetDef {
  options: Array<{ value: string; label: string; count: number }>;
}

type FacetState = Record<string, string>;

const headings = { districts: 'Districts', games: 'Games', people: 'People' };
const allFacetKeys = ['region', 'industry', 'evidence', 'primary', 'fan', 'era', 'arena', 'district', 'kind', 'year', 'coverage'];

function defaultSort(kind: IndexKind): SortOrder {
  return kind === 'people' ? 'name' : 'order';
}

function evidenceLabel(value: string): string {
  return EVIDENCE_LABELS[value as EvidenceKind] ?? value;
}

function facetDefsFor(kind: IndexKind): FacetDef[] {
  if (kind === 'districts') {
    return [
      { key: 'region', label: 'Region', values: (row) => [row.region] },
      { key: 'industry', label: 'Industry', values: (row) => [row.industry] },
      { key: 'evidence', label: 'Evidence', values: (row) => [row.basis, row.detailBasis], labelValue: evidenceLabel },
    ];
  }
  if (kind === 'games') {
    return [
      { key: 'primary', label: 'Primary coverage', values: (row) => [row.primaryCoverage], labelValue: (value) => primaryCoverageLabels[value as PrimaryCoverageState] ?? value },
      { key: 'fan', label: 'Fan coverage', values: (row) => [row.fanCoverage], labelValue: (value) => fanCoverageLabels[value as FanCoverageState] ?? value },
      { key: 'era', label: 'Era', values: (row) => [row.era] },
      { key: 'arena', label: 'Arena', values: (row) => [row.arena] },
      { key: 'evidence', label: 'Evidence', values: (row) => [row.basis, row.detailBasis], labelValue: evidenceLabel },
    ];
  }
  return [
    { key: 'district', label: 'District', values: (row) => [row.districtId], labelValue: (value) => value === 'capitol' ? 'Capitol' : `District ${value}` },
    { key: 'kind', label: 'Record kind', values: (row) => [row.personKind], labelValue: (value) => value[0].toUpperCase() + value.slice(1) },
    { key: 'year', label: 'Games year', values: (row) => (row.gamesYears ?? []).map(String) },
    { key: 'evidence', label: 'Evidence', values: (row) => [row.basis, row.detailBasis], labelValue: evidenceLabel },
  ];
}

function withOptions(rows: Row[], defs: FacetDef[]): Facet[] {
  return defs.map((def) => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      for (const value of new Set(def.values(row).filter((value): value is string => Boolean(value)))) {
        counts.set(value, (counts.get(value) ?? 0) + 1);
      }
    }
    const options = Array.from(counts, ([value, count]) => ({ value, count, label: def.labelValue?.(value) ?? value }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
    return { ...def, options };
  }).filter((facet) => facet.options.length > 1);
}

function readCatalogState(kind: IndexKind, search: string) {
  const params = new URLSearchParams(search);
  const sort = params.get('sort') === 'name' || params.get('sort') === 'order' ? params.get('sort') as SortOrder : defaultSort(kind);
  const facets: FacetState = {};
  const validKeys = new Set(facetDefsFor(kind).map((facet) => facet.key));
  for (const key of allFacetKeys) {
    const value = params.get(key);
    if (value && validKeys.has(key)) facets[key] = value;
  }
  return { filter: params.get('q') ?? '', sort, facets };
}

function writeCatalogState(url: URL, kind: IndexKind, filter: string, sort: SortOrder, facets: FacetState) {
  for (const key of ['q', 'sort', ...allFacetKeys]) url.searchParams.delete(key);
  const q = filter.trim();
  if (q) url.searchParams.set('q', q);
  if (sort !== defaultSort(kind)) url.searchParams.set('sort', sort);
  for (const [key, value] of Object.entries(facets)) {
    if (value) url.searchParams.set(key, value);
  }
}

export default function IndexPage({ kind, districts, games, people, fanCanonEnabled, onOpen, onClose }: {
  kind: IndexKind; districts: District[]; games: GameFile[]; people: Person[]; fanCanonEnabled: boolean;
  onOpen: (selection: ArchiveSelection) => void; onClose: () => void;
}) {
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState<SortOrder>(defaultSort(kind));
  const [activeFacets, setActiveFacets] = useState<FacetState>({});
  const firstWriteRef = useRef(true);
  const restoringRef = useRef(false);
  const heading = headings[kind];

  useEffect(() => {
    const syncFromUrl = () => {
      restoringRef.current = true;
      const next = readCatalogState(kind, window.location.search);
      setFilter(next.filter);
      setSort(next.sort);
      setActiveFacets(next.facets);
      window.setTimeout(() => { restoringRef.current = false; }, 0);
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [kind]);

  useEffect(() => {
    if (firstWriteRef.current) {
      firstWriteRef.current = false;
      return;
    }
    if (restoringRef.current) return;
    const url = new URL(window.location.href);
    const before = url.search;
    writeCatalogState(url, kind, filter, sort, activeFacets);
    if (url.search !== before) window.history.pushState(null, '', url);
  }, [kind, filter, sort, activeFacets]);

  const rows = useMemo<Row[]>(() => {
    const districtName = new Map(districts.map(d => [d.id, d.name]));
    if (kind === 'districts') return districts.map(d => ({
      label: d.name, basis: evidenceFor(d), meta: d.industry, detailBasis: evidenceFor(d, 'industry'), order: Number(d.id) || 99, number: d.id === 'capitol' ? 'C' : d.id.padStart(2, '0'),
      region: d.region, industry: d.industry,
      selection: { type: 'district', id: d.id },
    }));
    if (kind === 'games') return gameYears.map(year => {
      const g = games.find(g => g.id === year);
      const detail = g?.era.includes('Quell') ? 'era' : 'arena';
      const fanAvailable = fanCanonEnabled && hasFanChronicle(year);
      const coverage = gameCoverageForYear(year, games, people, fanChronicleCoverage(year));
      return { label: g?.name ?? gameLabel(year), basis: g ? evidenceFor(g) : fanAvailable ? 'fan-story' : undefined,
        meta: g ? (g[detail] ?? g.era) : fanAvailable ? 'The Hunger Games Archives Wiki' : 'No book or film account on file', detailBasis: evidenceFor(g, detail), order: year,
        era: g?.era, arena: g?.arena,
        number: String(year).padStart(3, '0'), selection: { type: 'game', id: year },
        primaryCoverage: coverage.primary, fanCoverage: coverage.fan };
    });
    const profiles: Row[] = people.map(p => {
      const appearances = games.filter(g => g.tributes.some(t => t.personId === p.id)).map(g => g.id);
      const years = [...new Set([...p.gamesWon, ...appearances])].sort((a, b) => a - b);
      const isVictor = p.gamesWon.length > 0 || Boolean(p.uncertain?.includes('gamesWon'));
      let meta = districtName.get(p.districtId) ?? `District ${p.districtId}`;
      if (p.gamesWon.length) {
        const source = p.uncertain?.includes('gamesWon') ? ' (year unconfirmed)' : '';
        meta += ` · Victor, Games ${p.gamesWon.join(', ')}${source}`;
      } else if (p.uncertain?.includes('gamesWon')) meta += ' · Victor, year unknown';
      else if (appearances.length) meta += ` · Tribute, Games ${appearances.join(', ')}`;
      return {
        label: p.name, districtId: p.districtId, districtName: districtName.get(p.districtId) ?? `District ${p.districtId}`,
        gamesYears: years, personKind: isVictor ? 'victor' : appearances.length ? 'tribute' : 'character',
        basis: evidenceFor(p, 'name') ?? evidenceFor(p), detailBasis: evidenceFor(p, p.gamesWon.length ? 'gamesWon' : 'districtId'), meta,
        order: years.length ? years[0] : 999, selection: { type: 'person', id: p.id },
      };
    });
    return [...profiles, ...unlinkedTributes(games).map(({ game, tribute }): Row => ({
      label: tribute.name, districtId: tribute.districtId, districtName: districtName.get(tribute.districtId) ?? `District ${tribute.districtId}`, gameId: game.id,
      gamesYears: [game.id], personKind: 'tribute',
      basis: evidenceFor(tribute, 'name') ?? evidenceFor(tribute), detailBasis: evidenceFor(tribute, 'gameId'), meta: `${districtName.get(tribute.districtId) ?? `District ${tribute.districtId}`} · Tribute, Games ${game.id}`,
      order: game.id, selection: { type: 'tribute', id: tribute.id },
    }))];
  }, [kind, districts, games, people, fanCanonEnabled]);

  const facets = useMemo(() => withOptions(rows, facetDefsFor(kind)), [rows, kind]);
  const validFacetKeys = useMemo(() => new Set(facets.map((facet) => facet.key)), [facets]);

  useEffect(() => {
    setActiveFacets((current) => Object.fromEntries(Object.entries(current).filter(([key, value]) => value && validFacetKeys.has(key))));
  }, [validFacetKeys]);

  const q = filter.trim().toLowerCase();
  const visible = rows.filter((row) => {
    for (const facet of facets) {
      const selected = activeFacets[facet.key];
      if (selected && !facet.values(row).includes(selected)) return false;
    }
    return `${row.label} ${row.meta} ${row.number ?? ''} ${row.basis ? EVIDENCE_LABELS[row.basis] : ''} ${row.detailBasis ? EVIDENCE_LABELS[row.detailBasis] : ''} ${row.primaryCoverage ? primaryCoverageLabels[row.primaryCoverage] : ''} ${row.fanCoverage ? fanCoverageLabels[row.fanCoverage] : ''}`.toLowerCase().includes(q);
  }).sort((a, b) => (sort === 'name' ? 0 : a.order - b.order) || a.label.localeCompare(b.label));

  const activeEntries = facets.flatMap((facet) => {
    const value = activeFacets[facet.key];
    if (!value) return [];
    const option = facet.options.find((candidate) => candidate.value === value);
    return [{ facet, value, label: option?.label ?? facet.labelValue?.(value) ?? value }];
  });
  const clearFacet = (key: string) => setActiveFacets((current) => ({ ...current, [key]: '' }));
  const clearFilters = () => {
    setFilter('');
    setActiveFacets({});
  };

  const intro = kind === 'games'
    ? fanCanonEnabled ? 'Browse all 75 Hunger Games by year. Each account labels book canon, film canon, inference, and fan-written history separately.' : 'Browse all 75 Hunger Games by year. Fan-written accounts are hidden.'
    : kind === 'people' ? 'Look up Hunger Games characters, tributes, and victors by name, district, or Games year.' : 'Browse the Capitol and all 13 districts of Panem. The books place District 12 in Appalachia and the Capitol in the Rockies, but they do not print official borders. Each district page separates book canon, adaptation evidence, and map interpretation.';
  return <aside className="panel index-panel register-index" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <button className="panel-close" onClick={onClose} aria-label={`Close ${heading} list`}>✕</button>
    <Breadcrumbs onHome={onClose} current={heading} />
    <h1 id="panel-heading" tabIndex={-1}>{heading}</h1><p className="register-intro">{intro}{kind === 'people' && <> Portraits are AI interpretations.</>}</p>
    <div className="index-controls"><input type="search" value={filter} onChange={e => setFilter(e.target.value)} placeholder={`Filter ${heading.toLowerCase()}`} aria-label={`Filter ${heading.toLowerCase()}`} />
      <select value={sort} onChange={e => setSort(e.target.value as SortOrder)} aria-label="Sort by">
        <option value="order">{kind === 'people' ? 'By Games year' : 'By number'}</option><option value="name">By name</option>
      </select>
    </div>
    <div className="facet-grid" aria-label="Structured filters">
      {facets.map((facet) => <label className="facet-field" key={facet.key}>
        <span>{facet.label}</span>
        <select value={activeFacets[facet.key] ?? ''} onChange={(event) => setActiveFacets((current) => ({ ...current, [facet.key]: event.target.value }))}>
          <option value="">All</option>
          {facet.options.map((option) => <option key={option.value} value={option.value}>{option.label} ({option.count})</option>)}
        </select>
      </label>)}
    </div>
    {(activeEntries.length > 0 || filter.trim()) && <div className="active-filters" aria-label="Active filters">
      {filter.trim() && <button type="button" onClick={() => setFilter('')} aria-label="Clear text filter">
        Text: {filter.trim()} <span aria-hidden="true">×</span>
      </button>}
      {activeEntries.map(({ facet, label }) => <button type="button" key={facet.key} onClick={() => clearFacet(facet.key)} aria-label={`Clear ${facet.label} filter`}>
        {facet.label}: {label} <span aria-hidden="true">×</span>
      </button>)}
      <button type="button" className="clear-all-filters" onClick={clearFilters}>Clear all</button>
    </div>}
    <p className="index-count" role="status">{visible.length} of {rows.length} {kind === 'games' ? 'years' : 'entries'}</p>
    {visible.length === 0 && <p className="register-empty">No matches. <button type="button" onClick={clearFilters}>Reset filters</button></p>}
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
