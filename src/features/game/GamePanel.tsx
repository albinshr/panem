import type { District, GameFile, Person, Tribute } from '../../types/schema';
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
import { ordinal } from '../archive/format';
import type { ArchiveSelection } from '../archive/selection';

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
  const eliminationOrder = [...game.placements].sort((a, b) => b.place - a.place);
  const recordedKills = game.placements.filter((placement) => placement.killedBy).length;

  return (
    <aside className="panel record-panel">
      <button className="panel-close" onClick={onClose} aria-label="Close panel">
        ✕
      </button>
      <CopyLinkButton selection={{ type: 'game', id: game.id }} />
      <div className="record-kicker">Game archive</div>
      <h2>{game.name}</h2>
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

      <div className="outcome-box">
        <span className="outcome-label">Outcome</span>
        <strong>{victors.length > 0 ? victors.join(' and ') : 'No victor recorded'}</strong>
      </div>

      <div className="record-stats">
        <span>{game.tributes.length} tributes</span>
        <span>{recordedKills} killer links</span>
        <span>{game.placements.length} placements</span>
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
              const kills = killsForTribute(game, tribute.id).length;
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
                    {placement ? ordinal(placement.place) : 'unplaced'}
                    {kills > 0 ? ` · ${kills} ${kills === 1 ? 'kill' : 'kills'}` : ''}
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
                {ordinal(placement.place)}
                {placementUncertain.has('place') && <Uncertain />}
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
                <p>{fate}</p>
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
    </aside>
  );
}
