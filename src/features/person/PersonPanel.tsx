import type { District, GameFile, Person } from '../../types/schema';
import { EvidenceBadge } from '../../components/Badge';
import { evidenceFor } from '../../components/evidence';
import Breadcrumbs from '../../components/Breadcrumbs';
import CharacterIllustration from '../../components/CharacterIllustration';
import '../../components/dossier.scss';
import RecordLink from '../../components/RecordLink';
import CharacterFace from '../../components/CharacterFace';
import { characterArtFor } from '../../data/character-art';
import RecordSources from '../../components/RecordSources';
import RecordContents from '../../components/RecordContents';
import CopyLinkButton from '../../components/CopyLinkButton';
import CorrectionLink, { continuityForBasis, revisionSummary } from '../../components/CorrectionLink';
import Uncertain from '../../components/Uncertain';
import {
  buildProfile,
  killsForTribute,
  selectionForTribute,
  selectionForTributeId,
  tributeById,
} from '../archive/derive';
import { gameLabel, placementLabel } from '../archive/format';
import {
  interleaveRecordLinks,
  uniqueRecordLinks,
} from '../archive/record-utils';
import { selectionKey, type ArchiveSelection } from '../archive/selection';

interface Props {
  selection: Extract<ArchiveSelection, { type: 'person' | 'tribute' }>;
  games: GameFile[];
  districts: District[];
  people: Person[];
  onOpen: (selection: ArchiveSelection) => void;
  onClose: () => void;
}

export default function PersonPanel({ selection, games, districts, people, onOpen, onClose }: Props) {
  const profile = buildProfile(selection, games, people);

  if (!profile) {
    return (
      <aside className="panel" id="archive-panel" tabIndex={-1}>
        <button className="panel-close" onClick={onClose} aria-label="Close archive panel">
          ✕
        </button>
        <Breadcrumbs onHome={onClose} category="people" current="Record not found" />
        <h1 id="panel-heading" tabIndex={-1}>Record not found</h1>
      </aside>
    );
  }

  const district = districts.find((candidate) => candidate.id === profile.districtId);
  const totalKills = profile.appearances.reduce(
    (sum, appearance) => sum + killsForTribute(appearance.game, appearance.tribute.id).length,
    0,
  );
  const hasUncertainKills = profile.appearances.some(({ game, tribute }) =>
    killsForTribute(game, tribute.id).some((placement) =>
      (placement.uncertain ?? []).includes('killedBy'),
    ),
  );
  const archivedGameIds = new Set(games.map((game) => game.id));
  const unarchivedWins = profile.gamesWon.filter((gameId) => !archivedGameIds.has(gameId));
  const isVictorRecord =
    profile.gamesWon.length > 0 || (profile.person?.uncertain ?? []).includes('gamesWon');
  const recordType = profile.person
    ? isVictorRecord
      ? 'Victor record'
      : 'Person record'
    : 'Tribute record';
  const ownFlags = new Set(profile.person?.uncertain ?? profile.tribute?.uncertain ?? []);
  const record = profile.person ?? profile.tribute;
  const identityKey = profile.person ? `person:${profile.person.id}` : `tribute:${profile.key}`;
  const motif = characterArtFor(profile.key);
  const basis = evidenceFor(record);
  const nameBasis = evidenceFor(record, 'name');
  const namedVersion = !!record?.fieldBasis?.name && nameBasis === basis && basis !== 'book';
  const winYearBasis = evidenceFor(record, 'gamesWon');
  const unknownWin = isVictorRecord && profile.gamesWon.length === 0;
  const sources = [
    ...(profile.person?.sources ?? []),
    ...(profile.tribute?.sources ?? []),
    ...profile.appearances.flatMap(({ game, tribute }) => [...(tribute.sources ?? []), ...(game.sources ?? [])]),
  ];
  const gameLinks = profile.appearances.map(({ game }) => ({
    selection: { type: 'game' as const, id: game.id },
    label: gameLabel(game.id),
    meta: 'Game',
  }));
  const districtLink = district
    ? {
        selection: { type: 'district' as const, id: district.id },
        label: district.name,
        meta: 'District',
      }
    : undefined;
  const killerLinks = profile.appearances.flatMap(({ game, placement }) => {
    if (!placement?.killedBy) return [];
    const killer = tributeById(game, placement.killedBy);
    return killer
      ? [{ selection: selectionForTribute(killer), label: killer.name, meta: 'Killer' }]
      : [];
  });
  const victimLinks = profile.appearances.flatMap(({ game, tribute }) =>
    killsForTribute(game, tribute.id).flatMap((victimPlacement) => {
      const victim = tributeById(game, victimPlacement.tributeId);
      return victim
        ? [{ selection: selectionForTribute(victim), label: victim.name, meta: 'Victim' }]
        : [];
    }),
  );
  const currentKeys = new Set([selectionKey(selection)]);
  if (profile.person) currentKeys.add(selectionKey({ type: 'person', id: profile.person.id }));
  if (profile.tribute) currentKeys.add(selectionKey({ type: 'tribute', id: profile.tribute.id }));
  const relatedCandidates = interleaveRecordLinks([
    gameLinks.slice(0, 1),
    districtLink ? [districtLink] : [],
    gameLinks.slice(1),
    killerLinks,
    victimLinks,
  ]);
  const relatedLinks = uniqueRecordLinks(
    relatedCandidates.filter((link) => !currentKeys.has(selectionKey(link.selection))),
  );
  const contents = [
    { id: 'record-overview', label: 'Overview' },
    ...(profile.appearances.length ? [{ id: 'record-score', label: 'Score sheet' }] : []),
    ...(unarchivedWins.length ? [{ id: 'record-victories', label: 'Victories' }] : []),
    ...(relatedLinks.length ? [{ id: 'record-related', label: 'Related' }] : []),
    ...(sources.length ? [{ id: 'record-sources', label: 'Sources' }] : []),
  ];

  return (
    <aside className="panel record-panel dossier" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
      <button className="panel-close" onClick={onClose} aria-label={`Close ${profile.name} panel`}>✕</button>
      <CopyLinkButton selection={selection} />
      <Breadcrumbs onHome={onClose} category="people" current={profile.name} />
      <CorrectionLink selection={selection} continuity={continuityForBasis(basis)} sourceRevision={revisionSummary(sources)} />
      <div className="record-kicker">{recordType} <span> / </span> {namedVersion && 'Name: '}<EvidenceBadge basis={basis} /></div>
      <h1 id="panel-heading" tabIndex={-1}>{profile.name}{ownFlags.has('name') && <Uncertain />}</h1>
      {nameBasis && nameBasis !== basis && <p className="evidence-field">Name in this record <EvidenceBadge basis={nameBasis} /></p>}
      <div className="dossier-byline"><RecordLink selection={{ type: 'district', id: profile.districtId }} onOpen={onOpen}>{district?.name ?? `District ${profile.districtId}`}</RecordLink>{ownFlags.has('districtId') && <Uncertain />}<EvidenceBadge basis={evidenceFor(record, 'districtId')} unless={basis} /></div>
      <RecordContents items={contents} />
      <section id="record-overview" className="record-section-anchor" tabIndex={-1}>
      <CharacterFace recordKey={identityKey} name={profile.name} />
      {motif && <details className="secondary-art"><summary>Story object: {motif.label}</summary>
        <CharacterIllustration recordKey={identityKey} name={profile.name} districtId={profile.districtId} gameId={profile.tribute?.gameId} />
      </details>}
      {(profile.person?.bio ?? profile.tribute?.bio) && <p className="person-bio">{profile.person?.bio ?? profile.tribute?.bio}{ownFlags.has('bio') && <Uncertain />} <EvidenceBadge basis={evidenceFor(record, 'bio')} unless={basis} /></p>}
      {(profile.appearances.length > 0 || isVictorRecord) && <dl className="dossier-ledger">
        <div><dt>Game files</dt><dd>{profile.appearances.length}</dd></div>
        <div><dt>Victory record</dt><dd>{unknownWin ? <>Victor<small>Year unknown</small></> : profile.gamesWon.length ? <>{profile.gamesWon.length}<small>{profile.gamesWon.length === 1 ? 'victory' : 'victories'}</small></> : <small>None recorded</small>}</dd></div>
        <div><dt>Recorded kills</dt><dd>{profile.appearances.length ? totalKills : <small>No game file</small>}{hasUncertainKills && <Uncertain />}</dd></div>
      </dl>}
      </section>

      {profile.appearances.length > 0 && <section id="record-score" className="record-section-anchor" tabIndex={-1}><h2 className="section-title">Score sheet</h2>
      {profile.appearances.map(({ game, tribute, placement }) => {
        const kills = killsForTribute(game, tribute.id);
        const flags = new Set(placement?.uncertain ?? []);
        const won = profile.gamesWon.includes(game.id);
        const entryBasis = evidenceFor(tribute, 'gameId');
        const gameBasis = evidenceFor(game);
        const placeField = placement?.place != null ? 'place' : 'placeMin';
        const killer = placement?.killedBy ? tributeById(game, placement.killedBy) : undefined;
        return <article className="dossier-score" key={tribute.id}>
          <h3><RecordLink selection={{ type: 'game', id: game.id }} onOpen={onOpen}>{gameLabel(game.id)}</RecordLink>{won && <span>Victor{ownFlags.has('gamesWon') && <Uncertain />}</span>}</h3>
          {entryBasis && entryBasis !== basis && (!won || winYearBasis !== entryBasis) && <p className="evidence-field">Appearance <EvidenceBadge basis={entryBasis} /></p>}
          {won && winYearBasis && winYearBasis !== basis && <p className="evidence-field">Victory year <EvidenceBadge basis={winYearBasis} /></p>}
          <dl>
            <div><dt>Placement</dt><dd>{placementLabel(placement) === 'unplaced' ? 'Not recorded' : placementLabel(placement)}{['place', 'placeMin', 'placeMax'].some(f => flags.has(f)) && <Uncertain />}<EvidenceBadge basis={evidenceFor(placement, placeField, gameBasis)} unless={entryBasis} /></dd></div>
            <div><dt>Age</dt><dd>{tribute.age ?? 'Unknown'}{tribute.uncertain?.includes('age') && <Uncertain />}<EvidenceBadge basis={evidenceFor(tribute, 'age')} unless={entryBasis} /></dd></div>
            <div><dt>Fate</dt><dd>{placement?.causeOfDeath ?? (won ? 'Survived and won.' : 'Not recorded')}{flags.has('causeOfDeath') && <Uncertain />}<EvidenceBadge basis={evidenceFor(placement, 'causeOfDeath', gameBasis)} unless={entryBasis} /></dd></div>
            {placement?.killedBy && <div><dt>Killed by</dt><dd><RecordLink selection={selectionForTributeId(game, placement.killedBy)} onOpen={onOpen}>{killer?.name ?? placement.killedBy}</RecordLink>{flags.has('killedBy') && <Uncertain />}<EvidenceBadge basis={evidenceFor(placement, 'killedBy', gameBasis)} unless={entryBasis} /></dd></div>}
            <div><dt>Recorded kills</dt><dd>{kills.length ? kills.map((p, i) => <span key={p.tributeId}>{i > 0 && ', '}<RecordLink selection={selectionForTributeId(game, p.tributeId)} onOpen={onOpen}>{tributeById(game, p.tributeId)?.name ?? p.tributeId}</RecordLink>{p.uncertain?.includes('killedBy') && <Uncertain />}<EvidenceBadge basis={evidenceFor(p, 'killedBy', gameBasis)} unless={entryBasis} /></span>) : 'None recorded'}</dd></div>
          </dl>
        </article>;
      })}
      </section>}
      {unarchivedWins.length > 0 && <section id="record-victories" className="record-section-anchor" tabIndex={-1}><h2 className="section-title">Victories without a game file</h2>{unarchivedWins.map(id => <p className="missing-record" key={id}><RecordLink selection={{ type: 'game', id }} onOpen={onOpen}>{gameLabel(id)}</RecordLink>{ownFlags.has('gamesWon') && <Uncertain />}<EvidenceBadge basis={winYearBasis} unless={basis} /></p>)}</section>}
      {(ownFlags.size > 0 || hasUncertainKills || profile.appearances.some(({ tribute, placement }) => tribute.uncertain?.length || placement?.uncertain?.length)) && <p className="dossier-note">A question mark marks a detail the books don’t confirm. Source tags identify the account used here; other versions may share the detail.</p>}
      {relatedLinks.length > 0 && <section id="record-related" className="record-section-anchor" tabIndex={-1}><h2 className="section-title">Continue exploring</h2>{relatedLinks.map(link => <RecordLink className="continue-row" key={selectionKey(link.selection)} selection={link.selection} onOpen={onOpen}><span className="continue-label">{link.label}</span><span className="continue-meta">{link.meta}</span></RecordLink>)}</section>}
      <RecordSources sources={sources} />
    </aside>
  );
}
