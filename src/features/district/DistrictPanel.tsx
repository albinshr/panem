import type { District, GameFile, Person } from '../../types/schema';
import Breadcrumbs from '../../components/Breadcrumbs';
import Badge from '../../components/Badge';
import CopyLinkButton from '../../components/CopyLinkButton';
import Uncertain from '../../components/Uncertain';
import { placementFor, selectionForTribute } from '../archive/derive';
import { gameLabel, ordinal, placementLabel } from '../archive/format';
import {
  interleaveRecordLinks,
  uncertaintySummary,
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
  const uncertaintyNote = uncertaintySummary(district.uncertain);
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
      meta: selection.type === 'person' ? 'Victor' : 'Tribute',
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

  return (
    <aside className="panel record-panel" id="archive-panel" tabIndex={-1} aria-labelledby="panel-heading">
      <button className="panel-close" onClick={onClose} aria-label={`Close ${district.name} panel`}>
        ✕
      </button>
      <CopyLinkButton selection={{ type: 'district', id: district.id }} />
      <Breadcrumbs items={[{ label: 'Panem', href: '/', onClick: onClose }, { label: 'Districts' }, { label: district.name }]} />
      <div className="record-kicker">District archive</div>
      <h2 id="panel-heading" tabIndex={-1}>{district.name}</h2>
      <div className="industry">
        <Badge source={district.source} />
        {district.industry}
        {uncertain.has('industry') && <Uncertain />}
        {' · '}
        {district.region}
        {uncertain.has('region') && <Uncertain />}
      </div>
      {uncertaintyNote && <p className="uncertainty-summary">{uncertaintyNote}</p>}
      <p className="boundary-note">
        {district.placementNote ?? 'Placement is inferred.'} The map shape shows where people live
        and work, not a boundary fixed in the books.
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
              {gameLabel(game.id)}
              {placement ? ` · ${placementLabel(placement)}` : ''}
            </span>
          </button>
        );
      })}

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
