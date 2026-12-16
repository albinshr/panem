import { useEffect, useRef, useState } from 'react';
import { getFanChronicle, hasFanChronicle } from '../../data/api';
import type { FanChronicle } from '../../data/fan-chronicle/schema';
import { EvidenceBadge } from '../../components/Badge';
import PlayerMark from '../../components/PlayerMark';
import { portraitUrl } from '../portraits/urls';
import CopyLinkButton from '../../components/CopyLinkButton';
import { ordinal } from '../archive/format';
import './fan-chronicle.scss';

const wiki = 'The Hunger Games Archives Wiki';
const missingValue = <><span aria-hidden="true">—</span><span className="sr-only">Not listed</span></>;

function FanPlayer({ id, name, year, district }: { id: string; name: string; year: number; district?: number }) {
  const recordKey = `fan:${year}:${id}`;
  return <a className="fan-player-name" href={portraitUrl(recordKey)} aria-label={`View ${name}’s illustrated portrait`}>
    <PlayerMark recordKey={recordKey} name={name} districtId={district?.toString()} gameId={year} />
    <span>{name}</span>
  </a>;
}

export function FanEntry({ entry, standalone = false }: { entry: FanChronicle; standalone?: boolean }) {
  const indexOnly = entry.coverage === 'victor-index';
  return <div className="fan-entry">
    {indexOnly && <p className="fan-story">Only the wiki’s victor list is on file for this year.</p>}
    <dl className="fan-facts">
      <dt>{entry.victors.length > 1 ? 'Fan victors' : 'Fan victor'}</dt>
      <dd>{entry.victors.length ? entry.victors.map((name, i) => {
        const row = entry.roster.find(tribute => tribute.name === name);
        // Rostered players get their portrait in the table. Never guess a missing district from a similar name.
        return <span key={name}>{i > 0 && ' and '}{row && !indexOnly ? name :
          <FanPlayer id={row?.id ?? `${entry.id}-victor-${i + 1}`} name={name} year={entry.year} district={row?.district} />}</span>;
      }) : 'No victor listed in this entry.'}</dd>
      {indexOnly && entry.roster.length === 1 && <><dt>Home district</dt><dd>District {entry.roster[0].district}</dd>
        {entry.roster[0].age != null && <><dt>Age</dt><dd>{entry.roster[0].age}</dd></>}</>}
      {entry.arena && <><dt>Fan arena</dt><dd>{entry.arena}</dd></>}
    </dl>
    {entry.summary && !indexOnly && <p className="fan-story">{entry.summary}</p>}
    <p className="fan-portrait-note">The portraits are artistic interpretations, not sourced likenesses.</p>
    {entry.roster.length > 0 && !indexOnly && <details className="fan-register" open={standalone || undefined}>
      <summary>Fan roster <small>({entry.roster.length})</small></summary>
      <table><caption className="sr-only">Tributes in the fan account</caption>
        <thead><tr><th scope="col">Tribute</th><th scope="col">District</th><th scope="col">Age</th><th scope="col">Place</th></tr></thead>
        <tbody>{entry.roster.map(tribute => <tr key={tribute.id}>
          <th scope="row"><FanPlayer id={tribute.id} name={tribute.name} year={entry.year} district={tribute.district} /></th><td>{tribute.district}</td>
          <td>{tribute.age ?? missingValue}</td><td>{tribute.placement != null ? ordinal(tribute.placement) : tribute.placementRange?.join('–') ?? missingValue}</td>
        </tr>)}</tbody>
      </table>
    </details>}
    {entry.sections.length > 0 && <details className="fan-register">
      <summary>Read on the fan wiki</summary>
      <ul>{entry.sections.map((section, index) => <li key={`${section.url}-${index}`}><a href={section.url}>{section.title}</a></li>)}</ul>
    </details>}
    <p className="fan-credit">Source: {wiki} contributors, <a href={entry.source.url}>{entry.source.title} (rev. {entry.source.revisionId})</a>. <a href="https://www.fandom.com/licensing">CC BY-SA</a>.</p>
    {!standalone && <CopyLinkButton selection={{ type: 'game', id: entry.year }} fanAccount />}
  </div>;
}

function FanDisclosure({ year }: { year: number }) {
  const [entry, setEntry] = useState<FanChronicle>();
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const disclosure = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    let frame = 0;
    function revealHash() {
      if (location.hash !== '#fan-chronicle' || !disclosure.current) return;
      disclosure.current.open = true;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const summary = disclosure.current?.querySelector('summary');
        summary?.focus({ preventScroll: true });
        summary?.scrollIntoView({ block: 'nearest' });
      });
    }
    revealHash();
    window.addEventListener('hashchange', revealHash);
    window.addEventListener('popstate', revealHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', revealHash);
      window.removeEventListener('popstate', revealHash);
    };
  }, []);
  async function load() {
    if (entry || status === 'loading') return;
    setStatus('loading');
    try {
      const record = await getFanChronicle(year);
      if (!record) { setStatus('error'); return; }
      setEntry(record);
      setStatus('idle');
    } catch { setStatus('error'); }
  }
  return <details ref={disclosure} className="fan-account" onToggle={event => {
    if (event.currentTarget.open) void load();
  }}>
    <summary>Read the fan account <small>(spoilers)</small></summary>
    <p className="fan-reading-link"><a href={`/field-notes/${year}/`}>Open the fan account as a page</a></p>
    {entry ? <FanEntry entry={entry} /> : status === 'error'
      ? <p className="fan-load" role="status">The fan account didn’t load. <button type="button" onClick={load}>Try again</button></p>
      : status === 'loading' ? <p className="fan-load" role="status">Loading the fan account…</p>
      : null}
  </details>;
}

export default function FanChroniclePanel({ year }: { year: number }) {
  const available = hasFanChronicle(year);
  return <section id="fan-chronicle" className="fan-chronicle" aria-labelledby="fan-chronicle-title">
    <h2 id="fan-chronicle-title">Fan account</h2>
    <p className="fan-byline"><EvidenceBadge basis="fan-story" /> <a href="https://the-hunger-games-archives.fandom.com/">{wiki}</a> tells its own version of Panem’s history, separate from the books and films.</p>
    {available ? <FanDisclosure key={year} year={year} /> : <p className="fan-missing">No entry from this wiki is on file for these Games.</p>}
  </section>;
}
