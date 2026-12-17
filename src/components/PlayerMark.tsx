import { markPath, markSeed, type PlayerIdentity } from '../features/character-art/mark';
import '../features/character-art/character-art.scss';

/** Decorative beside an existing record name. One path; no external artwork or extra tab stop. */
export default function PlayerMark({ recordKey }: PlayerIdentity) {
  return <svg className="player-mark" data-art-key={recordKey} aria-hidden="true" focusable="false" width="28" height="28" viewBox="0 0 32 32">
    <path d={markPath(markSeed(recordKey))} stroke="currentColor" fill="none" strokeWidth="1.9" strokeLinejoin="bevel" />
  </svg>;
}
