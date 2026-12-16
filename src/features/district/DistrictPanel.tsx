import type { District, GameFile, Person } from '../../types/schema';
import Badge from '../../components/Badge';
import CopyLinkButton from '../../components/CopyLinkButton';
import Uncertain from '../../components/Uncertain';
import { placementFor, selectionForTribute } from '../archive/derive';
import { ordinal } from '../archive/format';
import type { ArchiveSelection } from '../archive/selection';

interface Props {
  district: District;
  games: GameFile[];
  people: Person[];
  onOpen: (selection: ArchiveSelection) => void;
  onClose: () => void;
}

export default function DistrictPanel({ district, games, people, onOpen, onClose }: Props) {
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
  const tributeAppearances = games.flatMap((game) =>
    game.tributes
      .filter((tribute) => tribute.districtId === district.id)
      .map((tribute) => ({ game, tribute, placement: placementFor(game, tribute.id) })),
  );

  return (
    <aside className="panel record-panel">
      <button className="panel-close" onClick={onClose} aria-label="Close panel">
        ✕
      </button>
      <CopyLinkButton selection={{ type: 'district', id: district.id }} />
      <div className="record-kicker">District archive</div>
      <h2>{district.name}</h2>
      <div className="industry">
        <Badge source={district.source} />
        {district.industry}
        {uncertain.has('industry') && <Uncertain />}
        {' · '}
        {district.region}
        {uncertain.has('region') && <Uncertain />}
      </div>
      <p className="boundary-note">
        Boundary shown as an approximate control zone. Exact outline and settled footprint
        remain uncertain.
      </p>

      <div className="section-title">Victors</div>
      {victors.length === 0 && <div className="panel-muted">None on record.</div>}
      {victors.map((victor) => {
        const victorUncertain = new Set(victor.uncertain ?? []);
        return (
          <button
            type="button"
            className="victor-row"
            key={victor.id}
            onClick={() => onOpen({ type: 'person', id: victor.id })}
          >
            <span>
              <Badge source={victor.source} />
              {victor.name}
              {victorUncertain.has('name') && <Uncertain />}
            </span>
            <span className="games">
              {victor.gamesWon.length > 0 ? victor.gamesWon.map(ordinal).join(', ') : 'year unknown'}
              {victorUncertain.has('gamesWon') && <Uncertain />}
            </span>
          </button>
        );
      })}

      <div className="section-title">Archived tributes</div>
      {tributeAppearances.length === 0 && <div className="panel-muted">No archived tributes yet.</div>}
      {tributeAppearances.map(({ game, tribute, placement }) => {
        const tributeUncertain = new Set(tribute.uncertain ?? []);
        return (
          <button
            type="button"
            className="victor-row"
            key={`${game.id}-${tribute.id}`}
            onClick={() => onOpen(selectionForTribute(tribute))}
          >
            <span>
              <Badge source={tribute.source} />
              {tribute.name}
              {tributeUncertain.has('name') && <Uncertain />}
            </span>
            <span className="games">
              {ordinal(game.id)}
              {placement ? ` · ${ordinal(placement.place)}` : ''}
            </span>
          </button>
        );
      })}
    </aside>
  );
}
