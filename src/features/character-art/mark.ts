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

/** A four-branch printer’s mark. Each byte sets a branch’s cuts, span and join. */
export function markPath(seed: number): string {
  const parts = ['M16 2.5V29.5'];
  for (let q = 0; q < 4; q++) {
    const byte = seed >>> (q * 8) & 255;
    const sx = q % 2 ? 1 : -1, sy = q < 2 ? -1 : 1;
    const x = 16 + sx * (7 + ((byte >>> 6) & 3) * 1.25);
    const near = 16 + sy * (2 + ((byte >>> 4) & 3) * 1.25);
    const far = 16 + sy * 12;
    const segments = [
      `M16 ${far}H${x}`, `M${x} ${far}V${near}`,
      `M${x} ${near}L16 ${far}`, `M16 ${near}L${x} ${far}`,
    ];
    if (!(byte & 15)) parts.push(`M16 ${near}H${x}`);
    for (let i = 0; i < segments.length; i++) if (byte & (1 << i)) parts.push(segments[i]);
  }
  return parts.join('');
}
