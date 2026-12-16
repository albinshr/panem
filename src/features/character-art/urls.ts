/** Namespaced stable IDs, never a display name, back these self-hosted image URLs. */
export function primaryArtUrl(recordKey: string): string {
  const m = /^(person|tribute):([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(recordKey);
  if (!m) throw new Error(`Not a primary character record: ${recordKey}`);
  return `/images/characters/${m[1]}/${m[2]}.svg`;
}
