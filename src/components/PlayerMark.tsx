import { faceImageUrl } from '../features/portraits/face';
import type { PlayerIdentity } from '../features/character-art/mark';
import './human-thumbnail.scss';

/** The adjacent text names the player; the face is decorative and never a separate control. */
export default function PlayerMark({ recordKey, name }: PlayerIdentity) {
  return <img className="player-mark" data-art-key={recordKey} src={faceImageUrl(recordKey)}
    width="44" height="44" loading="lazy" decoding="async" alt="" aria-hidden="true" title={`${name} · AI interpretation`} />;
}
