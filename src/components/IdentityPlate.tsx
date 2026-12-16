import { useId, type ReactNode } from 'react';
import './dossier.scss';

// Original trade engravings. Coordinates are local to a 64-unit die.
const trades: Record<string, ReactNode> = {
  '1': <path d="M6 23 18 11H46L58 23 32 54ZM6 23H58M18 11 23 23 32 54 42 23 46 11M23 23 32 11 42 23" />,
  '2': <path d="M7 49V28H20V17H44V28H57V49ZM7 39H57M20 28H44M32 17V28M24 28V39M43 28V39M16 39V49M34 39V49M50 39V49" />,
  '3': <><path d="M19 18H46V46H19ZM24 23H41V41H24ZM24 18V10H14M31 18V6M39 18V10H51M24 46V54H13M32 46V58M40 46V54H51M19 25H11V17M19 32H5M19 40H10V47M46 25H54V17M46 32H59M46 40H54V47" /><path d="M28 34V28H36V36H32" /></>,
  '4': <><path d="M7 32Q29 9 47 27L58 20 55 32 59 43 47 37Q28 53 7 32ZM22 23Q30 32 22 41M26 22 33 15 37 22M26 41 34 47 37 39M31 28 39 27M31 32 42 31M31 36 39 35M8 50Q16 45 24 50T40 50T56 50" /><circle cx="17" cy="30" r="1.5" /></>,
  '5': <path d="M30 8H34L47 54M30 8 17 54M22 23H42L32 16ZM17 33H47L32 25ZM21 43 40 33M43 43 24 33M22 41 45 51M42 41 19 51M13 56H51M22 23H12V27M42 23H52V27M17 33H8V37M47 33H56V37" />,
  '6': <><path d="M19 12Q32 6 45 12V41H19ZM22 17H42V29H22ZM32 17V29M23 43 13 55M41 43 51 55M18 49H46M12 56H52" /><circle cx="25" cy="35" r="2"/><circle cx="39" cy="35" r="2"/></>,
  '7': <path d="M32 6 20 23H26L14 37H22L9 49H55L42 37H50L38 23H44ZM29 49V56H36V49M32 14V47M32 25 27 21M32 32 38 26M32 40 24 34M32 45 41 38" />,
  '8': <><path d="M6 37Q25 7 58 26Q38 57 6 37ZM14 35Q32 18 49 28Q32 43 14 35ZM10 41Q28 50 46 42T59 48M24 29 28 37M28 26 33 36M32 25 37 34M37 25 41 32" /></>,
  '9': <path d="M31 58V18M31 22Q22 15 32 4Q41 16 31 22ZM31 33Q16 30 16 17Q29 18 31 33ZM32 29Q46 28 48 14Q35 16 32 29ZM31 44Q17 42 15 29Q29 31 31 44ZM32 41Q46 39 49 26Q36 28 32 41ZM31 55Q17 53 15 41Q28 41 31 55ZM32 53Q46 51 49 38Q36 40 32 53Z" />,
  '10': <path d="M20 25Q8 25 6 12Q14 17 25 16Q32 13 39 16Q50 17 58 12Q56 25 44 25L41 38 39 47Q32 53 25 47L23 38ZM20 26 10 22Q9 34 23 32M44 26 54 22Q55 34 41 32M25 40Q32 36 39 40M24 26 28 28M40 26 36 28M28 43H29M35 43H36" />,
  '11': <path d="M9 53H55M12 47Q24 38 38 43L53 49M11 52Q27 40 50 53M32 40V21M32 31Q16 31 13 16Q29 17 32 31ZM32 24Q31 11 51 8Q49 22 32 24ZM32 36Q37 25 48 25Q45 37 32 36ZM18 21 29 29M37 20 46 13" />,
  '12': <path d="M7 39 17 21 38 13 53 25 58 40 36 51 17 48ZM7 39 26 35 17 21M26 35 38 13 43 31 53 25M26 35 36 51 43 31 58 40M17 48 26 35M19 24 13 34M22 25 17 32M32 34 37 24M33 39 39 29M44 37 47 35M44 42 52 37" />,
  '13': <path d="M8 22 32 10 56 22 32 34ZM8 28 32 40 56 28M8 34 32 46 56 34M8 40 32 52 56 40M17 22 32 15M23 24 38 17M29 26 44 19M35 28 49 21" />,
  capitol: <path d="M6 24 32 10 58 24ZM10 28H54M13 47H51M10 51H54M6 55H58M16 29V46M20 29V46M26 29V46M30 29V46M36 29V46M40 29V46M46 29V46M50 29V46M22 22 32 17 42 22Z" />,
};

function seedFor(key: string) {
  let seed = 2166136261;
  for (const char of key) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return seed >>> 0;
}

function rosette(lobes: number) {
  return Array.from({ length: 181 }, (_, i) => {
    const angle = (i * Math.PI) / 90;
    const r = 43 + 4 * Math.cos(angle * lobes);
    return `${(62 + r * Math.cos(angle)).toFixed(1)},${(62 + r * Math.sin(angle)).toFixed(1)}`;
  }).join(' ');
}

export default function IdentityPlate({ districtId, industry, recordKey, name, industryUncertain, industryEvidence }: {
  districtId: string; industry: string; recordKey: string; name?: string; industryUncertain?: boolean; industryEvidence?: ReactNode;
}) {
  const dieId = useId();
  const seed = seedFor(recordKey);
  const districtCode = districtId === 'capitol' ? 'C' : districtId.padStart(2, '0');
  const words = name?.trim().split(/\s+/) ?? [];
  const initials = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0]?.[0];
  return (
    <figure className="identity-plate" aria-label={`${name ? `${name}, identity plate` : 'District plate'}. Original district engraving: ${industry}.`}>
      <div className="plate-art" aria-hidden="true">
        <svg viewBox="0 0 124 124" className="plate-die" fill="none" stroke="currentColor">
          <defs><polygon id={dieId} points={rosette(8 + seed % 6)} /></defs>
          {[0, 1, 2, 3, 4].map(ring => <use key={ring} href={`#${dieId}`} strokeWidth=".48" transform={`translate(62 62) rotate(${ring * 3}) scale(${1 + ring * .023}) translate(-62 -62)`} />)}
          <circle cx="62" cy="62" r="37.5" strokeWidth="1.2"/><circle cx="62" cy="62" r="34.5" strokeWidth=".55" />
          <g transform="translate(35 35) scale(.84)" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">{trades[districtId]}</g>
        </svg>
        <div className="plate-print"><span>{name ? 'Identity plate' : 'District plate'}</span><strong>{initials?.toUpperCase() ?? districtCode}</strong><small>{districtId === 'capitol' ? 'The Capitol' : `District ${districtCode}`} / {seed.toString(16).slice(-4).toUpperCase()}</small></div>
      </div>
      <figcaption><span>District engraving</span><span>{industry}{industryUncertain ? ' (unconfirmed)' : ''}{industryEvidence}</span></figcaption>
    </figure>
  );
}
