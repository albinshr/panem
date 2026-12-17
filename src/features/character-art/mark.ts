export interface PlayerIdentity {
  /** Continuities must not share keys: person:, tribute:, and fan: are distinct. */
  recordKey: string;
  name: string;
  districtId?: string;
  gameId?: number;
}

export function markSeed(key: string): number {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  return (words[0][0] ?? '').toUpperCase() + (words.length > 1 ? words.at(-1)![0].toUpperCase() : '');
}
