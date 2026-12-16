import Breadcrumbs from '../../components/Breadcrumbs';
import { FAN_WIKI_FIRST_GAMES_URL } from '../../config/site';
import { gameYears } from '../game/game-register';
import SourceKey from '../../components/SourceKey';
import { EvidenceBadge } from '../../components/Badge';
import { hasFanChronicle } from '../../data/api';
import type { ArchiveSelection } from '../archive/selection';
import { gameLabel } from '../archive/format';
import './field-notes.scss';

const accountPath = (year: number) => `/field-notes/${year}/`;

export default function FieldNotes({ onClose }: {
  onOpen: (selection: ArchiveSelection) => void;
  onClose: () => void;
}) {
  const available = gameYears.filter(hasFanChronicle);
  return <aside id="archive-panel" className="panel fan-directory" tabIndex={-1} aria-labelledby="panel-heading">
    <button type="button" className="panel-close" onClick={onClose} aria-label="Close fan archive">✕</button>
    <Breadcrumbs onHome={onClose} current="Fan archive" />
    <h1 id="panel-heading" tabIndex={-1}>Fan archive</h1>
    <p className="fan-directory-intro"><EvidenceBadge basis="fan-story" /> The writers at <a href={FAN_WIKI_FIRST_GAMES_URL}>The Hunger Games Archives Wiki</a> tell their own history of the Games. Read their version year by year, alongside the book records.</p>

    {available.includes(1) && <section className="fan-directory-first" aria-labelledby="fan-first-heading">
      <h2 id="fan-first-heading">The first Games</h2>
      <p>The novels leave the first victor unnamed. In the wiki’s account, twenty of the twenty-four tributes reach the Capitol Arena alive, and the Games last an hour and thirty-nine minutes.</p>
      <a href={accountPath(1)}>Read the first Games <span aria-hidden="true">→</span></a>
    </section>}

    <section aria-labelledby="fan-years-heading">
      <h2 id="fan-years-heading" className="section-title">Browse by year</h2>
      <p className="fan-directory-count">{available.length === 0 ? 'No fan accounts are on file yet.' : `${available.length} of ${gameYears.length} years on file. Accounts reveal victors and placements.`}
        {available.length > 0 && available.length < gameYears.length && ' Unlisted years have no fan entry in this archive.'}</p>
      {available.length > 0 && <ul className="fan-directory-years">{available.map(year => <li key={year}>
        <a href={accountPath(year)} aria-label={`${gameLabel(year)} fan account`}>{year}</a>
      </li>)}</ul>}
    </section>

    <SourceKey />
  </aside>;
}
