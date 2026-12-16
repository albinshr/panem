import type { Source } from '../types/schema';
import { EVIDENCE_LABELS, type EvidenceKind } from './evidence';
import './evidence.scss';

export function EvidenceBadge({ basis, unless }: { basis?: EvidenceKind; unless?: EvidenceKind }) {
  if (!basis || basis === unless) return null;
  return <span className={`evidence-tag evidence-tag--${basis}`} title="Source for this detail; it may also appear in other versions.">{EVIDENCE_LABELS[basis]}</span>;
}

// Compact source marker for legacy search results and legends that supply their own text.
export default function Badge({ source, basis }: { source: Source; basis?: EvidenceKind }) {
  if (basis) return <EvidenceBadge basis={basis} />;
  return <span className="badge-wrap" title={`${source} source`}>
    <i className={`badge ${source}`} aria-hidden="true" />
    <span className="sr-only">{source} source</span>
  </span>;
}
