import { EvidenceBadge } from './Badge';
import { artForKey, CharacterPlateSvg } from '../features/character-art/CharacterPlateSvg';
import { primaryArtUrl } from '../features/character-art/urls';
import type { PlayerIdentity } from '../features/character-art/mark';
import '../features/character-art/character-art.scss';

export { CharacterPlateSvg };

export default function CharacterIllustration(props: PlayerIdentity) {
  const art = artForKey(props.recordKey);
  if (!art) return null;
  const url = primaryArtUrl(props.recordKey);
  const title = `${props.name}: illustration of ${art.label.toLowerCase()}`;
  return <figure className="character-illustration" data-art-key={props.recordKey} data-art-kind="illustration" aria-label={title}>
    {import.meta.env.DEV ? <CharacterPlateSvg {...props} /> : <img className="character-plate-svg" src={url} width="360" height="168" alt={`Engraving: ${art.label.toLowerCase()}`} />}
    <figcaption>
      <div className="art-caption-title"><span className="art-credit">Documented motif</span><strong>{art.label}</strong></div>
      <p>{art.reason}</p>
      <div className="art-links"><EvidenceBadge basis={art.basis} /><a href={`${art.source.url}?oldid=${art.source.revisionId}`}>Source for the motif</a><a download href={url}>Save illustration</a></div>
    </figcaption>
  </figure>;
}
