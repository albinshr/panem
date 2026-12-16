import { hasFanChronicle } from '../../data/api';
import type { ArchiveSelection } from '../archive/selection';
import { gameLabel } from '../archive/format';
import './field-notes.scss';

const firstGamesSource = 'https://the-hunger-games-archives.fandom.com/wiki/1st_Hunger_Games';
const years = Array.from({ length: 75 }, (_, index) => index + 1);
const accountPath = (year: number) => `/games/${year}/#fan-chronicle`;

export default function FieldNotes({ onClose }: {
  onOpen: (selection: ArchiveSelection) => void;
  onClose: () => void;
}) {
  const available = years.filter(hasFanChronicle);
  return <aside id="archive-panel" className="panel fan-directory" tabIndex={-1} aria-labelledby="panel-heading">
    <button type="button" className="panel-close" onClick={onClose} aria-label="Close fan archive">✕</button>
    <h2 id="panel-heading" tabIndex={-1}>Fan archive</h2>
    <p className="fan-directory-intro">The writers at <a href={firstGamesSource}>The Hunger Games Archives Wiki</a> tell their own history of the Games. Read their version year by year, alongside the book records.</p>

    {available.includes(1) && <section className="fan-directory-first" aria-labelledby="fan-first-heading">
      <h3 id="fan-first-heading">The first Games</h3>
      <p>The novels leave the first victor unnamed. In the wiki’s account, twenty of the twenty-four tributes reach the Capitol Arena alive, and the Games last an hour and thirty-nine minutes.</p>
      <a href={accountPath(1)}>Read the first Games <span aria-hidden="true">→</span></a>
    </section>}

    <section aria-labelledby="fan-years-heading">
      <h3 id="fan-years-heading" className="section-title">Browse by year</h3>
      <p className="fan-directory-count">{available.length === 0 ? 'No fan accounts are on file yet.' : `${available.length} of 75 years on file. Accounts reveal victors and placements.`}
        {available.length > 0 && available.length < years.length && ' Unlisted years have no fan entry in this archive.'}</p>
      {available.length > 0 && <ul className="fan-directory-years">{available.map(year => <li key={year}>
        <a href={accountPath(year)} aria-label={`${gameLabel(year)} fan account`}>{year}</a>
      </li>)}</ul>}
    </section>

    <details className="fan-directory-key">
      <summary>Which source am I reading?</summary>
      <dl>
        <dt>Book canon</dt><dd>What Suzanne Collins writes in the novels.</dd>
        <dt>Adaptation</dt><dd>What the films or their companion material show.</dd>
        <dt>Fan account</dt><dd>A story the wiki’s contributors wrote for their version of Panem.</dd>
        <dt>Theory</dt><dd>A reader’s guess about something the story leaves open.</dd>
      </dl>
    </details>
  </aside>;
}
