import type { District, GameFile, Person, Tribute } from '../../types/schema';
import Breadcrumbs from '../../components/Breadcrumbs';
import Badge from '../../components/Badge';
import CopyLinkButton from '../../components/CopyLinkButton';
import Uncertain from '../../components/Uncertain';
import {
  killsForTribute,
  placementFor,
  selectionForTribute,
  selectionForTributeId,
  tributeById,
  tributeName,
} from '../archive/derive';
import { placementLabel } from '../archive/format';
import {
  interleaveRecordLinks,
  uncertaintySummary,
  uniqueRecordLinks,
} from '../archive/record-utils';
import { selectionKey, type ArchiveSelection } from '../archive/selection';

interface Props {
  game: GameFile;
  districts: District[];
  people: Person[];
  onOpen: (selection: ArchiveSelection) => void;
  onClose: () => void;
}

function districtSortKey(id: string): number {
  return id === 'capitol' ? 99 : Number(id);
}

export default function GamePanel({ game, districts, people, onOpen, onClose }: Props) {
  const districtById = new Map(districts.map((district) => [district.id, district]));
  const gameUncertain = new Set(game.uncertain ?? []);
  const grouped = new Map<string, Tribute[]>();

  for (const tribute of game.tributes) {
    const group = grouped.get(tribute.districtId) ?? [];
    group.push(tribute);
    grouped.set(tribute.districtId, group);
  }

  const groups = [...grouped.entries()].sort(
    ([a], [b]) => districtSortKey(a) - districtSortKey(b),
  );
  const victors = game.victorIds.map((id) => people.find((person) => person.id === id)?.name ?? id);
  const eliminationOrder = [...game.placements].sort(
    (a, b) => (b.place ?? b.placeMin ?? 0) - (a.place ?? a.placeMin ?? 0),
  );
  const recordedKills = game.placements.filter((placement) => placement.killedBy).length;
  const hasUncertainRecordedKills = game.placements.some(
    (placement) => placement.killedBy && (placement.uncertain ?? []).includes('killedBy'),
  );
  const rankedPlacements = game.placements.filter(
    (placement) => placement.place !== undefined || placement.placeMin !== undefined,
  ).length;
  const unrankedPlacements = game.placements.length - rankedPlacements;
  const uncertaintyNote = uncertaintySummary([
    ...(game.uncertain ?? []).map((field) => `game.${field}`),
    ...game.tributes.flatMap((tribute) =>
      (tribute.uncertain ?? []).map((field) => `${tribute.id}.${field}`),
    ),
    ...game.placements.flatMap((placement) =>
      (placement.uncertain ?? []).map((field) => `${placement.tributeId}.${field}`),
    ),
  ]);
  const victorRecords = game.victorIds
    .map((id) => people.find((person) => person.id === id))
    .filter((person): person is Person => Boolean(person));
  const victorLinks = victorRecords.map((victor) => ({
    selection: { type: 'person' as const, id: victor.id },
    label: victor.name,
    meta: 'Victor',
  }));
  const killerAppearances = game.placements.flatMap((placement) => {
    if (!placement.killedBy) return [];
    const killer = tributeById(game, placement.killedBy);
    return killer ? [{ killer, selection: selectionForTribute(killer) }] : [];
  });
  const victorIdSet = new Set(game.victorIds);
  const orderedKillerAppearances = [
    ...killerAppearances.filter(
      ({ selection }) => !(selection.type === 'person' && victorIdSet.has(selection.id)),
    ),
    ...killerAppearances.filter(
      ({ selection }) => selection.type === 'person' && victorIdSet.has(selection.id),
    ),
  ];
  const killerLinks = orderedKillerAppearances.map(({ killer, selection }) => ({
    selection,
    label: killer.name,
    meta: 'Killer',
  }));
  const preferredDistrictIds = [
    ...victorRecords.map((victor) => victor.districtId),
    ...orderedKillerAppearances.map(({ killer }) => killer.districtId),
    ...groups.map(([districtId]) => districtId),
  ];
  const districtLinks = [...new Set(preferredDistrictIds)].map((districtId) => ({
    selection: { type: 'district' as const, id: districtId },
    label: districtById.get(districtId)?.name ?? `District ${districtId}`,
    meta: 'District',
  }));
  const relatedLinks = uniqueRecordLinks(
    interleaveRecordLinks([victorLinks, killerLinks, districtLinks]),
  );

  return (
    <aside className="panel record-panel" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
      <button className="panel-close" onClick={onClose} aria-label={`Close ${game.name} panel`}>
        ✕
      </button>
      <CopyLinkButton selection={{ type: 'game', id: game.id }} />
      <Breadcrumbs items={[{ label: 'Panem', href: '/', onClick: onClose }, { label: 'Games' }, { label: game.name }]} />
      <div className="record-kicker">Game archive</div>
      <h2 id="panel-heading" tabIndex={-1}>{game.name}</h2>
      <div className="industry">
        <Badge source={game.source} />
        {game.era}
        {game.arena && (
          <>
            {' · '}
            {game.arena}
            {gameUncertain.has('arena') && <Uncertain />}
          </>
        )}
      </div>
      {uncertaintyNote && <p className="uncertainty-summary">{uncertaintyNote}</p>}

      <div className="outcome-box">
        <span className="outcome-label">Outcome</span>
        <strong>{victors.length > 0 ? victors.join(' and ') : 'No victor recorded'}</strong>
      </div>

      <div className="record-stats">
        <span>{game.tributes.length} tribute records</span>
        <span>
          {recordedKills} recorded kills
          {hasUncertainRecordedKills && <Uncertain />}
        </span>
        <span>{rankedPlacements} ranked placements</span>
        {unrankedPlacements > 0 && <span>{unrankedPlacements} unplaced</span>}
      </div>

      <div className="section-title">Tributes</div>
      <div className="tribute-groups">
        {groups.map(([districtId, tributes]) => (
          <section className="tribute-group" key={districtId}>
            <button
              type="button"
              className="group-heading"
              onClick={() => onOpen({ type: 'district', id: districtId })}
            >
              {districtById.get(districtId)?.name ?? `District ${districtId}`}
            </button>
            {tributes.map((tribute) => {
              const placement = placementFor(game, tribute.id);
              const killPlacements = killsForTribute(game, tribute.id);
              const kills = killPlacements.length;
              const hasUncertainKills = killPlacements.some((kill) =>
                (kill.uncertain ?? []).includes('killedBy'),
              );
              const tributeUncertain = new Set(tribute.uncertain ?? []);
              const victor = tribute.personId ? game.victorIds.includes(tribute.personId) : false;
              return (
                <button
                  type="button"
                  className={`tribute-card${victor ? ' victor' : ''}`}
                  key={tribute.id}
                  onClick={() => onOpen(selectionForTribute(tribute))}
                >
                  <span className="tribute-name">
                    <Badge source={tribute.source} />
                    {tribute.name}
                    {tributeUncertain.has('name') && <Uncertain />}
                  </span>
                  <span className="tribute-meta">
                    {placementLabel(placement)}
                    {(placement?.uncertain ?? []).some((field) =>
                      ['place', 'placeMin', 'placeMax'].includes(field),
                    ) && <Uncertain />}
                    {kills > 0 ? ` · ${kills} ${kills === 1 ? 'kill' : 'kills'}` : ''}
                    {kills > 0 && hasUncertainKills && <Uncertain />}
                    {victor ? ' · victor' : ''}
                  </span>
                </button>
              );
            })}
          </section>
        ))}
      </div>

      <div className="section-title">Elimination order</div>
      <div className="elimination-list">
        {eliminationOrder.map((placement) => {
          const tribute = tributeById(game, placement.tributeId);
          const killer = placement.killedBy ? tributeById(game, placement.killedBy) : undefined;
          const placementUncertain = new Set(placement.uncertain ?? []);
          const victor = tribute?.personId ? game.victorIds.includes(tribute.personId) : false;
          const fate = placement.causeOfDeath ?? (victor ? 'Survived and won.' : 'Fate not recorded.');
          if (!tribute) return null;
          return (
            <article className="elimination-row" key={placement.tributeId}>
              <div className="elimination-place">
                {placementLabel(placement)}
                {['place', 'placeMin', 'placeMax'].some((field) => placementUncertain.has(field)) && <Uncertain />}
              </div>
              <div className="elimination-copy">
                <button
                  type="button"
                  className="link-button"
                  onClick={() => onOpen(selectionForTribute(tribute))}
                >
                  {tribute.name}
                </button>
                <span className="elimination-district">
                  {districtById.get(tribute.districtId)?.name ?? `District ${tribute.districtId}`}
                </span>
                <p>
                  {fate}
                  {placementUncertain.has('causeOfDeath') && <Uncertain />}
                </p>
                {placement.killedBy && (
                  <div className="killer-line">
                    Killed by{' '}
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => onOpen(selectionForTributeId(game, placement.killedBy!))}
                    >
                      {killer?.name ?? tributeName(game, placement.killedBy)}
                    </button>
                    {placementUncertain.has('killedBy') && <Uncertain />}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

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
