import type { FanChronicle } from '../../data/fan-chronicle/schema';

export const ARENA_DISCLAIMER = 'The Daily Arena is a generated what-if. It is separate from fan chronicle continuity and Hunger Games canon.';

export type SponsorGift = 'rope' | 'water' | 'food' | 'medicine' | 'weapon';

export const SPONSOR_GIFTS: readonly { id: SponsorGift; label: string; cost: number; description: string }[] = [
  { id: 'rope', label: 'Rope', cost: 1, description: 'A coil for snares and quick escapes.' },
  { id: 'water', label: 'Water', cost: 1, description: 'Clean water and a filter for dry days.' },
  { id: 'food', label: 'Food', cost: 1, description: 'Dense rations that restore strength.' },
  { id: 'medicine', label: 'Medicine', cost: 2, description: 'A small kit for wound care and infection.' },
  { id: 'weapon', label: 'Weapon', cost: 2, description: 'A simple weapon suited to close fights.' },
];

export interface ArenaEvent {
  id: string;
  day: number;
  phase: 'bloodbath' | 'day' | 'night' | 'finale';
  text: string;
  actorIds: string[];
  deathIds: string[];
  giftUsed?: SponsorGift;
}

export interface ArenaPlacement { id: string; place: number }

export interface ArenaSimulation {
  seed: string;
  year: number;
  arena: string | null;
  chosenTributeId: string;
  gift: SponsorGift;
  winnerId: string;
  winnerName: string;
  chosenPlacement: number;
  writtenVictorIds: string[];
  writtenVictorNames: string[];
  writtenVictorMatched: boolean;
  events: ArenaEvent[];
  placements: ArenaPlacement[];
}

type Competitor = { id: string; name: string; weight: number };
type Random = () => number;

const MINIMUM_ROSTER_SIZE = 8;

const GIFT_EFFECTS: Record<SponsorGift, {
  boost: number;
  arrival: (name: string) => string;
  rescueChance?: number;
  rescue?: (name: string, threat: string) => string;
}> = {
  rope: {
    boost: 0.1,
    rescueChance: 0.2,
    arrival: name => `${name} receives a sponsor coil of rope and rigs a simple snare.`,
    rescue: (name, threat) => `${name} springs the rope snare and slips away from ${threat}.`,
  },
  water: {
    boost: 0.16,
    arrival: name => `${name} receives clean water and drinks in cover.`,
  },
  food: {
    boost: 0.14,
    arrival: name => `${name} receives dense rations and eats before moving on.`,
  },
  medicine: {
    boost: 0.12,
    rescueChance: 0.65,
    arrival: name => `${name} receives a small medicine kit and treats the worst of the damage.`,
    rescue: (name, threat) => `${name} uses the medicine to stay standing after ${threat}'s attack.`,
  },
  weapon: {
    boost: 0.3,
    arrival: name => `${name} receives a sponsor weapon and keeps it close.`,
  },
};

const BLOODBATH_CHAOS: readonly ((victim: Competitor) => string)[] = [
  victim => `${victim.name} goes down in the opening scramble.`,
  victim => `${victim.name} is trampled before reaching cover.`,
  victim => `${victim.name} grabs an empty pack and pays for the mistake.`,
  victim => `${victim.name} mistimes the first sprint and never gets back up.`,
];

const BLOODBATH_ATTACKS: readonly ((killer: Competitor, victim: Competitor) => string)[] = [
  (killer, victim) => `${killer.name} beats ${victim.name} to a weapon and finishes the exchange.`,
  (killer, victim) => `${killer.name} cuts ${victim.name} down beside the supply pile.`,
  (killer, victim) => `${killer.name} drives ${victim.name} into the crush at the center.`,
  (killer, victim) => `${killer.name} catches ${victim.name} before the first cover.`,
];

const DAY_HAZARDS: readonly ((victim: Competitor) => string)[] = [
  victim => `${victim.name} drinks from the wrong pool and fades before dusk.`,
  victim => `${victim.name} steps on a hidden wire.`,
  victim => `${victim.name} loses footing on slick ground.`,
  victim => `${victim.name} is overcome by heat with no shade left.`,
  victim => `${victim.name} disturbs a venomous nest.`,
];

const DAY_ATTACKS: readonly ((killer: Competitor, victim: Competitor) => string)[] = [
  (killer, victim) => `${killer.name} ambushes ${victim.name} in the brush.`,
  (killer, victim) => `${killer.name} follows ${victim.name}'s trail and strikes first.`,
  (killer, victim) => `${killer.name} wins a short fight with ${victim.name}.`,
  (killer, victim) => `${killer.name} drives ${victim.name} from cover and finishes the chase.`,
];

const NIGHT_HAZARDS: readonly ((victim: Competitor) => string)[] = [
  victim => `${victim.name} falls from a narrow ledge in the dark.`,
  victim => `${victim.name} eats spoiled food and weakens overnight.`,
  victim => `${victim.name} is bitten by something small and venomous.`,
  victim => `${victim.name} never wakes from a fever.`,
];

const NIGHT_ATTACKS: readonly ((killer: Competitor, victim: Competitor) => string)[] = [
  (killer, victim) => `${killer.name} finds ${victim.name}'s camp; only one of them leaves.`,
  (killer, victim) => `${killer.name} hears ${victim.name} move and strikes first in the dark.`,
  (killer, victim) => `${killer.name} corners ${victim.name} beside the water.`,
  (killer, victim) => `${killer.name} kills ${victim.name} in a quiet night attack.`,
];

const FINALE_ATTACKS: readonly ((killer: Competitor, victim: Competitor) => string)[] = [
  (killer, victim) => `${killer.name} outlasts ${victim.name} in the final exchange.`,
  (killer, victim) => `${killer.name} takes the last opening, and ${victim.name} falls.`,
  (killer, victim) => `${victim.name} reaches for a weapon too late; ${killer.name} wins.`,
];

function hash32(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 2246822507);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 3266489909);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

function mulberry32(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)]!;
}

function weightedPick<T>(items: readonly T[], weight: (item: T) => number, random: Random): T {
  let total = 0;
  for (const item of items) total += Math.max(0.0001, weight(item));
  let mark = random() * total;
  for (const item of items) {
    mark -= Math.max(0.0001, weight(item));
    if (mark <= 0) return item;
  }
  return items[items.length - 1]!;
}

function pickVictim(alive: Competitor[], random: Random, excludedId?: string): Competitor {
  const candidates = excludedId ? alive.filter(c => c.id !== excludedId) : alive;
  return weightedPick(candidates, c => 1 / c.weight, random);
}

function pickKiller(alive: Competitor[], victim: Competitor, random: Random): Competitor {
  return weightedPick(alive.filter(c => c.id !== victim.id), c => c.weight, random);
}

function removeCompetitor(alive: Competitor[], victim: Competitor) {
  alive.splice(alive.indexOf(victim), 1);
}

function bloodbathText(killer: Competitor | undefined, victim: Competitor, random: Random): string {
  return killer ? pick(BLOODBATH_ATTACKS, random)(killer, victim) : pick(BLOODBATH_CHAOS, random)(victim);
}

function fatalText(phase: 'day' | 'night', killer: Competitor | undefined, victim: Competitor, random: Random): string {
  if (!killer) return pick(phase === 'day' ? DAY_HAZARDS : NIGHT_HAZARDS, random)(victim);
  return pick(phase === 'day' ? DAY_ATTACKS : NIGHT_ATTACKS, random)(killer, victim);
}

function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

function isSponsorGift(value: string): value is SponsorGift {
  return SPONSOR_GIFTS.some(gift => gift.id === value);
}

export function canSimulateFanEdition(entry: FanChronicle): boolean {
  return entry.coverage === 'edition'
    && Array.isArray(entry.roster)
    && entry.roster.length >= MINIMUM_ROSTER_SIZE
    && new Set(entry.roster.map(tribute => tribute.id)).size === entry.roster.length;
}

export function dailyArenaEdition(dateKey: string, years: number[]): number {
  if (!years.length) throw new Error('dailyArenaEdition cannot choose from an empty years array');
  const editions = [...new Set(years)].sort((a, b) => a - b);
  return editions[hash32(`daily-edition\u001f${dateKey}`) % editions.length]!;
}

export function simulateArena(entry: FanChronicle, options: { dateKey: string; chosenTributeId: string; gift: SponsorGift }): ArenaSimulation {
  if (!canSimulateFanEdition(entry)) {
    throw new Error(`Fan Games ${entry.year} cannot be simulated: a full edition with at least ${MINIMUM_ROSTER_SIZE} unique roster tributes is required`);
  }
  const chosen = entry.roster.find(tribute => tribute.id === options.chosenTributeId);
  if (!chosen) throw new Error(`Unknown chosen tribute ID "${options.chosenTributeId}" for fan Games ${entry.year}`);
  if (!isSponsorGift(options.gift)) throw new Error(`Unknown sponsor gift "${options.gift}"`);

  const seedMaterial = ['daily-arena', options.dateKey, entry.year, options.chosenTributeId, options.gift].join('\u001f');
  const seedNumber = hash32(seedMaterial);
  const seed = seedNumber.toString(16).padStart(8, '0');
  const random = mulberry32(seedNumber);
  const victorKeys = new Set(entry.victors.map(nameKey));
  const span = Math.max(1, entry.roster.length - 1);
  const competitors = entry.roster.map(tribute => {
    let weight = 0.78 + random() * 0.55;
    if (victorKeys.has(nameKey(tribute.name))) {
      weight += 0.08;
    } else {
      const ranged = tribute.placementRange ? (tribute.placementRange[0] + tribute.placementRange[1]) / 2 : null;
      const rank = tribute.placement ?? ranged;
      if (rank !== null) weight += 0.05 * (1 - (Math.min(rank, entry.roster.length) - 1) / span);
    }
    if (tribute.age !== null) {
      if (tribute.age <= 12) weight -= 0.05;
      else if (tribute.age <= 18) weight += 0.03;
      else if (tribute.age >= 60) weight -= 0.04;
    }
    return { id: tribute.id, name: tribute.name, weight: Math.max(0.2, weight) };
  });

  const alive = [...competitors];
  const eliminationOrder: string[] = [];
  const events: ArenaEvent[] = [];
  const addEvent = (day: number, phase: ArenaEvent['phase'], text: string, actorIds: string[], deathIds: string[], giftUsed?: SponsorGift) => {
    const event: ArenaEvent = { id: `e${events.length + 1}`, day, phase, text, actorIds, deathIds };
    if (giftUsed) event.giftUsed = giftUsed;
    events.push(event);
  };
  const kill = (victim: Competitor) => {
    removeCompetitor(alive, victim);
    eliminationOrder.push(victim.id);
  };

  const openingCount = Math.min(alive.length - 2, Math.max(1, Math.floor(alive.length * (0.18 + random() * 0.12))));
  for (let count = 0; count < openingCount; count++) {
    const victim = pickVictim(alive, random, chosen.id);
    const killer = random() < 0.68 ? pickKiller(alive, victim, random) : undefined;
    const text = bloodbathText(killer, victim, random);
    kill(victim);
    addEvent(1, 'bloodbath', text, killer ? [killer.id, victim.id] : [victim.id], [victim.id]);
  }

  const chosenCompetitor = competitors.find(tribute => tribute.id === chosen.id)!;
  const effect = GIFT_EFFECTS[options.gift];
  chosenCompetitor.weight *= 1 + effect.boost;
  let rescues = effect.rescue ? 1 : 0;
  addEvent(1, 'day', effect.arrival(chosenCompetitor.name), [chosenCompetitor.id], [], options.gift);

  let day = 1;
  let phase: 'day' | 'night' = 'day';
  while (alive.length > 2) {
    const victim = pickVictim(alive, random);
    const threat = pickKiller(alive, victim, random);
    if (victim.id === chosen.id && rescues > 0 && effect.rescue && alive.length > 3 && random() < (effect.rescueChance ?? 0)) {
      rescues--;
      addEvent(day, phase, effect.rescue(victim.name, threat.name), [victim.id, threat.id], [], options.gift);
    } else {
      const killer = random() < (phase === 'day' ? 0.66 : 0.72) ? threat : undefined;
      const text = fatalText(phase, killer, victim, random);
      kill(victim);
      addEvent(day, phase, text, killer ? [killer.id, victim.id] : [victim.id], [victim.id]);
    }
    if (phase === 'day') phase = 'night';
    else {
      phase = 'day';
      day++;
    }
  }

  const finalVictim = pickVictim(alive, random);
  const winner = alive.find(tribute => tribute.id !== finalVictim.id)!;
  kill(finalVictim);
  addEvent(day, 'finale', pick(FINALE_ATTACKS, random)(winner, finalVictim), [winner.id, finalVictim.id], [finalVictim.id]);

  const rankedIds = [winner.id, ...[...eliminationOrder].reverse()];
  const placements = rankedIds.map((id, index) => ({ id, place: index + 1 }));
  const rosterIdsByName = new Map<string, string>();
  for (const tribute of entry.roster) {
    const key = nameKey(tribute.name);
    if (!rosterIdsByName.has(key)) rosterIdsByName.set(key, tribute.id);
  }
  const writtenVictorNames = [...entry.victors];
  const writtenVictorIds = writtenVictorNames.flatMap(name => {
    const id = rosterIdsByName.get(nameKey(name));
    return id ? [id] : [];
  });

  return {
    seed,
    year: entry.year,
    arena: entry.arena,
    chosenTributeId: chosen.id,
    gift: options.gift,
    winnerId: winner.id,
    winnerName: winner.name,
    chosenPlacement: placements.find(placement => placement.id === chosen.id)!.place,
    writtenVictorIds,
    writtenVictorNames,
    writtenVictorMatched: writtenVictorIds.includes(winner.id),
    events,
    placements,
  };
}
