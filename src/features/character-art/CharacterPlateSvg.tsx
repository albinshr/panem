import { useId } from 'react';
import { SITE_NAME } from '../../config/site';
import { characterArtFor } from '../../data/character-art';
import { EVIDENCE_LABELS } from '../../components/evidence';
import { initials, markPath, markSeed, type PlayerIdentity } from './mark';
import { MotifEngraving } from './MotifEngraving';

export function artForKey(key: string) {
  const primary = /^(?:person|tribute):(.+)$/.exec(key);
  return primary ? characterArtFor(primary[1]) : undefined;
}

function shortLines(name: string) {
  const lines: string[] = [];
  for (const word of name.split(/\s+/)) {
    const last = lines.at(-1);
    if (!last || (last.length + word.length > 20)) lines.push(word);
    else lines[lines.length - 1] = `${last} ${word}`;
  }
  return lines;
}

/** Prints without CSS, scripts, network fonts or art references (also used for downloadable SVGs). */
export function CharacterPlateSvg({ recordKey, name, districtId, gameId }: PlayerIdentity) {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const art = artForKey(recordKey), seed = markSeed(recordKey);
  const ink = '#344235', paper = '#e3d5ac', lines = shortLines(name);
  const number = seed.toString(16).padStart(8, '0').toUpperCase();
  const title = `${name}: ${art ? art.label : 'archive mark'}`;
  return <svg className="character-plate-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label={title} width="360" height="168" viewBox="0 0 360 168" fill="none">
    <title>{title}</title>
    <defs>
      <pattern id={`${id}-cuts`} width="3.6" height="3.6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect width="3.6" height="3.6" fill="#d7c69a"/><path d="M0 0V3.6" stroke="#67705a" strokeWidth="1.05"/></pattern>
      <pattern id={`${id}-grain`} width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7 7 0" stroke="#5c694e" strokeWidth=".42"/><circle cx="4.8" cy="5.4" r=".45" fill="#67705a"/></pattern>
    </defs>
    <rect width="360" height="168" fill={paper}/>
    <rect x="5.5" y="5.5" width="349" height="157" stroke="#748066" strokeWidth=".75"/>
    <path d="M12 22H348M12 145H348M203 27V140" stroke="#758065" strokeWidth=".75"/>
    <g fontFamily="monospace" fill={ink} fontSize="6.5" letterSpacing="1.15"><text x="13" y="16.5">{SITE_NAME} / CHARACTER INDEX</text><text x="346" y="16.5" textAnchor="end">{art ? 'OBJECT STUDY' : 'ARCHIVE MARK'}</text></g>
    <g stroke="#7c8064" strokeWidth=".6"><path d="M15 41V29H28M187 29h7v11M15 126v12h13M182 138h12v-12"/><ellipse cx="105" cy="83.5" rx="78" ry="53.5" strokeDasharray="1 2.3"/><ellipse cx="105" cy="83.5" rx="73" ry="50" fill={`url(#${id}-grain)`} opacity=".53"/></g>
    {art ? <g transform="translate(28 19) scale(1.29)" fill="none" stroke={ink} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round"><MotifEngraving motif={art.motif} hatch={`url(#${id}-cuts)`}/></g>
      : <g transform="translate(105 83)"><path d="M-45 0-2-44H2L45 0 2 44H-2Z" fill={paper} stroke="#768264" strokeWidth="1"/><path d="m0-36 37 36L0 36-37 0Z" stroke="#889173" strokeWidth=".65"/><path transform="translate(-31 -31) scale(1.94)" d={markPath(seed)} stroke={ink} strokeWidth="1.7" strokeLinejoin="bevel"/></g>}
    <g fill={ink}><text x="216" y="39" fontFamily="monospace" fontSize="6.8" letterSpacing="1.2">{art ? 'ENGRAVED MOTIF' : 'REGISTER GLYPH'}</text>
      <text x="214" y="78" fontFamily="Georgia,serif" fontSize="42" letterSpacing="-2">{initials(name)}</text>
      {lines.slice(0,2).map((line,i)=><text key={i} x="216" y={95 + i*11} fontFamily="serif" fontSize="11.2">{line}{i===1 && lines.length>2 ? '…' : ''}</text>)}
      <path d="M216 113H344" stroke="#879077" strokeWidth=".8"/>
      <text x="216" y="126" fontFamily="monospace" fontSize="8.3" letterSpacing=".6">{districtId === 'capitol' ? 'THE CAPITOL' : districtId ? `DISTRICT ${districtId.padStart(2, '0')}` : 'DISTRICT UNKNOWN'}</text>
      {gameId != null && <text x="216" y="137" fontFamily="monospace" fontSize="8.3" letterSpacing=".6">GAMES {gameId}</text>}
      <text x="13" y="157" fontFamily="monospace" fontSize="6.7" letterSpacing=".45">{art ? `${art.label} / ${EVIDENCE_LABELS[art.basis]}` : 'Neutral archive mark'}</text>
      <text x="346" y="157" textAnchor="end" fontFamily="monospace" fontSize="6.7" letterSpacing=".65">INDEX {number}</text>
    </g>
  </svg>;
}
