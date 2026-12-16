import type { EvidenceBasis, Source } from './schema';

const legacyBasis = { canon: 'book', adaptation: 'adaptation', fanon: 'inference', theory: 'theory' } as const satisfies Record<Source, EvidenceBasis>;
export const sourceBasis = (source: Source): EvidenceBasis => legacyBasis[source];
