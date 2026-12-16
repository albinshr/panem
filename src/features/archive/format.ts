export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function placementLabel(
  placement: { place?: number; placeMin?: number; placeMax?: number; causeOfDeath?: string } | undefined,
): string {
  if (!placement) return 'unplaced';
  if (placement.place !== undefined) return ordinal(placement.place);
  if (placement.placeMin !== undefined && placement.placeMax !== undefined) {
    if (placement.placeMin === placement.placeMax) return ordinal(placement.placeMin);
    return `${ordinal(placement.placeMin)}–${ordinal(placement.placeMax)}`;
  }
  if (/^survived/i.test(placement.causeOfDeath ?? '')) return 'survived';
  return 'unplaced';
}

export function gameLabel(id: number): string {
  return `${ordinal(id)} Hunger Games`;
}
