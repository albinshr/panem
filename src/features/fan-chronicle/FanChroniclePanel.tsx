import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getCachedFanChronicle, getFanChronicle, hasFanChronicle } from '../../data/api';
import type { FanChronicle } from '../../data/fan-chronicle/schema';
import { fanVictorFallbackId } from '../../data/fan-chronicle/records';
import PlayerMark from '../../components/PlayerMark';
import CopyLinkButton from '../../components/CopyLinkButton';
import CorrectionLink, { revisionSummary } from '../../components/CorrectionLink';
import RecordLink from '../../components/RecordLink';
import { bandHeading, fanOrder } from '../game/elimination-order';
import { ordinal } from '../archive/format';
import type { ArchiveSelection } from '../archive/selection';
import '../game/elimination.scss';
import './fan-chronicle.scss';

const wiki = 'The Hunger Games Archives Wiki';
export function FanCanonLabel() {
  return <span className="evidence-tag evidence-tag--fan-story">Fan canon</span>;
}

const fanPlayerHref = (id: string) => `/tributes/${encodeURIComponent(id)}/`;
type FanTribute = FanChronicle['roster'][number];
type OpenArchive = (selection: ArchiveSelection) => void;

export function fanPlacementText(tribute: Pick<FanTribute, 'placement' | 'placementRange'>): string {
  if (tribute.placement != null) return ordinal(tribute.placement);
  if (tribute.placementRange) return `${ordinal(tribute.placementRange[0])}–${ordinal(tribute.placementRange[1])}`;
  return 'unplaced';
}

function FanPlayerLink({ id, name, onOpen }: { id: string; name: string; onOpen?: OpenArchive }) {
  const selection = { type: 'fan-tribute' as const, id };
  return onOpen ? <RecordLink selection={selection} onOpen={onOpen}>{name}</RecordLink> : <a href={fanPlayerHref(id)}>{name}</a>;
}

function FanDistrictLink({ district, onOpen }: { district: number; onOpen?: OpenArchive }) {
  const selection = { type: 'district' as const, id: String(district) };
  const name = `District ${district}`;
  return onOpen ? <RecordLink selection={selection} onOpen={onOpen}>{name}</RecordLink> : <a href={`/districts/${district}/`}>{name}</a>;
}

function FanTributeRow({ tribute, year, onOpen }: { tribute: FanTribute; year: number; onOpen?: OpenArchive }) {
  const selection = { type: 'fan-tribute' as const, id: tribute.id };
  const content = <>
    <span className="file-tribute-mark" aria-hidden="true">
      <PlayerMark recordKey={`fan:${year}:${tribute.id}`} name={tribute.name} districtId={tribute.district.toString()} gameId={year} />
    </span>
    <span className="file-tribute-name">{tribute.name}{tribute.age != null && <small> Age {tribute.age}</small>}</span>
    <small>{fanPlacementText(tribute)}</small>
  </>;
  return onOpen
    ? <RecordLink id={tribute.id} className="file-tribute" selection={selection} onOpen={onOpen}>{content}</RecordLink>
    : <a id={tribute.id} className="file-tribute" href={fanPlayerHref(tribute.id)}>{content}</a>;
}

function FanEliminationOrder({ entry, onOpen }: { entry: FanChronicle; onOpen?: OpenArchive }) {
  const groups = fanOrder(entry);
  if (!groups.length) return null;
  const hasRanks = groups.some(group => group.kind === 'rank');
  return <section id="fan-elimination" className="elimination-study record-section-anchor" tabIndex={-1} aria-labelledby={`fan-elimination-heading-${entry.year}`}>
    <h2 id={`fan-elimination-heading-${entry.year}`}>Elimination order <FanCanonLabel /></h2>
    <p className="chronology-note">{hasRanks
      ? 'The fan wiki’s placements run from the earliest elimination to the last. A place alone does not say when or how a tribute died.'
      : 'The fan wiki does not give an elimination sequence for this roster.'}
      {entry.year === 75 && ' The Games were interrupted. No victor was named; a missing place does not establish a death or a rescue.'}</p>
    <ol className="elimination-groups">{groups.map(group => <li key={`${group.kind}-${group.low}`} data-band={group.kind}>
      <h3>{bandHeading(group)}</h3>
      <ul>{group.entries.map(tribute => {
        const ranked = tribute.placement != null || tribute.placementRange;
        return <li key={tribute.id} data-tribute-id={tribute.id}>
          <div><FanPlayerLink id={tribute.id} name={tribute.name} onOpen={onOpen} /><small>District {tribute.district}</small></div>
          <p>{ranked && (group.kind !== 'rank' || group.entries.length > 1) && `${fanPlacementText(tribute)} place`}</p>
        </li>;
      })}</ul>
    </li>)}</ol>
  </section>;
}

export function FanCredit({ entry }: { entry: FanChronicle }) {
  return <p className="fan-credit">Source: {wiki} contributors, <a href={entry.source.url}>{entry.source.title} (rev. {entry.source.revisionId})</a>. <a href="https://www.fandom.com/licensing">CC BY-SA</a>.</p>;
}

export function FanEntry({ entry, standalone = false, credit = true, onOpen }: { entry: FanChronicle; standalone?: boolean; credit?: boolean; onOpen?: OpenArchive }) {
  const indexOnly = entry.coverage === 'victor-index';
  const districts = new Map<number, FanTribute[]>();
  for (const tribute of entry.roster) districts.set(tribute.district, [...(districts.get(tribute.district) ?? []), tribute]);
  return <div className="fan-entry">
    {!standalone && <CorrectionLink
      selection={{ type: 'game', id: entry.year }}
      path={`/games/${entry.year}/#fan-chronicle`}
      recordKind="fan-written game account"
      continuity="fan-written continuity"
      sourceRevision={revisionSummary([entry.source])}
    />}
    <dl id="fan-overview" className="file-facts fan-facts record-section-anchor" tabIndex={-1}>
      <dt>{entry.victors.length > 1 ? 'Victors' : 'Victor'}</dt>
      <dd>{entry.victors.length ? entry.victors.map((name, i) => {
        const row = entry.roster.find(tribute => tribute.name === name);
        const id = row?.id ?? fanVictorFallbackId(entry, i);
        return <span key={name} id={indexOnly ? id : undefined}>{i > 0 && ' and '}<FanPlayerLink id={id} name={name} onOpen={onOpen} /></span>;
      }) : 'No victor listed in this entry.'}</dd>
      {indexOnly && entry.roster.length === 1 && <><dt>Home district</dt><dd>District {entry.roster[0].district}</dd>
        {entry.roster[0].age != null && <><dt>Age</dt><dd>{entry.roster[0].age}</dd></>}</>}
      {entry.arena && <><dt>Arena</dt><dd>{entry.arena}</dd></>}
    </dl>
    {(indexOnly || entry.summary) && <section id="fan-account" className="file-section record-section-anchor" tabIndex={-1}><h2>{indexOnly ? 'Victor index' : 'The fan account'} <FanCanonLabel /></h2>
      <p className="fan-story">{indexOnly ? 'Only the wiki’s victor list is on file for this year.' : entry.summary}</p>
    </section>}
    {entry.roster.length > 0 && !indexOnly && <details id="fan-roster" className="file-register fan-register record-section-anchor" tabIndex={-1} open>
      <summary>Fan roster by district <span>{entry.roster.length}</span></summary>
      <p className="fan-portrait-note">The portraits are AI interpretations, not sourced likenesses.</p>
      {[...districts].sort(([a], [b]) => a - b).map(([district, tributes]) => <section key={district} className="file-district">
        <h3><FanDistrictLink district={district} onOpen={onOpen} /></h3>
        {tributes.map(tribute => <FanTributeRow key={tribute.id} tribute={tribute} year={entry.year} onOpen={onOpen} />)}
      </section>)}
    </details>}
    {!indexOnly && <FanEliminationOrder entry={entry} onOpen={onOpen} />}
    {entry.sections.length > 0 && <nav id="fan-source-sections" className="fan-sources record-section-anchor" tabIndex={-1} aria-label="Sections of the source article">
      <p>Read on the fan wiki</p>
      <ul>{entry.sections.map((section, index) => <li key={`${section.url}-${index}`}><a href={section.url}>{section.title}</a></li>)}</ul>
    </nav>}
    {!standalone && <div className="fan-actions"><a href={`/field-notes/${entry.year}/`}>Full-page reader</a>
      <CopyLinkButton selection={{ type: 'game', id: entry.year }} fanAccount /></div>}
    {credit && <FanCredit entry={entry} />}
  </div>;
}

function FanYear({ year, principal = false, after, onOpen }: { year: number; principal?: boolean; after?: ReactNode; onOpen?: OpenArchive }) {
  const [entry, setEntry] = useState(() => getCachedFanChronicle(year));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (entry) return;
    let current = true;
    getFanChronicle(year).then(record => {
      if (!current) return;
      if (record) setEntry(record); else setFailed(true);
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [year, entry, attempt]);
  if (entry) return <>
    <FanEntry entry={entry} standalone={principal} credit={false} onOpen={onOpen} />
    {after}
    <FanCredit entry={entry} />
  </>;
  if (failed) return <>
    <p className="fan-load" role="status">The fan account didn’t load. <button type="button" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Try again</button> or <a href={`/field-notes/${year}/`}>open the reader</a>.</p>
    {after}
  </>;
  return <>
    <p className="fan-load" role="status">Loading the fan account…</p>
    {after}
  </>;
}

export default function FanChroniclePanel({ year, principal = false, after, onOpen }: { year: number; principal?: boolean; after?: ReactNode; onOpen?: OpenArchive }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    let frame = 0;
    function followHash() {
      if (location.hash !== '#fan-chronicle') return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        heading.current?.focus({ preventScroll: true });
        heading.current?.scrollIntoView({ block: 'nearest' });
      });
    }
    followHash();
    window.addEventListener('hashchange', followHash);
    window.addEventListener('popstate', followHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', followHash);
      window.removeEventListener('popstate', followHash);
    };
  }, [year]);
  const content = hasFanChronicle(year) ? <FanYear key={year} year={year} principal={principal} after={after} onOpen={onOpen} /> : <p className="fan-missing">No fan account is on file for these Games.</p>;
  if (principal) return <section id="fan-chronicle" className="fan-chronicle fan-principal record-section-anchor" tabIndex={-1} aria-labelledby="fan-chronicle-title">
    <div className="fan-heading"><h2 ref={heading} id="fan-chronicle-title" tabIndex={-1}>Fan-written account</h2> <FanCanonLabel /></div>
    {content}
  </section>;
  return <section id="fan-chronicle" className="fan-chronicle record-section-anchor" tabIndex={-1} aria-labelledby="fan-chronicle-title">
    <div className="fan-heading"><h2 ref={heading} id="fan-chronicle-title" tabIndex={-1}>Fan-written history</h2> <FanCanonLabel /></div>
    <p className="fan-byline">The Hunger Games Archives Wiki’s version, separate from the books and films.</p>
    {content}
  </section>;
}
