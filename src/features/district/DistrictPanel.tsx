import type { District, EvidenceBasis, GameFile, Person, Tribute } from '../../types/schema';
import Breadcrumbs from '../../components/Breadcrumbs';
import { EvidenceBadge } from '../../components/Badge';
import { evidenceFor } from '../../components/evidence';
import PlayerMark from '../../components/PlayerMark';
import RecordSources from '../../components/RecordSources';
import RecordContents from '../../components/RecordContents';
import RecordLink from '../../components/RecordLink';
import CopyLinkButton from '../../components/CopyLinkButton';
import CorrectionLink, { continuityForBasis, revisionSummary } from '../../components/CorrectionLink';
import Uncertain from '../../components/Uncertain';
import { placementFor, selectionForTribute } from '../archive/derive';
import { gameLabel, ordinal, placementLabel } from '../archive/format';
import {
  interleaveRecordLinks,
  uniqueRecordLinks,
} from '../archive/record-utils';
import { selectionKey, type ArchiveSelection } from '../archive/selection';

interface Props {
  district: District;
  games: GameFile[];
  people: Person[];
  onOpen: (selection: ArchiveSelection) => void;
  onClose: () => void;
}

function RosterName({ record, districtBasis }: { record: Person | Tribute; districtBasis?: EvidenceBasis }) {
  const basis = evidenceFor(record);
  const nameBasis = evidenceFor(record, 'name');
  const selection = 'gameId' in record ? selectionForTribute(record) : { type: 'person' as const, id: record.id };
  return <span className="roster-identity"><PlayerMark recordKey={selectionKey(selection)} name={record.name} districtId={record.districtId} /><span>{record.name}{record.uncertain?.includes('name') && <Uncertain />}
    {nameBasis && (nameBasis !== basis || (record.fieldBasis?.name && nameBasis !== 'book'))
      ? <small className="evidence-field"> Name: <EvidenceBadge basis={nameBasis} /></small>
      : <EvidenceBadge basis={basis} unless={districtBasis} />}
  </span></span>;
}

export default function DistrictPanel({ district, games, people, onOpen, onClose }: Props) {
  const basis = evidenceFor(district);
  const uncertain = new Set(district.uncertain ?? []);
  const victors = people
    .filter(
      (person) =>
        person.districtId === district.id &&
        (person.gamesWon.length > 0 || (person.uncertain ?? []).includes('gamesWon')),
    )
    .sort((a, b) => {
      const aYear = a.gamesWon.length > 0 ? Math.min(...a.gamesWon) : Infinity;
      const bYear = b.gamesWon.length > 0 ? Math.min(...b.gamesWon) : Infinity;
      return aYear - bYear;
    });
  const otherPeople = people.filter(person => person.districtId === district.id && !victors.some(v => v.id === person.id));
  const tributeAppearances = games.flatMap((game) =>
    game.tributes
      .filter((tribute) => tribute.districtId === district.id)
      .map((tribute) => ({ game, tribute, placement: placementFor(game, tribute.id) })),
  );
  const victorLinks = victors.map((victor) => ({
    selection: { type: 'person' as const, id: victor.id },
    label: victor.name,
    meta: 'Victor',
  }));
  const tributeLinks = tributeAppearances.map(({ tribute }) => {
    const selection = selectionForTribute(tribute);
    return {
      selection,
      label: tribute.name,
      meta: victors.some(v => v.id === tribute.personId) ? 'Victor' : 'Tribute',
    };
  });
  const gameLinks = games
    .filter((game) => game.tributes.some((tribute) => tribute.districtId === district.id))
    .map((game) => ({
      selection: { type: 'game' as const, id: game.id },
      label: gameLabel(game.id),
      meta: 'Game',
    }));
  const relatedLinks = uniqueRecordLinks(
    interleaveRecordLinks([victorLinks, tributeLinks, gameLinks]),
  );
  const contents = [
    { id: 'record-overview', label: 'Overview' },
    { id: 'record-victors', label: 'Victors' },
    { id: 'record-tributes', label: 'Tributes' },
    ...(otherPeople.length ? [{ id: 'record-people', label: 'People' }] : []),
    ...(relatedLinks.length ? [{ id: 'record-related', label: 'Related' }] : []),
    ...(district.sources?.length ? [{ id: 'record-sources', label: 'Sources' }] : []),
  ];

  return (
    <aside className="panel record-panel dossier" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
      <button className="panel-close" onClick={onClose} aria-label={`Close ${district.name} panel`}>✕</button>
      <CopyLinkButton selection={{ type: 'district', id: district.id }} />
      <Breadcrumbs onHome={onClose} category="districts" current={district.name} />
      <CorrectionLink selection={{ type: 'district', id: district.id }} continuity={continuityForBasis(basis)} sourceRevision={revisionSummary(district.sources)} />
      <div className="record-kicker">District archive <span> / </span> <EvidenceBadge basis={basis} /></div>
      <h1 id="panel-heading" tabIndex={-1}>{district.name}</h1>
      <p className="dossier-byline">{district.industry}{uncertain.has('industry') && <Uncertain />}<EvidenceBadge basis={evidenceFor(district, 'industry')} unless={basis} /></p>
      <RecordContents items={contents} />
      <section id="record-overview" className="dossier-mapnote record-section-anchor" tabIndex={-1}><h2>Placement on the map</h2>
        <p><strong>Region:</strong> {district.region}{uncertain.has('region') && <Uncertain />}<EvidenceBadge basis={evidenceFor(district, 'region')} unless={basis} /></p>
        <p>{district.placementNote ?? 'The books do not give an exact location.'}{uncertain.has('placementNote') && <Uncertain />}<EvidenceBadge basis={evidenceFor(district, 'placementNote')} unless={basis} /></p>
        <a href="https://www.reddit.com/r/Hungergames/comments/1yiq01d/map_i_made_of_panem/">Fan cartography discussion</a>
      </section>
      <section id="record-victors" className="record-section-anchor" tabIndex={-1}>
      <h2 className="section-title">Victors on file <span>{victors.length}</span></h2>
      {!victors.length && <p className="panel-muted">No victor from {district.name} appears in the archive.</p>}
      {victors.map(victor => <RecordLink className="victor-row" key={victor.id} selection={{ type: 'person', id: victor.id }} onOpen={onOpen}>
        <RosterName record={victor} districtBasis={basis} />
        <span className="games">{victor.gamesWon.length ? victor.gamesWon.map(ordinal).join(', ') : 'Year unknown'}{victor.gamesWon.length > 0 && victor.uncertain?.includes('gamesWon') && <Uncertain />}<EvidenceBadge basis={evidenceFor(victor, 'gamesWon')} unless={evidenceFor(victor)} /></span>
      </RecordLink>)}
      </section>
      <section id="record-tributes" className="record-section-anchor" tabIndex={-1}>
      <h2 className="section-title">Tribute appearances <span>{tributeAppearances.length}</span></h2>
      {!tributeAppearances.length && <p className="panel-muted">No game file lists a tribute from {district.name}.</p>}
      {tributeAppearances.map(({ game, tribute, placement }) => <RecordLink className="victor-row" key={tribute.id} selection={selectionForTribute(tribute)} onOpen={onOpen}>
        <RosterName record={tribute} districtBasis={basis} />
        <span className="games">Games {game.id}{placement && placementLabel(placement) !== 'unplaced' ? ` · ${placementLabel(placement)}` : ''}{placement?.uncertain?.some(f => ['place', 'placeMin', 'placeMax'].includes(f)) && <Uncertain />}<EvidenceBadge basis={evidenceFor(placement, placement?.place != null ? 'place' : 'placeMin', evidenceFor(game))} unless={evidenceFor(tribute)} /></span>
      </RecordLink>)}
      </section>
      {otherPeople.length > 0 && <section id="record-people" className="record-section-anchor" tabIndex={-1}><h2 className="section-title">Other people on file <span>{otherPeople.length}</span></h2>
        {otherPeople.map(person => <RecordLink className="victor-row" key={person.id} selection={{ type: 'person', id: person.id }} onOpen={onOpen}><RosterName record={person} districtBasis={basis} /></RecordLink>)}
      </section>}
      <p className="dossier-note">Source tags identify the account used here. A question mark marks a detail the books don’t confirm.</p>
      {relatedLinks.length > 0 && <section id="record-related" className="record-section-anchor" tabIndex={-1}><h2 className="section-title">Continue exploring</h2>{relatedLinks.map(link => <RecordLink className="continue-row" key={selectionKey(link.selection)} selection={link.selection} onOpen={onOpen}><span className="continue-label">{link.label}</span><span className="continue-meta">{link.meta}</span></RecordLink>)}</section>}
      <RecordSources sources={district.sources ?? []} />
    </aside>
  );
}
