import { EvidenceBadge } from './Badge';
import { artForKey, CharacterPlateSvg } from '../features/character-art/CharacterPlateSvg';
import { primaryArtUrl } from '../features/character-art/urls';
import type { PlayerIdentity } from '../features/character-art/mark';
import '../features/character-art/character-art.scss';

export { CharacterPlateSvg };

export default function CharacterIllustration(props: PlayerIdentity) {
  const art = artForKey(props.recordKey);
  const kind = art ? 'illustration' : 'archive-mark';
  const url = primaryArtUrl(props.recordKey);
  const title = `${props.name}: ${art ? `illustration of ${art.label.toLowerCase()}` : 'archive mark'}`;
  return <figure className="character-illustration" data-art-key={props.recordKey} data-art-kind={kind} aria-label={title}>
    {import.meta.env.DEV ? <CharacterPlateSvg {...props} /> : <img className="character-plate-svg" src={url} width="360" height="168" alt={art ? `Engraving: ${art.label.toLowerCase()}` : `Printed archive mark for ${props.name}`} />}
    <figcaption>
      <div className="art-caption-title"><span className="art-credit">{art ? 'Documented motif' : 'Archive mark'}</span>{art && <strong>{art.label}</strong>}</div>
      <p>{art ? art.reason : 'This printed mark identifies the record. It does not depict the person.'}</p>
      <div className="art-links">{art && <><EvidenceBadge basis={art.basis} /><a href={`${art.source.url}?oldid=${art.source.revisionId}`}>Source for the motif</a></>}<a download href={url}>{art ? 'Save illustration' : 'Save archive mark'}</a></div>
    </figcaption>
  </figure>;
}
