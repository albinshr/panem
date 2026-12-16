import { castPhotoFor } from '../data/cast-references';
import { faceImageUrl } from '../features/portraits/face';
import type { PlayerIdentity } from '../features/character-art/mark';
import './human-thumbnail.scss';

/** The adjacent text names the player; the face is decorative and never a separate control. */
export default function PlayerMark({ recordKey, name }: PlayerIdentity) {
  const cast = castPhotoFor(recordKey);
  const credit = cast
    ? `Film cast: ${cast.actor} (${name}). Cropped photo by ${cast.photographer}, ${cast.license.name}.`
    : `Artist’s interpretation of ${name}, not an official likeness.`;
  return <img className="player-mark" data-art-key={recordKey} src={faceImageUrl(recordKey)}
    data-crop={cast?.position} width="44" height="44" loading="lazy" decoding="async" alt="" aria-hidden="true" title={credit} />;
}
