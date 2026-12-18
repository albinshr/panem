import type { RefObject } from 'react';
import type { MapFeatureDetails } from './inspectable-features';

interface Props {
  feature: MapFeatureDetails;
  cardRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

export default function MapFeatureInspector({ feature, cardRef, onClose }: Props) {
  return <aside ref={cardRef} className="feature-inspector" aria-label="Map feature inspector" aria-live="polite">
    <div className="feature-inspector-copy" id="feature-inspector-copy">
      <span className="feature-inspector-type">{feature.typeLabel}</span>
      <h2>{feature.label}</h2>
      <p>{feature.note}</p>
      {feature.relatedDistrictId && <p className="feature-inspector-related">Related district: District {feature.relatedDistrictId}</p>}
    </div>
    <button type="button" className="feature-inspector-close" aria-label="Close map feature inspector" onClick={onClose}>×</button>
  </aside>;
}
