import type { RefObject } from 'react';
import { EvidenceBadge } from '../../components/Badge';
import Uncertain from '../../components/Uncertain';
import { evidenceFor } from '../../components/evidence';
import type { District } from '../../types/schema';

interface Props {
  district: District;
  victorCount: number;
  cardRef: RefObject<HTMLDivElement | null>;
  onOpen: () => void;
  onDismiss: () => void;
  onCancelClose: () => void;
  onScheduleClose: () => void;
}

export default function DistrictPreviewCard({ district, victorCount, cardRef, onOpen, onDismiss, onCancelClose, onScheduleClose }: Props) {
  const basis = evidenceFor(district);
  const uncertain = new Set(district.uncertain ?? []);
  const number = district.id === 'capitol' ? 'C' : district.id;
  const usePlacementNote = !district.region || /^unknown$/i.test(district.region);
  const locationField = usePlacementNote ? 'placementNote' : 'region';
  const location = usePlacementNote ? district.placementNote ?? district.region : district.region;

  return <aside
    ref={cardRef}
    className="district-preview"
    aria-label={`${district.name} preview`}
    onMouseEnter={onCancelClose}
    onMouseLeave={onScheduleClose}
    onFocus={onCancelClose}
    onBlur={(event) => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) onScheduleClose();
    }}
  >
    <span className="district-preview-number" aria-hidden="true">{number}</span>
    <div className="district-preview-copy" id="district-preview-copy">
      <h2>{district.name}</h2>
      <p>{district.industry}{uncertain.has('industry') && <Uncertain />}<EvidenceBadge basis={evidenceFor(district, 'industry')} /></p>
      <p className="district-preview-region">{location}{uncertain.has(locationField) && <Uncertain />}<EvidenceBadge basis={evidenceFor(district, locationField)} unless={basis} /></p>
      <p>{victorCount === 1 ? '1 victor on file' : `${victorCount} victors on file`}</p>
    </div>
    <div className="district-preview-actions">
      <button type="button" className="district-preview-open" onClick={onOpen}>Open record</button>
      <button type="button" className="district-preview-close" aria-label={`Close ${district.name} preview`} onClick={onDismiss}>×</button>
    </div>
  </aside>;
}
