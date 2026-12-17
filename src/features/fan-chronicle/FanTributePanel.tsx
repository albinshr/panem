import { useEffect, useState, type ReactNode } from 'react';
import Breadcrumbs from '../../components/Breadcrumbs';
import CharacterFace from '../../components/CharacterFace';
import CopyLinkButton from '../../components/CopyLinkButton';
import CorrectionLink, { revisionSummary } from '../../components/CorrectionLink';
import RecordLink from '../../components/RecordLink';
import RecordSources from '../../components/RecordSources';
import RecordContents from '../../components/RecordContents';
import { getCachedFanChronicle, getFanChronicle } from '../../data/api';
import { fanTributeYearFromId } from '../../data/fan-chronicle/ids';
import { findFanTributeRecord } from '../../data/fan-chronicle/records';
import type { District } from '../../types/schema';
import { gameLabel } from '../archive/format';
import type { ArchiveSelection } from '../archive/selection';
import { FanCanonLabel, fanPlacementText } from './FanChroniclePanel';
import '../../components/dossier.scss';

interface Props {
  selection: Extract<ArchiveSelection, { type: 'fan-tribute' }>;
  districts: District[];
  onOpen: (selection: ArchiveSelection) => void;
  onClose: () => void;
}

function PanelFrame({ selection, onClose, children }: Pick<Props, 'selection' | 'onClose'> & { children: ReactNode }) {
  return <aside className="panel record-panel dossier" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <button className="panel-close" onClick={onClose} aria-label="Close fan tribute panel">✕</button>
    <CopyLinkButton selection={selection} />
    <Breadcrumbs onHome={onClose} category="people" current={selection.id} />
    {children}
  </aside>;
}

export default function FanTributePanel({ selection, districts, onOpen, onClose }: Props) {
  const year = fanTributeYearFromId(selection.id);
  const [entry, setEntry] = useState(() => year == null ? undefined : getCachedFanChronicle(year));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (year == null || entry) return;
    let current = true;
    getFanChronicle(year).then(record => {
      if (!current) return;
      if (record) setEntry(record); else setFailed(true);
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [year, entry, attempt]);

  const tribute = entry && findFanTributeRecord(entry, selection.id);
  if (year == null || (entry && !tribute)) {
    return <PanelFrame selection={selection} onClose={onClose}>
      <h1 id="panel-heading" tabIndex={-1}>Record not found</h1>
      <p className="dossier-note">No fan-written tribute record exists at this address.</p>
    </PanelFrame>;
  }
  if (!entry || !tribute) {
    return <PanelFrame selection={selection} onClose={onClose}>
      <h1 id="panel-heading" tabIndex={-1}>Fan tribute record</h1>
      <p className="dossier-note" role="status">{failed ? <>The fan account didn’t load. <button type="button" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Try again</button>.</> : 'Opening the fan tribute record…'}</p>
    </PanelFrame>;
  }

  const districtId = tribute.district == null ? null : String(tribute.district);
  const district = districtId == null ? undefined : districts.find(candidate => candidate.id === districtId);
  const won = entry.victors.includes(tribute.name);
  const recordKey = `fan:${year}:${tribute.id}`;
  const game = { type: 'game' as const, id: year };
  const districtSelection = districtId == null ? null : { type: 'district' as const, id: districtId };
  const source = { title: entry.source.title, url: entry.source.url, revisionId: entry.source.revisionId };
  const contents = [
    { id: 'record-overview', label: 'Overview' },
    { id: 'record-score', label: 'Score sheet' },
    { id: 'record-related', label: 'Related' },
    { id: 'record-sources', label: 'Sources' },
  ];

  return <aside className="panel record-panel dossier" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
    <button className="panel-close" onClick={onClose} aria-label={`Close ${tribute.name} panel`}>✕</button>
    <CopyLinkButton selection={selection} />
    <Breadcrumbs onHome={onClose} category="people" current={tribute.name} />
    <CorrectionLink selection={selection} recordKind="fan-written tribute" continuity="fan-written continuity" sourceRevision={revisionSummary([source])} />
    <div className="record-kicker">{won ? 'Victor record' : 'Tribute record'} <span> / </span> <FanCanonLabel /></div>
    <h1 id="panel-heading" tabIndex={-1}>{tribute.name}</h1>
    <div className="dossier-byline">{districtSelection ? <RecordLink selection={districtSelection} onOpen={onOpen}>{district?.name ?? `District ${districtId}`}</RecordLink> : 'District unknown'}</div>
    <RecordContents items={contents} />
    <section id="record-overview" className="record-section-anchor" tabIndex={-1}>
    <CharacterFace recordKey={recordKey} name={tribute.name} />
    <dl className="dossier-ledger">
      <div><dt>Game files</dt><dd>1</dd></div>
      <div><dt>Victory record</dt><dd>{won ? <>1<small>victory</small></> : <small>None recorded</small>}</dd></div>
      <div><dt>Recorded kills</dt><dd><small>Not recorded</small></dd></div>
    </dl>
    </section>

    <section id="record-score" className="record-section-anchor" tabIndex={-1}>
    <h2 className="section-title">Score sheet</h2>
    <article className="dossier-score">
      <h3><RecordLink selection={game} onOpen={onOpen}>{gameLabel(year)}</RecordLink>{won && <span>Victor</span>}</h3>
      <dl>
        <div><dt>Placement</dt><dd>{tribute.placement == null && !tribute.placementRange ? 'Not recorded' : fanPlacementText(tribute)}</dd></div>
        <div><dt>Age</dt><dd>{tribute.age ?? 'Unknown'}</dd></div>
        <div><dt>Fate</dt><dd>{won ? 'Survived and won.' : 'Not recorded'}</dd></div>
        <div><dt>Recorded kills</dt><dd>Not recorded</dd></div>
      </dl>
    </article>
    </section>
    <section id="record-related" className="record-section-anchor" tabIndex={-1}><h2 className="section-title">Continue exploring</h2>
      <RecordLink className="continue-row" selection={game} onOpen={onOpen}><span className="continue-label">{gameLabel(year)}</span><span className="continue-meta">Game</span></RecordLink>
      {districtSelection && <RecordLink className="continue-row" selection={districtSelection} onOpen={onOpen}><span className="continue-label">{district?.name ?? `District ${districtId}`}</span><span className="continue-meta">District</span></RecordLink>}
    </section>
    <RecordSources sources={[source]} attribution="The Hunger Games Archives Wiki contributors" />
  </aside>;
}
