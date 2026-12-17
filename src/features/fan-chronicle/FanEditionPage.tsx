import Breadcrumbs from '../../components/Breadcrumbs';
import CorrectionLink, { revisionSummary } from '../../components/CorrectionLink';
import RecordContents from '../../components/RecordContents';
import { SITE_NAME } from '../../config/site';
import type { FanChronicle } from '../../data/fan-chronicle/schema';
import { ordinal } from '../archive/format';
import { FanCanonLabel, FanCredit, FanEntry } from './FanChroniclePanel';
import '../game/dossier.scss';

export const editionTitle = (entry: FanChronicle) => `${entry.title}: fan account`;

/** Rendered to static HTML; every action on this page is an ordinary link or disclosure. */
export default function FanEditionPage({ entry, previous, next }: { entry: FanChronicle; previous?: number; next?: number }) {
  const indexOnly = entry.coverage === 'victor-index';
  const contents = [
    { id: 'fan-overview', label: 'Overview' },
    ...((indexOnly || entry.summary) ? [{ id: 'fan-account', label: indexOnly ? 'Victor index' : 'Account' }] : []),
    ...(entry.roster.length > 0 && !indexOnly ? [{ id: 'fan-roster', label: 'Roster' }, { id: 'fan-elimination', label: 'Elimination' }] : []),
    ...(entry.sections.length ? [{ id: 'fan-source-sections', label: 'Source sections' }] : []),
  ];
  return <div className="fan-edition">
    <a className="skip-link" href="#fan-edition-main">Skip to the fan account</a>
    <header className="edition-masthead"><a href="/">
      <img src="/atlas-seal.svg" alt="" width="32" height="32" />{SITE_NAME}
    </a></header>
    <main id="fan-edition-main" tabIndex={-1}>
      <Breadcrumbs category="field-notes" current={entry.title} />
      <CorrectionLink selection={{ type: 'game', id: entry.year }} path={`/field-notes/${entry.year}/`} recordKind="fan-written game account" continuity="fan-written continuity" sourceRevision={revisionSummary([entry.source])} />
      <article className="game-dossier">
        <div className="file-caption"><span>Games register</span><span>No. {String(entry.year).padStart(3, '0')}</span></div>
        <h1>{entry.title}</h1>
        <p className="file-stamp"><FanCanonLabel /> Fan-written account</p>
        <p className="edition-attribution">This is The Hunger Games Archives Wiki’s version of the Games, separate from the books and films.</p>
        <RecordContents items={contents} />
        <FanEntry entry={entry} standalone credit={false} />
        <p className="edition-compare"><a href={`/games/${entry.year}/`}>Compare the archive record for the {entry.title}</a></p>
        <nav className="edition-neighbors" aria-label="Other fan accounts">
          {previous != null && <a rel="prev" href={`/field-notes/${previous}/`}>← {ordinal(previous)} Games</a>}
          <a href="/field-notes/">All fan accounts</a>
          {next != null && <a rel="next" href={`/field-notes/${next}/`}>{ordinal(next)} Games →</a>}
        </nav>
        <FanCredit entry={entry} />
      </article>
    </main>
  </div>;
}
