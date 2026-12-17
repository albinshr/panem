import type { ReactNode } from 'react';
import Breadcrumbs from '../../components/Breadcrumbs';
import { EvidenceBadge } from '../../components/Badge';
import RecordSources from '../../components/RecordSources';
import { SITE_NAME } from '../../config/site';
import type { Theory, TheoryCitation, SpoilerScope, TheoryVerdict } from '../../data/theories/schema';
import { theoryReferencePath } from './paths';
import '../game/dossier.scss';
import '../fan-chronicle/fan-chronicle.scss';

export const VERDICT_LABELS: Record<TheoryVerdict, string> = {
  unresolved: 'Unresolved',
  supported: 'Evidence supports it',
  unsupported: 'No solid evidence',
  contradicted: 'Evidence points away',
  'adaptation-dependent': 'Book and film differ',
};

export const SPOILER_LABELS: Record<SpoilerScope, string> = {
  'the-hunger-games': 'The Hunger Games',
  'catching-fire': 'Catching Fire',
  mockingjay: 'Mockingjay',
  ballad: 'The Ballad of Songbirds and Snakes',
  sunrise: 'Sunrise on the Reaping',
};

const SIDE_LABELS = { for: 'For', against: 'Against', context: 'Context' } as const;
export const theoryPath = (theory: Pick<Theory, 'id'>) => `/theories/${theory.id}/`;

function sourceUrl(citation: TheoryCitation): string | undefined {
  if (!citation.source) return undefined;
  return `${citation.source.url}${citation.source.url.includes('?') ? '&' : '?'}oldid=${citation.source.revisionId}`;
}

function CitationLink({ citation }: { citation: TheoryCitation }) {
  const url = sourceUrl(citation);
  return <>
    {url ? <a href={url}>{citation.label}</a> : citation.label}
    <EvidenceBadge basis={citation.basis} />
  </>;
}

function StaticShell({ children }: { children: ReactNode }) {
  return <div className="fan-edition theory-edition">
    <a className="skip-link" href="#theory-main">Skip to the theory file</a>
    <header className="edition-masthead"><a href="/">
      <img src="/atlas-seal.svg" alt="" width="32" height="32" />{SITE_NAME}
    </a></header>
    <main id="theory-main" tabIndex={-1}>{children}</main>
  </div>;
}

/** Static longform index. It ships no application JavaScript. */
export function TheoryIndexPage({ theories }: { theories: Theory[] }) {
  return <StaticShell>
    <Breadcrumbs current="Theories" />
    <article className="game-dossier">
      <div className="file-caption"><span>Reading room</span><span>{theories.length} files</span></div>
      <h1>Fan theories and open questions</h1>
      <p className="file-stamp"><EvidenceBadge basis="theory" /> Evidence-reviewed interpretation</p>
      <p className="edition-attribution">These files take up questions readers still argue about. Each one separates book evidence, film evidence, and inference, then says how far the answer can go.</p>
      <ul className="file-list">{theories.map((theory) => <li key={theory.id}>
        <a href={theoryPath(theory)}>{theory.title}</a>
        <p>{theory.summary}</p>
        <small>{VERDICT_LABELS[theory.verdict]} · Spoilers through {SPOILER_LABELS[theory.spoilerScope]}</small>
      </li>)}</ul>
    </article>
  </StaticShell>;
}

/** Static longform article. Every action is an ordinary link. */
export default function TheoryArticlePage({ theory, previous, next }: { theory: Theory; previous?: Theory; next?: Theory }) {
  return <StaticShell>
    <Breadcrumbs category="theories" current={theory.title} />
    <article className="game-dossier">
      <div className="file-caption"><span>Theory file</span><span>Reviewed {theory.reviewedOn}</span></div>
      <h1>{theory.title}</h1>
      <p className="file-stamp"><EvidenceBadge basis="theory" /> {VERDICT_LABELS[theory.verdict]}</p>
      <p className="edition-attribution">{theory.summary}</p>
      <dl className="file-facts">
        <dt>Question</dt><dd>{theory.question}</dd>
        <dt>Reading</dt><dd>{VERDICT_LABELS[theory.verdict]}</dd>
        <dt>Spoilers</dt><dd>Through {SPOILER_LABELS[theory.spoilerScope]}</dd>
      </dl>
      <section className="file-section">
        <h2>Read the evidence</h2>
        {theory.analysis.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </section>
      <section className="file-section file-theory">
        <h2>Evidence for and against</h2>
        <ul className="file-list">{theory.evidence.map((item) => <li key={`${item.side}-${item.text}`}>
          <strong>{SIDE_LABELS[item.side]}</strong>
          <p>{item.text}</p>
          <small>{item.citations.map((citation, index) => <span key={citation.label}>{index > 0 && ' · '}<CitationLink citation={citation} /></span>)}</small>
        </li>)}</ul>
      </section>
      <section className="file-section">
        <h2>Open the archive records</h2>
        <ul className="file-list">{theory.related.map((reference) => <li key={`${reference.type}-${reference.id}`}>
          <a href={theoryReferencePath(reference)}>{reference.label}</a> <small>{reference.type}</small>
        </li>)}</ul>
      </section>
      <nav className="edition-neighbors" aria-label="Other theory files">
        {previous && <a rel="prev" href={theoryPath(previous)} aria-label={`Previous theory: ${previous.title}`}>← Previous</a>}
        <a href="/theories/">All theories</a>
        {next && <a rel="next" href={theoryPath(next)} aria-label={`Next theory: ${next.title}`}>Next →</a>}
      </nav>
      <RecordSources sources={theory.sources} />
    </article>
  </StaticShell>;
}
