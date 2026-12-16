import type { EvidenceBasis, Source } from '../types/schema';
import { sourceBasis } from '../types/source-basis';

export type EvidenceKind = EvidenceBasis | 'fan-story';

export const EVIDENCE_LABELS: Record<EvidenceKind, string> = {
  book: 'Book canon',
  film: 'Film canon',
  companion: 'Companion material',
  draft: 'Script draft',
  adaptation: 'Adaptation',
  stage: 'Stage adaptation',
  inference: 'Inference',
  theory: 'Fan theory',
  'fan-story': 'Fan-written',
};

export interface EvidenceRecord {
  source?: Source;
  basis?: EvidenceBasis;
  fieldBasis?: Partial<Record<string, EvidenceBasis>>;
  uncertain?: readonly string[] | boolean;
}

/** Evidence identifies the account used here. Confidence and missing values are separate. */
export function evidenceFor<T extends EvidenceRecord>(record: T | undefined, field?: string, inherited?: EvidenceBasis): EvidenceBasis | undefined {
  if (!record) return undefined;
  if (field !== undefined) {
    const value: unknown = Reflect.get(record, field);
    if (value == null || value === '' || (typeof value === 'string' && /^unknown$/i.test(value)) || (Array.isArray(value) && !value.length)) return undefined;
    const basis = record.fieldBasis?.[field];
    if (basis) return basis;
    const flags = record.uncertain;
    if (flags === true || (Array.isArray(flags) && (flags.includes(field) ||
      ((field === 'placeMin' || field === 'placeMax') && flags.includes('place'))))) return undefined;
  }
  return record.basis ?? (record.source ? sourceBasis(record.source) : inherited);
}
