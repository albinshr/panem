import { EvidenceBadge } from '../../components/Badge';
import type { ArenaStudy } from '../../data/arena-studies';
import type { RecordSource } from '../../types/schema';
import { gameLabel } from '../archive/format';
import ArenaEngraving from './ArenaEngraving';
import './arena.scss';

function pinnedSourceUrl(source: RecordSource): string {
  const url = new URL(source.url);
  url.searchParams.set('oldid', String(source.revisionId));
  return url.href;
}

export default function ArenaMap({ study, onShowPanem }: { study: ArenaStudy; onShowPanem: () => void }) {
  const diagram = study.mode === 'diagram';
  const attribution = study.continuity === 'fan' ? 'The Hunger Games Archives Wiki contributors' : 'The Hunger Games Wiki contributors';
  return <section
    className="arena-map arena-atlas"
    aria-labelledby={`arena-${study.year}-title`}
    data-arena-year={study.year}
    data-edition={study.continuity}
    data-mode={study.mode}
    data-scene={study.scene}
  >
    <header className="arena-heading">
      <p className="arena-kicker">{gameLabel(study.year)} <EvidenceBadge basis={study.basis} /></p>
      <div className="arena-title-row">
        <h2 id={`arena-${study.year}-title`}>{study.title}</h2>
        <button type="button" onClick={onShowPanem}>Panem map</button>
      </div>
      <p>{study.description}</p>
    </header>

    <div className="arena-plate">
      <ArenaEngraving scene={study.scene} landmarks={study.landmarks} year={study.year} specimen={!diagram} title={study.title} />
    </div>

    {diagram && <ol className="arena-landmarks">
      {study.landmarks.map((landmark, index) => <li key={landmark.label}>
        <strong><span>{index + 1}</span>{landmark.label}</strong>
        <p>{landmark.detail}</p>
      </li>)}
    </ol>}

    <p className="arena-caveat">{study.caveat}</p>
    <p className="arena-source">Source: {attribution}, {study.sources.map((source, index) => <span key={`${source.url}-${source.revisionId}`}>
      {index > 0 && '; '}<a href={pinnedSourceUrl(source)}>{source.title} (rev. {source.revisionId})</a>
    </span>)}. <a href="https://www.fandom.com/licensing">CC BY-SA</a>.</p>
  </section>;
}
