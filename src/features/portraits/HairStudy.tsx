type Style = 'braid' | 'waves' | 'curls' | 'close-crop' | 'long' | 'straight';
export interface HairProps {
  style: Style; shade: string; light: string; mid: string; fill: string; seed: number; male?: boolean;
}

/** Lower locks are printed behind the shoulders; the front hairline sits on the forehead. */
export function HairBack({style, shade, mid, light, seed, male}: HairProps) {
  if (style === 'close-crop' || style === 'straight') return null;
  const long = style === 'long' || style === 'braid';
  const maleShort = male === true && (style === 'waves' || style === 'curls');
  const shape = maleShort ? 'M59 79Q49 95 54 116Q50 130 61 142Q72 151 90 143L151 146Q168 141 168 128Q180 114 174 94Q181 69 157 52L88 36Z'
    : long ? 'M59 85Q48 116 55 151Q61 178 48 205Q65 211 74 192Q72 206 66 215Q90 209 92 181L149 179Q169 193 165 213Q192 206 183 174Q176 142 176 117Q184 68 153 42L80 41Z'
    : 'M59 79Q49 95 53 118Q47 135 58 150Q51 157 60 167Q70 180 90 167L153 172Q175 164 170 151Q182 140 175 123Q183 82 157 52L88 36Z';
  return <g>
    <path d={shape} fill={shade}/>
    {Array.from({length:16},(_,i)=>{const x=54+i*1.5;const bottom=long?201-i%7:maleShort?139+i%4:161+i%6;const rightBottom=long?193+i%5:maleShort?141+i%5:159+i%7;return <path key={i} d={`M${x+3} 86Q${x-7} 120 ${x+3} 140T${x-2} ${bottom}M${151+i*1.4} 88Q${162+i} 111 ${155+i*1.5} 135T${162+i} ${rightBottom}`} fill="none" stroke={i%3?mid:light} opacity={i%3?.56:.35} strokeWidth={i%3?1.2:.65}/>})}
    {style === 'braid' && <g transform={`translate(${(seed%3)-1} 0)`}>
      {Array.from({length:7},(_,i)=>{const x=162+i*.9,y=133+i*11,s=1-i*.08;return <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
        <path d="M0-8Q16-5 14 7L1 20Q-15 12-12 3Z" fill={shade}/><path d="M-10-1Q2 0 8 9L0 15Q-1 6-10-1Z" fill={mid}/><path d="M13 1Q5 4 0 13M-6 2Q1 6 3 10" stroke={light} strokeWidth=".8" fill="none"/>
      </g>})}<path d="m166 214 8 1-1 4-8-1Z" fill="#b3a179"/><path d="M166 218q2 8-2 15 9-4 9-15Z" fill={shade}/>
    </g>}
  </g>;
}

export function HairFront({style, shade, mid, light, fill, seed, male}: HairProps) {
  const crop=style==='close-crop', curl=style==='curls', soft=style==='waves', swept=style==='straight';
  const shape=crop ? 'M59 94C54 78 52 56 69 39Q82 20 110 19Q139 17 155 33Q174 46 171 73L164 105 158 99Q162 76 150 66L143 53Q129 55 120 49Q98 56 82 52Q69 58 68 78L64 94Z'
    : curl ? male ? 'M59 94Q50 90 52 80Q44 70 51 62Q47 51 58 46Q56 35 68 32Q72 21 84 22Q96 11 108 16Q120 9 131 16Q145 13 151 24Q164 24 165 36Q176 42 171 52Q179 61 171 69Q175 82 164 88L157 96Q155 84 158 75Q153 67 148 63Q138 69 132 58Q123 63 116 54Q107 61 98 53Q88 61 81 56Q76 66 68 66Q71 80 62 88Z'
      : 'M58 104Q48 99 51 89Q42 79 48 70Q43 58 52 53Q48 40 61 35Q64 22 75 24Q83 12 93 16Q106 7 117 15Q128 9 137 17Q153 14 157 26Q171 25 171 39Q183 45 178 56Q186 66 177 75Q181 91 169 96L159 109Q156 94 160 81Q156 70 151 66Q139 73 134 60Q124 65 117 55Q107 63 97 54Q85 63 79 57Q74 69 65 68Q69 85 59 95Z'
    : soft ? male ? 'M60 96Q49 86 53 65Q56 42 73 31Q88 18 110 20Q136 17 155 33Q172 46 169 69L164 96 157 91Q160 78 151 68Q139 67 136 55Q121 65 105 59Q94 68 79 67Q70 72 70 85L64 96Z'
      : 'M57 105Q44 97 51 84Q42 70 52 57Q48 45 61 38Q62 23 81 23Q104 9 125 18Q147 13 159 31Q177 38 173 57Q184 73 173 92L162 110 156 105Q162 89 151 78Q138 75 137 61Q116 67 107 54Q100 67 81 70Q67 73 69 86L62 103Z'
    : swept ? male ? 'M60 95Q50 84 53 63Q56 39 72 29Q84 18 104 20Q116 12 131 18Q149 17 157 30Q172 43 169 66L164 94 158 96Q161 82 153 74Q139 66 137 49Q125 68 101 74Q116 63 119 53Q102 69 82 71Q91 66 97 56Q76 66 69 84L63 97Z'
      : 'M60 99Q49 87 52 63Q55 38 71 28Q82 17 104 20Q115 11 131 18Q149 17 157 30Q173 43 170 67L164 99 157 105Q163 87 154 77Q139 67 137 49Q125 69 99 76Q117 63 119 53Q102 71 80 73Q91 67 97 56Q74 68 68 87L63 101Z'
    : 'M59 101Q48 84 52 62Q56 32 83 22Q98 14 119 18Q148 14 163 38Q178 61 167 92L161 108 156 101Q164 83 151 72Q140 66 133 47Q112 54 97 55Q72 60 67 79L64 98Z';
  const clip=`hair-${seed.toString(16)}`;
  return <g data-face-part="hair">
    <defs><clipPath id={clip}><path d={shape}/></clipPath></defs>
    <path d={shape} fill={fill} stroke={shade} strokeWidth=".85"/>
    <g clipPath={`url(#${clip})`} fill="none">
      {curl ? Array.from({length:55},(_,i)=>{const x=46+(i%11)*12+(i%3)*1.1,y=17+Math.floor(i/11)*13+4*Math.sin(i*2);return <g key={i} transform={`translate(${x} ${y}) rotate(${(i*37+seed)%140-70})`}><path d="M-6 4Q-11-5-3-8Q6-12 8-3Q9 4 3 5Q-2 5 0 0" stroke={mid} strokeWidth="2.25"/><path d="M-7 0Q-8-7 0-8Q5-8 6-5" stroke={light} opacity=".62" strokeWidth="1"/></g>})
        : crop ? Array.from({length:62},(_,i)=>{const x=53+(i*17)%119,y=23+(i*31)%60;return <path key={i} d={`M${x} ${y}q-1-3 3-6m0 4q0-3 2-4`} stroke={i%3?mid:light} strokeWidth=".85" opacity=".6"/>})
        : Array.from({length:26},(_,i)=>{const t=i/25;return <g key={i}>
          <path d={`M${129-t*21} ${18+t*29}C${109-t*35} ${8+t*48} ${54+t*20} ${26+t*43} ${49+t*20} ${83+t*20}Q${51+t*17} ${95+t*9} ${57+t*8} 115`} stroke={i%4?mid:light} strokeWidth={i%4===0?1.25:.75} opacity={i%4===0?.68:.8}/>
          <path d={`M${122+t*13} ${16+t*29}C${155+t*15} ${8+t*54} ${185-t*9} ${59+t*20} ${167-t*9} ${105+t*5}`} stroke={i%3?mid:light} strokeWidth={i%3?1:.68} opacity=".65"/>
        </g>})}
    </g>
    {!crop&&<path d={curl?'M56 69q-7 14 2 23m103-30q11 7 5 19':soft?'M55 60q-8 12-3 19M71 53q-17 14-15 31m103-36q14 11 12 24':'M55 67q-3 14 2 21M131 40q-18 18-37 19m55-7q19 15 15 31'} stroke={mid} strokeWidth="1.1" fill="none"/>}
  </g>;
}
