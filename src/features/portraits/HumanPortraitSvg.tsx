import { portraitNotesForKey } from '../../data/portrait-notes';
import { markSeed, type PlayerIdentity } from '../character-art/mark';
import { HairBack, HairFront, type HairProps } from './HairStudy';

export type PortraitProps = PlayerIdentity & { age?: number };
const complexions = {
  fair: ['#f2dbb9','#dfb79a','#bf907b','#946b5c','#634c42'],
  ashen: ['#ded8ca','#c5bcab','#a29685','#756c60','#514b43'],
  olive: ['#e6cda0','#c7a77e','#a78364','#80634d','#54463b'],
  tan: ['#eac69a','#c99a70','#ad7d5d','#865e48','#5c4236'],
  dark: ['#c59b77','#a47758','#835b47','#634536','#47332c'],
} as const;
const hairColors = {
  dark: ['#292721','#3b372e','#5a5142'], blond: ['#88765e','#b39c76','#dfc899'],
  bronze: ['#584635','#876044','#b18c64'], gray: ['#67665c','#96968a','#c3c2ac'],
  white: ['#8f8c7e','#bebaa5','#e3dec4'],
} as const;
const irisColors = {gray:'#626a63',green:'#606e55',brown:'#564230',blue:'#637b79'};

function Eye({x,y,w,aperture,tilt,brow,iris,side,gaze,prefix,skin,ink,browInk,browScale,ageLines}: {
  x:number;y:number;w:number;aperture:number;tilt:number;brow:number;iris:string;side:number;gaze:number;prefix:string;skin:readonly string[];ink:string;browInk:string;browScale:number;ageLines:number;
}) {
  const eye=`M${-w} 1.1Q-3 ${-aperture-2} 2 ${-aperture}Q${w*.63} ${-aperture+.5} ${w} 0Q${w*.64} ${aperture*.72} 0 ${aperture*.71}Q${-w*.63} ${aperture*.8} ${-w} 1.1Z`;
  return <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
    <defs><clipPath id={prefix+'-lid'}><path d={eye}/></clipPath></defs>
    <path d={`M${-w-3} 3Q${-w-8} -14 0 -16Q${w} -18 ${w+5} -6L${w+2} 4Q1 -7 ${-w-3} 3Z`} fill={skin[3]} opacity=".19"/>
    <path d={`M${-w-1} -.8Q-3 ${-aperture-6.8} ${w+1} -2.8`} stroke={skin[4]} strokeWidth="1.05" opacity=".64" fill="none"/>
    <path d={`M${-w+.6} -1Q-3 ${-aperture-5.2} ${w-1} -2.5`} stroke={skin[0]} strokeWidth="1.2" opacity=".75" fill="none"/>
    <path d={eye} fill={skin[0]}/>
    <g clipPath={`url(#${prefix}-lid)`}><circle cx={gaze} cy="-.3" r={aperture+1} fill={ink}/><circle cx={gaze} cy="-.3" r={aperture+.2} fill={iris}/><circle cx={gaze} cy="-.5" r={aperture*.55} fill="#242824"/>
      <path d={`M${-w} 0Q0 ${-aperture-.8} ${w} -.3`} stroke="#443c31" opacity=".38" strokeWidth="2.2" fill="none"/><circle cx={gaze-1.15} cy="-1.9" r=".85" fill="#faecd2"/>
    </g>
    <path d={`M${-w-.8} 1Q-3 ${-aperture-2} 2 ${-aperture-.2}Q${w*.7} ${-aperture+.5} ${w+.7} .3`} stroke={ink} strokeWidth="1.35" fill="none"/>
    <path d={`M${-w+1} 2Q-2 ${aperture+1.2} ${w-.5} .8`} fill="none" stroke={skin[3]} strokeWidth=".7"/><path d={`M${-w*.72} 4Q1 ${aperture+3.5} ${w*.68} 3.5`} fill="none" stroke={skin[0]} strokeWidth="1.3" opacity=".77"/>
    <g transform={`translate(0 ${brow}) scale(${side} ${browScale})`}><path d={`M${-w-1} -9Q-5 -15 2 -14.9Q${w*.8} -15 ${w+3} -10.9Q${w-1} -11.5 3 -11.2Q-4 -11.5 ${-w} -7.7Z`} fill={browInk} opacity=".81"/>
      {Array.from({length:7},(_,i)=><path key={i} d={`M${-w+i*w*.23} ${-9.3-Math.sin(i/7*2)*3}l2.7 -2.5`} fill="none" stroke={browInk} strokeWidth=".55" opacity=".65"/>)}
    </g>
    {ageLines>0&&<path d={`M${-w} 5Q-3 13 ${w} 6M${w+1} 2l5 2M${w} 4l5 4`} stroke={skin[3]} strokeWidth={ageLines>1?'.75':'.65'} opacity={ageLines>1?'.65':'.56'} fill="none"/>}
  </g>;
}

/** A pencil-and-wash study, drawn in local coordinates. No photographs or cast likenesses. */
export function HumanPortraitSvg({recordKey,name,age}: PortraitProps) {
  const seed=markSeed(recordKey), note=portraitNotesForKey(recordKey), id=`face-${seed.toString(16)}`;
  let state=seed;
  const u=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const range=(a:number,b:number)=>+(a+(b-a)*u()).toFixed(2);
  const pick=<T,>(arr:readonly T[]):T=>arr[Math.floor(u()*arr.length)];
  const stage=note?.lifeStage ?? (age!=null ? age<=13?'child':age<=19?'teen':age>=65?'older-adult':age>=45?'middle-aged':'adult' : 'adult');
  const child=stage==='child', young=stage==='teen', middle=stage==='middle-aged', older=stage==='older-adult', ageLines=older?2:middle?1:0;
  const male=note?.genderPresentation==='male', slight=note?.build==='slight', broad=note?.build==='broad', athletic=note?.build==='athletic';
  const filmFill=note?.filmFill?.traits, skinTone=note?.skinTone??filmFill?.skinTone??pick(['olive','fair','tan','dark'] as const), skin=complexions[skinTone];
  const [hair,midHair,lightHair]=hairColors[note?.hairTone??pick(['dark','dark','bronze','blond'] as const)];
  const style=note?.hairStyle??filmFill?.hairStyle??pick(male?['close-crop','straight','waves'] as const:note?.hairVolume==='thick'?['curls','waves','long','braid'] as const:['straight','close-crop','curls','waves','long','braid'] as const);
  const iris=irisColors[note?.eyeTone??pick(['gray','green','brown','blue'] as const)];
  const width=child?range(1.03,1.13):slight?range(.84,1.02):broad?range(.98,1.18):athletic?range(.94,1.14):range(.86,1.13), height=child?range(.98,1.02):young?range(.94,.99):middle?range(.99,1.08):range(.96,1.06), jaw=child?range(-10,-3):male?range(2,10):range(-8,2), chin=child?range(157,162):middle?range(169,177):range(166,177), gaze=range(-1.5,1.4), eyeSpacing=range(-2.4,2.4),eyeY=range(98,103)+(child?4:0), eyeWidth=range(9.5,12.3)+(child?1.7:0), eyeOpen=range(2.7,4)+(child?.9:0), tilt=range(-3,3), brow=range(-1.4,1.8);
  const noseWidth=male?range(.92,1.23):range(.78,1.1), noseHeight=child?.78:range(.91,1.11), lipWidth=child?range(.74,.98):range(.79,1.18), lipHeight=note?.lipShape==='full'?range(1.15,1.42):male?range(.52,.82):range(.84,1.16), expression=range(-1.8,1.8), faceTilt=range(-4,4), mirror=u()<.44, coat=pick(['#444f43','#545244','#575b55','#655943']), n=range(-3,2);
  const face=`M60 89C55 55 75 29 110 29C143 26 165 49 164 85Q166 103 159 121Q${157+jaw} 143 ${139+jaw} 156Q125 ${chin-3} 114 ${chin}Q102 ${chin+4} 92 ${chin-3}Q${74-jaw} 154 ${66-jaw*.4} 139Q58 121 60 105Z`;
  const url=(suffix:string)=>`url(#${id}-${suffix})`;
  const hairProps:HairProps={style,shade:hair,mid:midHair,light:lightHair,fill:url('hair'),seed,male};
  const headTransform=`translate(110 101) rotate(${faceTilt}) scale(${mirror?-width:width} ${height}) translate(-110 -101)`;
  const neckWidth=child?0.78:slight?range(.78,.94):broad?range(1.05,1.23):athletic?range(.98,1.16):range(.92,1.12), silhouette=`M3 265Q4 221 26 211L71 187 87 177Q94 172 94 150L132 148Q132 169 139 180L168 196Q200 207 211 223L225 265Z`;
  return <svg xmlns="http://www.w3.org/2000/svg" width="220" height="260" viewBox="0 0 220 260" aria-label={`Illustrated portrait of ${name}`} role="img" data-face-key={recordKey}>
    <title>{`${name}: AI interpretation`}</title>
    <defs>
      <radialGradient id={id+'-back'} cx="37%" cy="38%" r="82%"><stop stopColor="#eadfbe"/><stop offset=".62" stopColor="#d2c298"/><stop offset="1" stopColor="#777756"/></radialGradient>
      <radialGradient id={id+'-skin'} cx="36%" cy="34%" r="76%"><stop stopColor={skin[0]}/><stop offset=".48" stopColor={skin[1]}/><stop offset=".78" stopColor={skin[2]}/><stop offset="1" stopColor={skin[3]}/></radialGradient>
      <linearGradient id={id+'-neck'} x2=".82" y2=".8" gradientUnits="objectBoundingBox"><stop stopColor={skin[4]}/><stop offset=".33" stopColor={skin[3]}/><stop offset=".70" stopColor={skin[1]}/><stop offset="1" stopColor={skin[2]}/></linearGradient>
      <linearGradient id={id+'-hair'} x2=".92" y2=".73"><stop stopColor={hair}/><stop offset=".30" stopColor={midHair}/><stop offset=".50" stopColor={hair}/><stop offset=".68" stopColor={midHair}/><stop offset="1" stopColor={hair}/></linearGradient>
      <linearGradient id={id+'-shirt'} x2=".85" y2=".65"><stop stopColor="#91917e"/><stop offset=".45" stopColor={coat}/><stop offset="1" stopColor="#29372e"/></linearGradient>
      <radialGradient id={id+'-blush'}><stop stopColor="#a65f4c" stopOpacity={skinTone==='ashen'?'.16':'.42'}/><stop offset="1" stopColor="#a65f4c" stopOpacity="0"/></radialGradient>
      <radialGradient id={id+'-glow'}><stop stopColor={skin[0]} stopOpacity=".88"/><stop offset="1" stopColor={skin[0]} stopOpacity="0"/></radialGradient>
      <linearGradient id={id+'-turn'}><stop stopColor={skin[3]} stopOpacity="0"/><stop offset=".57" stopColor={skin[3]} stopOpacity=".3"/><stop offset="1" stopColor={skin[4]} stopOpacity=".73"/></linearGradient>
      <linearGradient id={id+'-nose'}><stop stopColor={skin[2]}/><stop offset=".29" stopColor={skin[0]}/><stop offset=".64" stopColor={skin[1]}/><stop offset="1" stopColor={skin[3]}/></linearGradient>
      <linearGradient id={id+'-feather'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="black"/><stop offset=".30" stopColor="#bbb"/><stop offset=".62" stopColor="white"/></linearGradient>
      <mask id={id+'-blend-nose'} x="-18" y="-10" width="36" height="53" maskUnits="userSpaceOnUse"><rect x="-18" y="-10" width="36" height="53" fill={url('feather')}/></mask>
      <linearGradient id={id+'-lowerlip'} x2="0" y2="1"><stop stopColor="#975f54"/><stop offset=".52" stopColor={skin[1]}/><stop offset="1" stopColor={skin[3]}/></linearGradient>
      <pattern id={id+'-etch'} width="3.1" height="3.1" patternUnits="userSpaceOnUse" patternTransform="rotate(33)"><path d="M0 0V3.1" stroke="#473f34" strokeWidth=".6"/></pattern>
      <pattern id={id+'-paper'} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1" r=".4" fill="#402f25"/><path d="m3 4 .65-.3" stroke="#fff2d8" strokeWidth=".48"/></pattern>
      <clipPath id={id+'-face'}><path d={face}/></clipPath>
    </defs>
    <rect width="220" height="260" fill="#151a15"/><rect x="7" y="7" width="206" height="246" fill={url('back')}/>
    <path d="M0 32Q48 4 97 0H0ZM220 18Q175 103 193 189L220 213Z" fill={url('etch')} opacity=".22"/>
    <g transform={headTransform}><HairBack {...hairProps}/></g>
    <path d={silhouette} fill={url('shirt')} stroke="#485143" strokeWidth="1"/>
    <g transform={`translate(111 0) scale(${neckWidth} 1) translate(-111 0)`}>
      <path d="M89 153Q95 175 85 183L73 193Q83 217 112 221Q142 209 151 189L136 180Q129 165 134 147Z" fill={url('neck')}/>
      <path d="M89 153Q110 168 134 147L133 168Q117 186 94 187L87 183Q94 172 89 153Z" fill={skin[4]} opacity=".35"/>
      <path d="M100 178Q99 194 111 210M134 171Q126 187 122 200" stroke={skin[2]} strokeWidth="1.6" opacity=".72" fill="none"/>
    </g>
    <path d="M73 184Q84 205 112 218Q140 202 149 184L158 192Q145 216 112 229Q83 219 64 193Z" fill={coat} stroke="#303c33" strokeWidth="1.4"/>
    <path d="M69 193Q87 216 111 224Q140 211 153 191M17 247Q32 225 54 217M153 202Q173 206 188 222" fill="none" stroke="#a6a18c" strokeWidth="1.2" opacity=".64"/>
    <path d="M6 260Q19 234 45 222Q26 243 24 260ZM112 228Q119 241 116 260H104Q108 242 112 228ZM147 208Q176 220 185 255L200 260Q189 221 159 201Z" fill={url('etch')} opacity=".72"/>
    <g transform={headTransform}>
      <g fill={url('skin')} stroke={skin[3]} strokeWidth="1.1"><path d="M62 93Q55 85 53 94Q53 112 62 122Q66 125 68 117Z"/><path d="M158 94Q170 82 173 94Q176 104 166 119Q158 128 155 115Z"/></g>
      <path d="M161 98Q169 87 170 96Q171 103 166 108Q168 102 162 104L159 113M56 94Q55 101 62 111" fill="none" stroke={skin[3]} strokeWidth="2"/>
      <path data-face-contour="true" d={face} fill={url('skin')} stroke={skin[3]} strokeWidth="1.25"/>
      <g data-face-part="head" clipPath={url('face')}>
        <path d="M59 76Q69 68 80 69Q71 81 70 92Q61 100 68 110Q64 125 72 139Q78 151 90 161Q64 153 60 123Z" fill={skin[3]} opacity=".29"/>
        <path d="M137 49Q146 69 134 84Q121 95 129 111Q145 115 134 129Q118 146 126 160Q141 161 131 174L165 157 174 56Z" fill={url('turn')}/>
        <path d="M149 110Q138 122 127 127Q121 132 119 141Q139 130 146 128Q160 119 158 111Z" fill={skin[3]} opacity=".22"/>
        <path d="M152 122Q146 144 136 153Q125 162 117 165Q105 171 89 161L96 179 142 175 164 135Z" fill={url('etch')} opacity=".25"/>
        <ellipse cx="85" cy="116" rx="17" ry="11" fill={url('blush')}/><ellipse cx="138" cy="117" rx="21" ry="12" fill={url('blush')}/>
        <ellipse cx="82" cy="111" rx="11" ry="4.8" fill={url('glow')}/><ellipse cx="136" cy="111" rx="15" ry="5.3" fill={url('glow')}/>
        <ellipse cx="97" cy="73" rx="29" ry="18" fill={url('glow')}/><ellipse cx="105" cy={chin-12} rx="15" ry="6.2" fill={url('glow')}/>
        <path d="M63 75Q77 62 97 61Q79 61 73 80L65 95Z" fill={skin[4]} opacity=".12"/>
        <path d={`M70 ${eyeY+8}Q80 ${eyeY+16} 91 ${eyeY+9}M120 ${eyeY+8}Q135 ${eyeY+17} 147 ${eyeY+5}`} stroke={skin[3]} opacity={ageLines?'.36':'.25'} strokeWidth={older?'2.1':middle?'1.85':'1.25'} fill="none"/>
        {ageLines>0&&<g fill="none" stroke={skin[3]} opacity={older?0.65:0.52} strokeWidth={older?'.8':'.72'}><path d="M77 67Q91 61 110 65T137 65M78 73Q89 69 108 71T133 70M72 121Q76 126 85 127M147 124Q138 131 132 131M91 130Q84 136 84 148M119 129Q133 136 132 148M127 157Q121 164 117 165M91 155Q94 161 99 162"/></g>}
        <g data-face-part="eyes">
          <Eye x={84-eyeSpacing} y={eyeY} w={eyeWidth*.92} aperture={eyeOpen} tilt={tilt+.5} brow={brow} iris={iris} side={-1} gaze={gaze+.8} prefix={id+'-far'} skin={skin} ink={hairColors.dark[0]} browInk={hair} browScale={male?1.16:child?.82:1} ageLines={ageLines}/>
          <Eye x={129+eyeSpacing} y={eyeY-.9} w={eyeWidth*1.06} aperture={eyeOpen+range(-.35,.36)} tilt={tilt-2} brow={brow+range(-1.2,.6)} iris={iris} side={1} gaze={gaze+.4} prefix={id+'-near'} skin={skin} ink={hairColors.dark[0]} browInk={hair} browScale={male?1.16:child?.82:1} ageLines={ageLines}/>
        </g>
        <g data-face-part="nose" transform={`translate(${103+n} ${eyeY-2}) scale(${noseWidth} ${noseHeight})`}>
          <path mask={url('blend-nose')} d="M-4-7Q1-10 7-5Q4 5 6 13L9 24Q14 27 11 31Q8 33 4 31Q0 35-5 31Q-13 32-13 27Q-13 24-9 23Q-4 14-4-7Z" fill={url('nose')} opacity=".8"/>
          <path d="M2-6Q0 6-1 15T-5 23M-10 25Q-14 32-7 31M9 24Q15 29 10 31" fill="none" stroke={skin[3]} strokeWidth=".85" opacity=".65"/>
          <path d="M-10 29Q-7 27-4 30Q-7 31-10 30ZM3 30Q6 26 10 29Q8 32 3 30Z" fill={skin[4]}/>
          <ellipse cx="-3.5" cy="24.6" rx="5.5" ry="3.5" fill={url('glow')}/><path d="M-1 32Q-1 36-3 39M4 32Q5 36 7 39" stroke={skin[3]} strokeWidth=".85" opacity=".6" fill="none"/>
        </g>
        <g data-face-part="mouth" transform={`translate(${103+n*.7} ${child?137:144}) scale(${lipWidth} ${lipHeight})`}>
          <path d={`M-16 ${expression}Q-9 -2-4 -4Q-1 -2 1 -3Q4 -5 8 -2Q12 0 17 ${expression-.6}Q8 4 -1 3Q-9 3-16 ${expression}Z`} fill={skin[3]}/>
          <path d={`M-16 ${expression+.2}Q-5 3 2 2.3Q10 2 17 ${expression-.5}Q10 7 4 7.3Q-7 9-16 ${expression+.2}Z`} fill={url('lowerlip')}/>
          <path d={`M-16.4 ${expression}Q-9 .8-3 1.1Q1 .4 4 1.1Q9 2 17.2 ${expression-.6}`} stroke={skin[4]} fill="none" strokeWidth="1.15"/>
          <path d="M-5 5Q0 6 4 5.3" fill="none" stroke={skin[0]} strokeWidth=".95" opacity=".88"/><path d="M-6 10Q2 12 8 9" stroke={skin[3]} fill="none" strokeWidth=".8" opacity=".64"/>
        </g>
      </g>
      <HairFront {...hairProps}/>
      {note?.accessory === 'glasses' && <g data-face-part="glasses" transform={`translate(0 ${eyeY-112}) rotate(7 107 103)`} stroke="#49463c" strokeWidth="1.7" fill="none">
        <path d="M60 96 68 99M99.5 101Q105 95 112 101M148 98 163 93"/>
        <path d="M67 99Q70 92 82 91Q95 91 98 97Q100 105 93 110Q79 115 71 108Z M113 99Q117 91 130 90Q144 90 147 95Q149 103 141 107Q126 112 118 107Q113 104 113 99Z" fill="#d4e4d2" fillOpacity=".12"/>
        <path d="M70 98Q76 92 86 93M115 98Q122 92 134 92" stroke="#e2dabd" strokeWidth=".85"/>
      </g>}
      {note?.accessory === 'flowers' && <g transform="translate(150 45) rotate(-18)" strokeWidth=".65" stroke="#746f52">
        <path d="M7 21Q5 8-7-6M3 8Q5 1 8-5" fill="none"/>
        {[[0,3,1],[8,-3,.65],[-6,-5,.72]].map(([x,y,s])=><g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          {[0,72,144,216,288].map(r=><ellipse key={r} cx="0" cy="-2.8" rx="1.8" ry="3.4" transform={`rotate(${r})`} fill="#e9ddbc"/>)}
          <circle r="1.8" fill="#b69b53"/>
        </g>)}
      </g>}
    </g>
    <rect width="220" height="260" fill={url('paper')} opacity=".18"/>
    <rect x="10" y="10" width="200" height="240" fill="none" stroke="#4d412d" strokeWidth="1" opacity=".9"/>
    <rect x="14" y="14" width="192" height="232" fill="none" stroke="#e6dfc7" strokeWidth=".65" opacity=".42"/>
  </svg>;
}
export default HumanPortraitSvg;
