import type { District, GameFile, Person } from '../../types/schema';
import Breadcrumbs from '../../components/Breadcrumbs';
import Badge from '../../components/Badge';
import CopyLinkButton from '../../components/CopyLinkButton';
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
  uncertaintySummary,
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
        <div className="panel-empty">This archive record does not exist yet.</div>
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
  const gameCount = profile.appearances.length + unarchivedWins.length;
  const isVictorRecord =
    profile.gamesWon.length > 0 || (profile.person?.uncertain ?? []).includes('gamesWon');
  const recordType = profile.person
    ? isVictorRecord
      ? 'Victor record'
      : 'Archive record'
    : 'Tribute record';
  const uncertaintyNote = uncertaintySummary([
    ...((profile.person ? profile.person.uncertain : profile.tribute?.uncertain) ?? []),
    ...profile.appearances.flatMap(({ placement }) => placement?.uncertain ?? []),
  ]);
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

  return (
    <aside className="panel record-panel" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
      <button className="panel-close" onClick={onClose} aria-label={`Close ${profile.name} panel`}>
        ✕
      </button>
      <CopyLinkButton selection={selection} />
      <Breadcrumbs
        items={[
          { label: 'Panem', href: '/', onClick: onClose },
          ...(profile.districtId
            ? [{ label: district?.name ?? `District ${profile.districtId}`, href: `/districts/${profile.districtId}`, onClick: () => onOpen({ type: 'district', id: profile.districtId! }) }]
            : []),
          { label: profile.name },
        ]}
      />
      <div className="record-kicker">{recordType}</div>
      <h2 id="panel-heading" tabIndex={-1}>
        <Badge source={profile.source} />
        {profile.name}
      </h2>
      <div className="industry">
        <button
          type="button"
          className="link-button district-link"
          onClick={() => onOpen({ type: 'district', id: profile.districtId })}
        >
          {district?.name ?? `District ${profile.districtId}`}
        </button>
        {district && ` · ${district.industry}`}
      </div>
      {uncertaintyNote && <p className="uncertainty-summary">{uncertaintyNote}</p>}
      {(profile.person?.bio ?? profile.tribute?.bio) && (
        <p className="person-bio">{profile.person?.bio ?? profile.tribute?.bio}</p>
      )}

      <div className="record-stats">
        <span>
          {gameCount} {gameCount === 1 ? 'game' : 'games'}
        </span>
        <span>
          {profile.gamesWon.length} {profile.gamesWon.length === 1 ? 'victory' : 'victories'}
        </span>
        <span>
          {totalKills} recorded {totalKills === 1 ? 'kill' : 'kills'}
          {hasUncertainKills && <Uncertain />}
        </span>
      </div>

      <div className="section-title">Score sheet</div>
      {profile.appearances.length === 0 && (
        <div className="panel-muted">No archived game appearances yet.</div>
      )}
      {profile.appearances.map(({ game, tribute, placement }) => {
        const kills = killsForTribute(game, tribute.id);
        const placementUncertain = new Set(placement?.uncertain ?? []);
        const tributeUncertain = new Set(tribute.uncertain ?? []);
        const won = profile.gamesWon.includes(game.id);
        const killer = placement?.killedBy ? tributeById(game, placement.killedBy) : undefined;
        const fate = placement?.causeOfDeath ?? (won ? 'Survived and won.' : 'Fate not recorded.');

        return (
          <article className="score-game" key={`${game.id}-${tribute.id}`}>
            <div className="score-heading">
              <button
                type="button"
                className="link-button"
                onClick={() => onOpen({ type: 'game', id: game.id })}
              >
                {gameLabel(game.id)}
              </button>
              <span>
                {placementLabel(placement)}
                {['place', 'placeMin', 'placeMax'].some((field) => placementUncertain.has(field)) && <Uncertain />}
                {won ? ' · victor' : ''}
              </span>
            </div>
            <div className="score-line">
              Age {tribute.age ?? 'unknown'}
              {tributeUncertain.has('age') && <Uncertain />}
            </div>
            <div className="score-line">
              {fate}
              {placementUncertain.has('causeOfDeath') && <Uncertain />}
            </div>
            {placement?.killedBy && (
              <div className="score-line">
                Killed by{' '}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => onOpen(selectionForTributeId(game, placement.killedBy!))}
                >
                  {killer?.name ?? placement.killedBy}
                </button>
                {placementUncertain.has('killedBy') && <Uncertain />}
              </div>
            )}
            <div className="score-line kills-line">
              {kills.length === 0 ? (
                'No recorded kills.'
              ) : (
                <>
                  Killed{' '}
                  {kills.map((victimPlacement, index) => {
                    const victim = tributeById(game, victimPlacement.tributeId);
                    return (
                      <span key={victimPlacement.tributeId}>
                        {index > 0 && ', '}
                        <button
                          type="button"
                          className="link-button"
                          onClick={() => onOpen(selectionForTributeId(game, victimPlacement.tributeId))}
                        >
                          {victim?.name ?? victimPlacement.tributeId}
                        </button>
                        {(victimPlacement.uncertain ?? []).includes('killedBy') && <Uncertain />}
                      </span>
                    );
                  })}
                  .
                </>
              )}
            </div>
          </article>
        );
      })}

      {unarchivedWins.length > 0 && (
        <>
          <div className="section-title">Victories awaiting files</div>
          {unarchivedWins.map((gameId) => (
            <div className="missing-record" key={gameId}>
              {gameLabel(gameId)} — victory recorded, game file not archived yet.
            </div>
          ))}
        </>
      )}

      {relatedLinks.length > 0 && (
        <>
          <div className="section-title">Continue exploring</div>
          <div>
            {relatedLinks.map((link) => (
              <button
                type="button"
                className="continue-row"
                key={selectionKey(link.selection)}
                onClick={() => onOpen(link.selection)}
              >
                <span className="continue-label">{link.label}</span>
                {link.meta && <span className="continue-meta">{link.meta}</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </aside>
  );
}
