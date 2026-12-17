import { selectionToPath, type ArchiveSelection } from '../features/archive/selection';
import type { EvidenceBasis, RecordSource } from '../types/schema';

export interface CorrectionDetails {
  selection: ArchiveSelection;
  path?: string;
  recordKind?: string;
  continuity?: string;
  displayedField?: string;
  sourceRevision?: string;
}

export function continuityForBasis(basis?: EvidenceBasis): string | undefined {
  if (!basis) return undefined;
  if (basis === 'book') return 'book canon';
  if (basis === 'inference' || basis === 'theory') return 'inference or theory';
  return 'adaptation material';
}

export function revisionSummary(sources: readonly RecordSource[] | undefined): string | undefined {
  if (!sources?.length) return undefined;
  return sources.map((source) => `${source.title} revision ${source.revisionId}`).join('; ');
}

export function correctionHref(details: CorrectionDetails): string {
  const path = details.path ?? selectionToPath(details.selection);
  const record = `${details.recordKind ?? details.selection.type} ${path}`;
  const params = new URLSearchParams({
    template: 'data-correction.yml',
    title: `[Data]: ${record}`,
    record,
  });
  if (details.continuity) params.set('continuity', details.continuity);
  if (details.displayedField) params.set('displayed-field', details.displayedField);
  if (details.sourceRevision) params.set('source-revision', details.sourceRevision);
  return `https://github.com/albinshr/panem/issues/new?${params}`;
}

export default function CorrectionLink(details: CorrectionDetails) {
  return <a className="correction-link" href={correctionHref(details)} target="_blank" rel="noreferrer">Report a correction</a>;
}
