import type { GameFile, Placement, Tribute } from '../../types/schema';
import type { FanChronicle } from '../../data/fan-chronicle/schema';
import { ordinal } from '../archive/format';

type Kind = 'before' | 'rank' | 'unknown' | 'survivor' | 'victor';
type Seed<T> = { entry: T; name: string; kind: Kind; low?: number; high?: number };
export type OrderGroup<T> = { kind: Kind; low?: number; high?: number; entries: T[] };

// Only disjoint rank intervals establish sequence. A range overlapping another
// interval stays in the same band; alphabetic order within it makes no timing claim.
function groupRows<T>(seeds: Seed<T>[]): OrderGroup<T>[] {
  const byName = (a: Seed<T>, b: Seed<T>) => a.name.localeCompare(b.name, 'en');
  const result: OrderGroup<T>[] = [], bands: { low: number; high: number; members: Seed<T>[] }[] = [];
  const add = (kind: Kind) => {
    const entries = seeds.filter(s => s.kind === kind).sort(byName).map(s => s.entry);
    if (entries.length) result.push({ kind, entries });
  };
  add('before');
  for (const seed of seeds.filter(s => s.kind === 'rank').sort((a, b) => b.high! - a.high! || b.low! - a.low!)) {
    const last = bands.at(-1);
    if (last && seed.high! >= last.low) { last.low = Math.min(last.low, seed.low!); last.members.push(seed); }
    else bands.push({ low: seed.low!, high: seed.high!, members: [seed] });
  }
  for (const { low, high, members } of bands) result.push({ kind: 'rank', low, high, entries: members.sort(byName).map(s => s.entry) });
  add('unknown'); add('survivor'); add('victor');
  return result;
}

export function bandHeading<T>(group: OrderGroup<T>): string {
  switch (group.kind) {
    case 'before': return 'Before the arena · no place listed';
    case 'unknown': return 'Place not listed';
    case 'survivor': return 'Survived the Games';
    case 'victor': return group.entries.length === 1 ? 'Victor' : 'Victors';
    case 'rank': return group.low !== group.high ? `${ordinal(group.low!)}–${ordinal(group.high!)} · order within this range is unknown`
      : `${group.entries.length > 1 ? 'Shared place: ' : ''}${ordinal(group.low!)}`;
  }
}

type PrimaryEntry = { tribute: Tribute; placement?: Placement };
export function primaryOrder(game: GameFile) {
  const placements = new Map(game.placements.map(p => [p.tributeId, p]));
  const groups = groupRows(game.tributes.map((tribute): Seed<PrimaryEntry> => {
    const placement = placements.get(tribute.id);
    const low = placement?.place ?? placement?.placeMin;
    const high = placement?.place ?? placement?.placeMax;
    const cause = placement?.causeOfDeath ?? '';
    const kind: Kind = tribute.personId && game.victorIds.includes(tribute.personId) ? 'victor'
      : /^survived\b/i.test(cause) ? 'survivor'
      : low != null && high != null ? 'rank'
      : /before (?:entering )?the arena|at the reaping/i.test(cause) ? 'before' : 'unknown';
    return { entry: { tribute, placement }, name: tribute.name, kind, low, high };
  }));
  // The reaping precedes the tribute parade; neither is an arena placement.
  const before = groups.find(g => g.kind === 'before');
  before?.entries.sort((a, b) => Number(/at the reaping/i.test(b.placement?.causeOfDeath ?? '')) - Number(/at the reaping/i.test(a.placement?.causeOfDeath ?? '')));
  return groups;
}

export function fanOrder(entry: FanChronicle) {
  return groupRows(entry.roster.map(row => {
    const low = row.placement ?? row.placementRange?.[0];
    const high = row.placement ?? row.placementRange?.[1];
    const kind: Kind = entry.victors.includes(row.name) ? 'victor'
      : low != null && high != null ? 'rank' : 'unknown';
    return { entry: row, name: row.name, kind, low, high };
  }));
}

// Brief event labels for documented fates. Avoid replaying injuries or turning
// a missing cause into a death; the underlying record is linked beside the name.
export function fateLabel(placement?: Placement): string {
  const cause = placement?.causeOfDeath?.trim();
  if (cause && /^survived\b/i.test(cause)) return 'Survived';
  if (!cause || /^(?:unknown|unrecorded|not recorded|fate unclear|missing)\b/i.test(cause)) return placement?.killedBy ? 'Death recorded' : 'Fate not listed';
  if (/volcanic eruption/i.test(cause)) return 'Died in the eruption';
  if (/Cornucopia bloodbath/i.test(cause)) return 'Died in the opening fight';
  if (/Capitol Arena bombing/i.test(cause)) return 'Died in the arena bombing';
  if (/chariot crash/i.test(cause)) return 'Died in the chariot crash';
  if (/at the reaping/i.test(cause)) return 'Died at the reaping';
  if (/before the arena/i.test(cause)) return 'Died before the arena';
  if (/tidal wave/i.test(cause)) return 'Died in the tidal wave';
  if (/tracker jacker/i.test(cause)) return 'Died from tracker jacker stings';
  if (/at the feast/i.test(cause)) return 'Died at the feast';
  if (/mutts?\b/i.test(cause) && !placement?.killedBy) return 'Died following a mutt attack';
  if (/poison fog/i.test(cause)) return 'Died in the fog';
  if (/^poisoned|^ate nightlock/i.test(cause)) return 'Died from poisoning';
  if (/tuberculosis/i.test(cause)) return 'Died from tuberculosis';
  return 'Death recorded';
}

export function elapsedTime(seconds: number): string {
  const units = [[3600, 'h'], [60, 'm'], [1, 's']] as const;
  const parts: string[] = [];
  for (const [size, unit] of units) {
    const n = size === 1 ? seconds : Math.floor(seconds / size);
    if (n) parts.push(`${n}${unit}`);
    seconds %= size;
  }
  return parts.join(' ') || '0s';
}
