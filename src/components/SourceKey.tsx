import { EvidenceBadge } from './Badge';
import type { EvidenceKind } from './evidence';
import './source-key.scss';

const entries: Record<EvidenceKind, string> = {
  book: 'The novels establish this detail.',
  film: 'Shown or stated in a released film. The novels may tell it differently.',
  companion: 'From a companion guide or official promotional material.',
  draft: 'From an early screenplay. A draft alone does not establish what happened in the finished film.',
  stage: 'From the stage adaptation.',
  adaptation: 'The archive traces this detail to an adaptation, without a more specific attribution.',
  inference: 'A conclusion drawn from clues rather than an explicit statement.',
  theory: 'A proposed explanation that the story leaves open.',
  'fan-story': 'From a fan-authored version of Panem. Even when it borrows events from the novels, it does not establish book or film canon.',
};

export default function SourceKey() {
  return <details className="evidence-key">
    <summary>What do the source labels mean?</summary>
    <p>A label identifies the source used here. If a character appears in both a novel and a film, a book label does not mean they appear only in the book. A label beside an individual detail applies to that detail.</p>
    <dl>{(Object.keys(entries) as EvidenceKind[]).map(kind => <div key={kind}><dt><EvidenceBadge basis={kind} /></dt><dd>{entries[kind]}</dd></div>)}</dl>
    <p><strong>?</strong> marks a detail the books do not directly confirm. A blank means the archive has no value for that field.</p>
  </details>;
}
