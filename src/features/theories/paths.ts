import type { TheoryReference } from '../../data/theories/schema';

const REFERENCE_SEGMENTS = { district: 'districts', game: 'games', person: 'people', tribute: 'tributes' } as const;
export function theoryReferencePath(reference: TheoryReference): string {
  return `/${REFERENCE_SEGMENTS[reference.type]}/${reference.id}/`;
}
