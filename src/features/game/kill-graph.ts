import type { GameFile, Placement, Tribute } from '../../types/schema';
import { tributeById } from '../archive/derive';

export interface KillEdge {
  killer: Tribute;
  victim: Tribute;
  placement: Placement;
  uncertain: boolean;
}

export function killEdges(game: GameFile): KillEdge[] {
  return game.placements.flatMap((placement) => {
    if (!placement.killedBy) return [];
    const killer = tributeById(game, placement.killedBy);
    const victim = tributeById(game, placement.tributeId);
    return killer && victim
      ? [{ killer, victim, placement, uncertain: placement.uncertain?.includes('killedBy') ?? false }]
      : [];
  });
}
