import { EvidenceBadge } from '../../components/Badge';
import { evidenceFor } from '../../components/evidence';
import RecordLink from '../../components/RecordLink';
import Uncertain from '../../components/Uncertain';
import type { GameFile } from '../../types/schema';
import { selectionForTribute, tributeById } from '../archive/derive';
import { placementLabel } from '../archive/format';
import type { ArchiveSelection } from '../archive/selection';
import { bandHeading, elapsedTime, fateLabel, primaryOrder } from './elimination-order';
import './elimination.scss';

export default function EliminationTimeline({ game, onOpen }: { game: GameFile; onOpen: (selection: ArchiveSelection) => void }) {
  const groups = primaryOrder(game);
  if (!groups.length) return null;
  const basis = evidenceFor(game, 'placements') ?? evidenceFor(game);
  const hasRanks = groups.some(g => g.kind === 'rank');
  return <section className="elimination-study record-section-anchor" id="primary-elimination-order" tabIndex={-1} aria-labelledby="elimination-heading">
    <h2 id="elimination-heading">Elimination order <EvidenceBadge basis={basis} /></h2>
    <p className="chronology-note">{hasRanks ? 'Higher place numbers come first: they mark earlier eliminations. A placement alone does not establish a death or a time.' : 'This file does not establish an elimination order.'}
      {game.id === 75 && ' The arena was destroyed before a victor could be crowned.'}</p>
    <ol className="elimination-groups">{groups.map(group => <li key={`${group.kind}-${group.low}`} data-band={group.kind}>
      <h3>{bandHeading(group)}</h3>
      <ul>{group.entries.map(({ tribute, placement: p }) => {
        const killer = p?.killedBy && tributeById(game, p.killedBy);
        const rankFields = p?.place != null ? ['place'] : ['placeMin', 'placeMax'];
        const rankEvidence = [...new Set(rankFields.map(f => evidenceFor(p, f, basis)).filter(Boolean))];
        const uncertain = rankFields.some(f => p?.uncertain?.includes(f));
        const rank = placementLabel(p);
        const outcome = group.kind === 'victor' ? null : group.kind === 'survivor' ? null : fateLabel(p);
        const timed = p?.timeOfDeath != null && outcome && outcome !== 'Fate not listed';
        return <li key={tribute.id} data-tribute-id={tribute.id}>
          <div><RecordLink selection={selectionForTribute(tribute)} onOpen={onOpen}>{tribute.name}</RecordLink> <EvidenceBadge basis={evidenceFor(tribute, 'name')} unless={basis} />
            {tribute.uncertain?.includes('name') && <Uncertain />}
            <small>District {tribute.districtId}</small></div>
          <p>{(p?.place != null || p?.placeMin != null) && <>{group.kind !== 'rank' || group.entries.length > 1 ? `${rank} place ` : ''}{rankEvidence.map(b => <EvidenceBadge key={b} basis={b} unless={basis} />)}{uncertain && <Uncertain />}</>}
            {group.kind === 'victor' && <EvidenceBadge basis={evidenceFor(game, 'victorIds')} unless={basis} />}
            {group.kind === 'survivor' && <EvidenceBadge basis={evidenceFor(p, 'causeOfDeath', basis)} unless={basis} />}
            {outcome && <>{outcome} <EvidenceBadge basis={evidenceFor(p, 'causeOfDeath', basis)} unless={basis} />{p?.uncertain?.includes('causeOfDeath') && <Uncertain />}</>}
            {killer && <> · Attributed to <RecordLink selection={selectionForTribute(killer)} onOpen={onOpen}>{killer.name}</RecordLink> <EvidenceBadge basis={evidenceFor(p, 'killedBy', basis)} unless={basis} />{p?.uncertain?.includes('killedBy') && <Uncertain />}</>}
            {timed && <> · Recorded time: {elapsedTime(p.timeOfDeath!)} <EvidenceBadge basis={evidenceFor(p, 'timeOfDeath', basis)} unless={basis} />{p.uncertain?.includes('timeOfDeath') && <Uncertain />}</>}
          </p>
        </li>;
      })}</ul>
    </li>)}</ol>
  </section>;
}
