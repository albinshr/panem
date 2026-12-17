import { portraitNotesForKey } from '../data/portrait-notes';
import { portraitUrl } from '../features/portraits/urls';
import type { PlayerIdentity } from '../features/character-art/mark';
import './character-face.scss';

export default function CharacterFace({ recordKey, name }: PlayerIdentity) {
  const note = portraitNotesForKey(recordKey);
  const artUrl = portraitUrl(recordKey);
  return <div className="character-face" data-art-key={recordKey} data-face-kind="illustration">
    <figure className="illustrated-face">
      <img src={artUrl} width="220" height="260" decoding="async" alt={`Illustrated portrait of ${name}`} />
      <figcaption><strong className="face-name">{name}</strong><span className="face-label">AI interpretation</span>
        {note ? <p>{note.context} {note.filmFill ? `${note.filmFill.context} ` : ''}<a href={`${note.source.url}?oldid=${note.source.revisionId}`}>Source for these details</a>. The drawing is not an official likeness.</p>
          : <p>The archive gives this character an imagined face, not an official likeness.</p>}
        <a className="face-save" href={artUrl} download>Save portrait</a>
      </figcaption>
    </figure>
  </div>;
}
