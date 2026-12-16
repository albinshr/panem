import { castByPerson, CAST_SOURCE, PHOTO_LICENSE } from '../data/cast-references';
import './cast-reference.scss';

/** A casting reference belongs to a person, not to their tribute appearance in a particular Games. */
export default function CastReference({ personId }: { personId: string }) {
  const photo = castByPerson[personId];
  if (!photo) return null;
  return <section className="cast-reference" aria-label="Film casting reference">
    <h2 className="section-title">Film cast</h2>
    <figure>
      <img src={`/cast-references/${photo.image}`} width={photo.width} height={photo.height}
        loading="lazy" decoding="async" alt={`${photo.actor} at the panel microphone`} />
      <figcaption>
        <p><strong>{photo.actor}</strong> played {photo.character} in <a href={CAST_SOURCE}><cite>The Hunger Games</cite> (2012)</a>.</p>
        <p>Out of costume at San Diego Comic-Con, July 2015.</p>
        <p className="cast-reference-credit">Photo by <a href={photo.photographerUrl}>{photo.photographer}</a>. Resized from the <a href={`https://commons.wikimedia.org/wiki/Special:PermanentLink/${photo.commonsRevision}`}>Commons original</a> under <a href={PHOTO_LICENSE.url}>{PHOTO_LICENSE.name}</a>.</p>
      </figcaption>
    </figure>
  </section>;
}
