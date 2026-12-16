import type { CharacterMotif } from '../../data/character-art';

// Original pen drawings on a 120 × 100 proof. Tinted areas receive a second pass of hatch lines.
export function MotifEngraving({ motif, hatch }: { motif: CharacterMotif; hatch: string }) {
  const light = '#e8dbb6', mid = '#bba775', dark = '#344235';
  switch (motif) {
    case 'pin': return <>
      <ellipse cx="59" cy="50" rx="39" ry="39" fill={mid}/><circle cx="59" cy="49" r="34" fill={light}/><circle cx="59" cy="49" r="30.5" strokeDasharray=".8 2.6" />
      <path d="M26 69 48 53Q47 43 55 39L64 32Q71 23 78 34L90 34 79 39Q75 55 59 61L45 60 31 75 35 62Z" fill={dark}/>
      <path d="M39 57Q54 51 61 43Q60 52 46 58M48 56Q58 53 65 45M54 57Q65 52 69 46" stroke={light} strokeWidth="1.2"/><circle cx="74" cy="32.7" r=".9" fill={light} stroke="none"/>
      <path d="M56 61 54 67M62 60 59 66M40 70Q60 65 79 63M36 24Q42 17 51 16M69 83Q79 81 85 75"/>
    </>;
    case 'bread': return <>
      <path d="M11 58Q6 47 15 37Q27 22 51 22Q73 19 82 32Q87 42 70 54Q50 68 21 65Z" fill={mid}/><path d="M13 52Q18 61 33 59Q57 60 79 42Q74 58 46 65Q19 73 11 58Z" fill={hatch}/>
      <path d="M29 32Q26 42 39 43Q32 36 36 29M45 27Q42 36 54 36Q50 31 52 25M59 26Q59 32 66 32" fill={dark}/>
      <path d="M31 70Q27 57 45 48Q63 38 82 38Q106 38 110 52Q115 64 97 73Q76 84 47 81Q36 80 31 70Z" fill={light}/>
      <path d="M31 65Q39 78 60 76Q86 77 110 58Q106 72 91 77Q55 89 36 77Z" fill={hatch}/><path d="M48 50Q43 60 57 61Q51 55 55 47ZM65 45Q60 53 76 57Q68 51 72 43ZM81 42Q78 49 92 52Q86 46 88 42Z" fill={mid}/>
      <path d="m44 66 3 1m5 2 2 1m29-9 2-1m10-4 3-2m-55 29 2 1m10 2 2-1" />
    </>;
    case 'flowers': return <>
      <path d="M38 91Q47 57 37 29M40 89Q66 49 77 18M42 89Q72 65 92 44M39 86Q28 65 23 51"/>
      <path d="M45 77Q53 60 47 52Q40 64 45 77ZM52 67Q72 60 74 51Q57 53 52 67ZM64 48Q63 35 68 30Q73 41 64 48ZM44 73Q39 60 32 60Q31 70 44 73Z" fill={hatch}/>
      {[[36,28,1],[77,19,.72],[93,43,.65],[23,51,.52]].map(([x,y,s]) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
        {[0,45,90,135,180,225,270,315].map(r=><ellipse key={r} cx="0" cy="-7" rx="2.8" ry="6.7" transform={`rotate(${r})`} fill={light}/>)}<circle r="4" fill={mid}/>
      </g>)}<path d="m35 83 10 4m-11-1 9 4" />
    </>;
    case 'song': return <>
      <g transform="rotate(34 59 51)"><path d="M54 9 55 25H64L66 9 63 6H57Z" fill={mid}/><path d="M56 24H63V54H56Z" fill={hatch}/><path d="M55 45Q39 38 38 52Q39 59 35 64Q25 73 34 84Q46 98 65 91Q88 80 77 68Q69 59 72 53Q74 40 63 43L63 53H55Z" fill={light}/><path d="M35 66Q25 85 48 91Q64 96 76 81Q61 93 47 87Q36 83 35 66Z" fill={hatch}/><circle cx="59" cy="60" r="7" fill={dark}/><circle cx="59" cy="60" r="9"/><path d="M49 77H67V80H49Z" fill={mid}/><path d="M57 13V78M60 13V78M62 13V78M52 13H68M53 18H67" strokeWidth=".65"/></g>
      <path d="M14 31Q28 21 43 22M13 35Q24 27 35 26M85 72Q99 70 105 62M89 76Q99 74 106 68" strokeWidth=".9"/>
    </>;
    case 'goat': return <>
      <path d="M17 51 10 41Q17 40 24 46Q38 35 62 40Q74 40 82 23L88 20 96 25 105 38 100 43 91 39 88 48 84 44Q85 57 77 64L75 83H69L70 66 57 66Q43 67 36 63L29 73 25 85H19L21 69 25 59Q18 59 17 51Z" fill={light}/>
      <path d="M28 55Q39 63 54 60Q66 60 80 46L76 63Q58 72 35 62L26 73 22 80 24 65Z" fill={hatch}/><path d="M33 64 35 79 32 83H28L30 71M65 66 63 80 68 81M86 22Q77 13 83 5Q84 14 91 21M91 21Q88 11 94 9Q92 16 95 24M85 25 73 26Q75 33 87 30M89 42 94 51 96 41" fill={mid}/><circle cx="95" cy="28" r="1.3" fill={dark}/><path d="M98 37 101 37M28 45l6-2m4-1 4-1M18 88h14m34-3h13"/>
    </>;
    case 'clock': return <>
      <circle cx="60" cy="50" r="39" fill={mid}/><circle cx="60" cy="50" r="36.3"/><circle cx="60" cy="50" r="32.5" fill={light}/>
      {Array.from({length:48},(_,i)=><path key={i} d={`M60 19.5v${i%4===0?5:2}`} strokeWidth={i%4===0?1.6:.65} transform={`rotate(${i*7.5} 60 50)`}/>)}
      <path d="M60 50 46 37 48 41ZM60 50 78 31 75 37ZM59 48 54 58" fill={dark}/><circle cx="60" cy="50" r="2.7" fill={mid}/><path d="M26 73Q35 88 53 90M71 10Q84 11 92 22"/>
    </>;
    case 'fishhook': return <>
      <path d="M41 4Q33 18 44 23Q51 27 48 33M47 5Q39 17 48 21Q56 26 51 33"/><g transform="rotate(-15 61 57)"><ellipse cx="52" cy="27" rx="5.2" ry="7.3" fill={mid}/><ellipse cx="52" cy="27" rx="2.2" ry="3.9" fill={light}/>
      <path d="M49.5 33 50 67Q51 86 67 85Q83 83 83 61L83 43 73 60 78 57Q80 73 68 78Q56 81 55 65L54 34Z" fill={mid}/><path d="M52 39 53 66Q54 83 68 81Q80 78 81 67"/><path d="M45 33 58 34 58 38 45 37ZM45 38 58 39 57 43 44 42Z" fill={light}/></g><path d="M25 62Q41 61 35 73Q29 86 14 80M18 84Q30 89 36 84" strokeWidth=".8" />
    </>;
    case 'sugar-cube': return <>
      <path d="m28 38 35-16 35 17-36 19Z" fill={light}/><path d="m28 38 34 20-2 32-32-20Z" fill={mid}/><path d="m62 58 36-19-2 32-36 19Z" fill={hatch}/>
      <path d="m32 39 30 16 32-16M64 58l-1 26M30 44l1 22 26 18M48 34l3 1m10-6 2 1m4 4 3 1m-15 5 2 1m13 0 3-1m8-3 2 1m-16 6 2-1m-24 16 3 2m4 7 2 1m-13-15 2 1m15 14 2 2m35-13 2-1" strokeWidth=".8"/><path d="m18 74 2-2 4 2-3 2Zm54 13 3-2 3 2-4 2Z" fill={mid}/>
    </>;
    case 'flag': return <>
      <path d="M21 18Q46 34 62 21Q77 16 98 29L91 39 97 40 88 49 95 52 85 58 93 64Q77 52 63 62Q42 75 23 58Z" fill={light}/><path d="M38 31Q51 40 64 28L59 35Q73 32 77 31L67 42 71 45 62 45 54 53 52 47 41 46 46 40Z" fill={hatch}/><path d="M25 22Q37 30 47 28M24 54Q37 65 53 59M76 26l12 3m-14 4 13 2m-13 7 10 1m-50-3 4 1m-3 5 5 1"/><path d="M31 72Q52 82 74 68L84 73 78 77 86 79 73 81Q49 94 33 85Z" fill={hatch}/>
    </>;
    case 'goose': return <>
      <path d="M16 51 28 54Q40 42 57 45Q71 46 76 36Q80 29 77 23Q72 12 81 9Q90 6 94 16L105 21 92 23Q87 22 88 30Q95 52 82 66Q72 79 51 76Q30 77 24 65L13 61 24 61Z" fill={light}/><path d="M22 59Q36 64 48 57Q61 49 70 51Q67 63 55 69Q41 75 28 65Z" fill={hatch}/><path d="M29 62Q46 66 58 56M35 66Q47 67 58 61M53 76 49 86 38 88 53 89M63 77 64 86 56 89 70 88M83 26Q87 34 84 43M89 18 104 21 93 23Z" fill={mid}/><circle cx="88" cy="16" r="1.1" fill={dark}/>
    </>;
    case 'rose': return <>
      <path d="M37 91Q61 68 66 44M51 77Q31 75 28 61Q46 61 53 72ZM58 64Q68 46 86 49Q80 63 58 64ZM46 82 44 73 49 78" fill={hatch}/><path d="M59 49Q44 46 44 34Q43 25 52 20Q50 14 59 13Q70 7 76 16Q87 14 89 25Q96 33 86 42Q82 53 68 52Z" fill={light}/><path d="M44 32Q51 38 57 36Q52 25 60 20Q66 14 74 19Q82 20 82 26Q78 22 69 22Q60 22 60 29Q60 34 69 37Q79 40 86 32M48 40Q58 47 68 43Q76 41 80 36M54 19Q49 24 51 29M69 25Q61 28 69 32Q73 34 76 30Q77 25 69 25ZM57 48Q63 53 74 49M32 63l15 9m20-15 12-5"/>
    </>;
    case 'dress': return <>
      <path d="M47 15 55 12Q60 23 65 12L74 15 69 32 65 40Q69 62 100 84Q90 84 83 88Q58 98 22 86Q45 62 54 40L52 31Z" fill={light}/><path d="M54 39 65 39 70 54Q61 68 48 78Q57 64 57 46Q47 69 29 85L23 86Q46 59 54 39ZM63 48Q67 74 59 91Q77 83 74 71Q79 79 86 85L96 84Q74 69 63 48Z" fill={hatch}/><path d="m50 17 7 15 11-14M54 34q6 3 13-1M53 38q8 2 13-1M28 83q14 10 30 7m8-1 12-4m-27-21-9 13m36-2 5 6M54 13l-2 7m15-6 3 7"/>
    </>;
  }
}
