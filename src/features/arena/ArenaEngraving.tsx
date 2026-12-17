import * as React from 'react';

// Original vector drawings. Coordinates describe this page, not real places.
// The general plates show separate specimens at the editorial anchors; only the
// Games with recorded spatial relationships get a continuous arena drawing.
interface Mark { label: string; x: number; y: number }
interface Drawing { scene: string; year: number; landmarks: readonly Mark[]; specimen?: boolean; title: string; ref?: React.Ref<SVGSVGElement> }
const ink = '#344337', light = '#d9cfab', water = '#8da89a';
const seq = (n: number) => Array.from({ length: n }, (_, i) => i);

function Pine({ x, y, size = 1 }: {x: number; y: number; size?: number}) {
  return <g transform={`translate(${x} ${y}) scale(${size})`} stroke={ink} strokeWidth="1.1" strokeLinejoin="round"><path fill="#778568" d="M0-18-5-8-3-8-8 1-5 0-11 9-2 7v5h3V7l10 2-6-9 3 1-6-9 3 1Z"/><path d="M0-13V7m-1-10-3 3m5-1 3 4m-6-1-4 3" fill="none"/></g>;
}
function Grove({ x, y, k = 1 }: {x:number;y:number;k?:number}) {
  return <g transform={`translate(${x} ${y}) scale(${k})`}>{[[-24,-4,.82],[1,-15,.92],[23,-7,.76],[-9,4,1.12],[12,8,.96],[-30,13,.64]].map(([a,b,s],i) => <Pine key={i} x={a} y={b} size={s}/>)}</g>;
}
function Wheat() {
  return <g fill="#c6a765" stroke="#655e3e" strokeWidth="1.3" strokeLinecap="round"><path d="M-2 21Q-1 2 4-20" fill="none"/>{seq(4).map(i=><g key={i} transform={`translate(${i*.8} ${-i*5})`}><path d="M0 9q-8-2-8-9 6 2 8 9Zm1-2q7-3 8-10-6 1-8 10Z"/></g>)}</g>;
}
function Mountain({ x, y, k = 1 }: {x:number;y:number;k?:number}) {
  return <g transform={`translate(${x} ${y}) scale(${k})`} stroke={ink} strokeWidth="1.4" strokeLinejoin="round"><path d="M-62 26-27-8-21-3 2-40 18-19 21-23 62 28 24 23-2 30-26 24Z" fill="#90937a"/><path d="M2-40 0-19-7-11 0-13-10 3-25 17M3-35 8-21 5-26 13-16 18-19" fill="#e2dbc1"/><path d="M-24-6-31 9-35 13m41-34 14 27m-13-20 16 27m-13-20 14 23m-10-15 12 17m-8-12 11 13m-27-3-7 11m-2-15L-9 14" fill="none"/></g>;
}
function Ripple({ x, y, k = 1 }: {x:number;y:number;k?:number}) {return <path transform={`translate(${x} ${y}) scale(${k})`} fill="none" stroke="#53796e" strokeLinecap="round" d="M-15 0q7 2 12 0t14 0m-16 4q5 1 10 0"/>;}
function Definitions({ id }: {id:string}) {return <defs>
  <pattern id={`${id}grain`} width="9" height="7" patternUnits="userSpaceOnUse"><path d="M1 2h.8m4 3h1" stroke="#4c573f" strokeWidth=".65" opacity=".34"/></pattern>
  <pattern id={`${id}hatch`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M0 0v6" stroke="#4c573f" opacity=".5" strokeWidth="1"/></pattern>
  <pattern id={`${id}waves`} width="28" height="16" patternUnits="userSpaceOnUse"><Ripple x={13} y={8} k={.7}/></pattern>
  <pattern id={`${id}crops`} width="17" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path d="M2 15V4m0 6-2-2m2 1 3-3m4 9V6m0 4 3-2" stroke="#766b43" strokeWidth=".9" fill="none"/></pattern>
  <radialGradient id={`${id}paper`} cx=".44" cy=".4" r=".79"><stop stopColor="#ded7b7"/><stop offset="1" stopColor="#bcb79a"/></radialGradient>
 </defs>}
function Clock({ id }: {id:string}) {
  return <g transform="translate(300 162) scale(1.35 .82)">
    <ellipse rx="163" ry="167" fill="none" stroke="#88876a" strokeDasharray="1 4"/><circle r="154" fill="#8e9b78" stroke={ink} strokeWidth="2"/>
    {seq(12).map(i=><g key={i} transform={`rotate(${i*30})`}><path d="M0-153A153 153 0 0 1 76.5-132.5L30-52A60 60 0 0 0 0-60Z" fill={i%2?'#a8af8d':'#8e9b78'} stroke="#6b775b" strokeWidth=".85"/><path d="M4-147Q23-143 48-130m-45-8q22 7 42 17m-40 3q17 2 37 15" stroke="#727e61" fill="none" strokeWidth="1"/></g>)}
    <circle r="105" fill={light} stroke="#818569" strokeWidth="2"/><circle r="97" fill={water} stroke="#647e70"/><circle r="96" fill={`url(#${id}waves)`}/>
    {seq(12).map(i=><path key={i} d="M0-16v-80" transform={`rotate(${i*30})`} stroke="#c8c19d" strokeWidth="2.4"/>)}
    <path d="M-21-2Q-21-13-8-16L5-16 18-10 23 1 14 13-1 16-17 10Z" fill="#b7af82" stroke={ink}/>
    {seq(24).map(i=>{const a=(i*15+8)*Math.PI/180,r=i%2?130:117;return <g key={i} transform={`translate(${Math.sin(a)*r} ${-Math.cos(a)*r}) rotate(${i*13})`} fill="#829271" stroke="#5e745c" strokeWidth=".85"><path d="M-7 0q-4-5 1-7t7 0q6-1 6 5T1 4q-5 6-8-4Z"/><path d="m-4-4 6 6m-4-1 4-2" fill="none"/></g>})}
    <path d="M46-112v-29m0 18-8-9m8 3 8-11m-7 5-3-14" stroke="#4b4936" strokeWidth="2.4" fill="none"/>
  </g>;
}
function Woodland({ id }: {id:string}) {
  const lake='M375 157Q403 137 428 146T475 142Q502 126 531 140T543 177Q540 199 505 202T454 219Q426 243 394 223T371 195Q357 176 375 157Z';
  const field='M247 47Q327 38 387 64L371 95Q315 118 242 108L216 86Z';
  return <><path d="M43 201Q38 133 86 110T165 116Q211 125 235 109T263 107Q280 135 259 165T237 218Q216 271 163 277T70 255Z" fill="#a3aa86"/><g fill="none" stroke="#858e72">{seq(4).map(i=><path key={i} transform={`translate(${i*3} ${i*2})`} d="M51 190Q65 148 100 144T163 143Q192 150 207 135M92 259Q146 267 179 248T215 215"/>)}</g>
    {[[91,165,.91],[155,138,.79],[184,191,.96],[116,224,1.16],[174,245,.72],[217,163,.67],[66,213,.66]].map(([x,y,k],i)=><Grove key={i} x={x} y={y} k={k}/>)}
    <path d={field} fill="#c2ae77" stroke="#998851"/><path d={field} fill={`url(#${id}crops)`}/>
    <path d={lake} fill="none" stroke="#a7a98c" strokeWidth="9"/><path d={lake} fill={water} stroke="#596f64" strokeWidth="1.6"/><path d={lake} fill={`url(#${id}waves)`}/>
    <path d="M252 143Q277 118 307 126T341 161Q347 191 311 201T260 184Q244 172 252 143Z" fill="#d5c79f" stroke="#959273" strokeDasharray="3 3"/>
  </>;
}
function Meadow({ id }: {id:string}) {
  const bowl='M47 166Q164 37 302 43T552 161Q443 278 292 278T47 166Z';
  return <><path d={bowl} fill="#aeb28b" stroke={ink} strokeWidth="1.5"/>
    {seq(5).map(i=><path d={bowl} key={i} transform={`translate(300 162) scale(${.94-i*.1} ${.91-i*.11}) translate(-300 -162)`} fill="none" stroke="#768969" strokeWidth="1.1"/>)}
    <ellipse cx="304" cy="163" rx="85" ry="65" fill="#c6ba86" stroke="#8c916b"/>
    {[[127,148,.9],[167,119,.75],[167,174,.92],[207,144,.7]].map(([x,y,k],i)=><Grove key={i} x={x} y={y} k={k}/>)}
    <Mountain x={447} y={107} k={1.18}/><Mountain x={500} y={133} k={.53}/>
    <path d="M39 205q17-16 41-11t48-13l12 7q-18 14-42 17t-43 14Z" fill={`url(#${id}hatch)`} stroke="#72765b"/>
    {seq(13).map(i=><path key={i} transform={`translate(${231+(i*29)%130} ${137+(i*17)%47})`} d="M0 3v-4m-2 0 2-2 2 2" stroke="#827a50" fill="none"/>)}
  </>;
}
function Stadium({ damaged, id }: {damaged:boolean;id:string}) {
  // A sectional engraving of the stone bowl; no entrances or traversable plan.
  return <g strokeLinejoin="round"><path d="M82 141Q99 55 298 44Q484 52 516 134L501 204Q462 266 304 273Q149 275 98 216Z" fill="#9b9d83" stroke={ink} strokeWidth="2"/>
    <ellipse cx="300" cy="141" rx="215" ry="94" fill="#c4bfa2" stroke={ink} strokeWidth="1.6"/>
    {[1,.91,.82,.73,.64].map((k,i)=><ellipse key={k} cx="300" cy={142+i*3} rx={210*k} ry={86*k} fill="none" stroke="#6d7761" strokeWidth={i===4?3:1.7}/>)}
    <ellipse cx="300" cy="161" rx="128" ry="47" fill="#b9af85" stroke={ink}/>
    {seq(19).map(i=>{const a=(i+1)/20*Math.PI;const x=300+201*Math.cos(a), y=148+87*Math.sin(a);return <path key={i} d={`M${x} ${y+4}l-2 26`} fill="none" stroke="#69725b" strokeWidth="2"/>})}
    <path d="M111 218Q293 308 495 215Q430 284 302 286Q170 281 111 218Z" fill={`url(#${id}hatch)`}/>
    {damaged&&<g fill="#93927a" stroke={ink}><path d="m430 91 12 7 7-4 13 12-10 2 8 13-16-6-8 4-12-12 9-4Z"/><path d="m440 164 8-6 10 5-6 8Zm-23-12 6-5 9 5-3 5Zm19 30 5-6 8 3-2 6Z"/></g>}
  </g>;
}
function Vignette({ kind }: {kind:string}) {
  const lines = { fill:'none', stroke:ink, strokeWidth:1.4, strokeLinecap:'round' as const, strokeLinejoin:'round' as const };
  switch (kind) {
    case 'stadium': return <g {...lines}><path fill="#9b9c81" d="M-54 10Q0-17 54 8v15Q0 5-54 24Z"/>{seq(4).map(i=><path key={i} d={`M-54 ${7-i*5}Q0 ${-21-i*5} 54 ${5-i*5}`}/>)}{seq(8).map(i=><path key={i} d={`M${-44+i*12} ${i<2||i>5?10:6}v9`}/>)}</g>;
    case 'mountain': case 'volcano': return <Mountain x={0} y={0} k={.86}/>;
    case 'woodland': return <Grove x={0} y={4} k={1.35}/>;
    case 'garden': case 'grassland': case 'meadow': return <g>{[-23,-8,9,21].map((x,i)=><g key={x} transform={`translate(${x} ${Math.abs(x)/5}) rotate(${-18+i*11}) scale(1.2)`}><Wheat/></g>)}</g>;
    case 'ice': case 'mirrors': case 'cavern': return <g {...lines}><path fill="#9da99a" d="m-51 17 18-37 16 18 15-28 23 32 11-18 21 34-30 7-45-2Z"/>{['M-33-20l4 30-13 7','M-2-30l5 28-12 16','M32-16l-3 34','m-13-7-5 4m-17-9-5 5'].map(d=><path key={d} d={d}/>)}</g>;
    case 'flood': case 'wetland': case 'coast': case 'lake': return <g {...lines}><path fill={water} d="M-54 6q16 6 29-3T0-3Q18 1 27-5t28 0q-12 3-12 12 0 10 12 13-21-3-41 1t-45-1q-16 2-23-1Z"/>{[-29,6,28].map((x,i)=><Ripple key={x} x={x} y={i%2?15:10} k={.75}/>)}</g>;
    case 'island': return <g {...lines}><path fill="#a2a37d" d="M-47 7q6-3 13-15l10 3 12-15 13 13 10-7 13 15 18 7q-41 18-89 4Z"/><path d="M-52 16q35 17 86 4m-66 7q27 6 47 1" stroke="#6d8b7d"/></g>;
    case 'desert': return <g {...lines}><path fill="#b9aa7e" d="M-56 14Q-32 7-7-13 11-23 24-7l32 22Q4 27-56 14Z"/><path d="M-7-13q10 2 18 11t28 12M-37 19q33 10 71 3m-53 8q17 3 33 0"/></g>;
    case 'ruins': case 'industrial': return <g {...lines}><path fill="#9e9f88" d="M-44 17-39-5-16-11-11 0 5-3 13 17ZM13 16l1-35 12-8 12 8-2 35Z"/><path d="m-37-4 13 6 10-7m-11 7-3 13m44-32 8 3 10-5m-12 4-1 26m-48 16 29-2m18-1 19-2"/></g>;
    case 'maze': return <g {...lines}>{seq(5).map(i=><path key={i} d={`M${-49+i*8} ${19-i*7}V${-16+i*2}h${46-i*5}m${12+i*2} 0h${28-i*5}v${24-i*3}h-10`} strokeWidth="2"/>)}</g>;
    case 'billiards': return <g {...lines}>{[[-17,4,16], [13,8,15], [2,-14,12]].map(([x,y,r])=><g key={x}><circle cx={x} cy={y} r={r} fill="#a19c79"/><circle cx={x-3} cy={y-4} r="3" fill={light} stroke="none"/></g>)}</g>;
    case 'clock': return <g {...lines}><circle r="36" fill={water}/>{seq(12).map(i=><path key={i} d="M0-13v-23" transform={`rotate(${i*30})`}/>)}<circle r="13" fill="#b7af82"/><path d="M-36 8q18 10 36 8t36-8" stroke="#6d8b7d"/></g>;
    case 'wilderness': case 'dark': default: return <g {...lines}><path d="M-52 18q14-5 27-3t27-2 24 0 26-1M-29 22q14 2 29-1m15-6 8-1"/><path d="M-5-14h10m-5-5v10" stroke="#8b8a6b"/></g>;
  }
}
function markKind(label:string, fallback:string) {
  if (/lake|water|river|flood|dam|sea|shore|beach|pool|tide/i.test(label)) return 'lake';
  if (/volcan|peak|cliff|hill|mountain/i.test(label)) return 'mountain';
  if (/wood|forest|grove|orchard|tree|bamboo/i.test(label)) return 'woodland';
  if (/grain|field|meadow|crop|garden/i.test(label)) return 'grassland';
  if (/snow|ice|glacier|mirror|glass/i.test(label)) return 'ice';
  if (/island|islet/i.test(label)) return 'island';
  if (/ruin|building|town/i.test(label)) return 'ruins';
  return fallback;
}
function Symbols({ marks, scene }: {marks: readonly Mark[];scene:string}) {
  return <>{marks.map((m,i)=><g key={m.label} transform={`translate(${m.x*6} ${m.y*3.24})`}>
    <ellipse rx="51" ry="30" fill="#c6c3a4" stroke="#929579" strokeWidth=".75" strokeDasharray="2 5"/>
    <g transform={`translate(${i%2?8:-8} -9) scale(.81)`}><Vignette kind={markKind(m.label,scene)}/></g>
  </g>)}</>;
}
function Specimen({ scene, id }: {scene:string;id:string}) {
  // A single enlarged setting motif, with no grounds, buildings or routes
  // positioned around it. The source has not supplied a usable layout.
  return <g transform="translate(300 160)"><ellipse rx="132" ry="88" fill="#c7c5a7" stroke="#84896c"/><ellipse rx="125" ry="82" fill={`url(#${id}grain)`} stroke="#9d9e81" strokeWidth=".7"/>
    <g transform="scale(1.94)"><Vignette kind={scene}/></g>
    {[-1,1].map(s=><g key={s} transform={`scale(${s} 1)`} fill="none" stroke="#899073"><path d="M138 0h42m-20-4 4 4-4 4"/><circle cx="184" r="1.2"/></g>)}
  </g>;
}
function Pins({ marks }: {marks: readonly Mark[]}) {
  return <g className="arena-pins" pointerEvents="none">{marks.map((mark, index) => <g key={mark.label} className="arena-pin" transform={`translate(${mark.x*6} ${mark.y*3.24})`}>
    <circle r="13" fill="#26342a" fillOpacity=".88" stroke="#f0e5bd"/>
    <text y="4" textAnchor="middle" fill="#fff4cf" fontFamily="system-ui,sans-serif" fontSize="11" fontWeight="600">{index + 1}</text>
  </g>)}</g>;
}
export default function ArenaEngraving({ scene, landmarks, year, specimen=false, title, ref }:Drawing) {
  const id = React.useId().replace(/[^\w-]/g,'');
  let illustration;
  if (specimen && scene!=='stadium') illustration=<Specimen scene={scene} id={id}/>;
  else if (scene==='clock') illustration=<Clock id={id}/>;
  else if (scene==='meadow' && year===50) illustration=<Meadow id={id}/>;
  else if (scene==='woodland' && year===74) illustration=<Woodland id={id}/>;
  else if (scene==='stadium') illustration=<Stadium damaged={year===10} id={id}/>;
  else illustration=<Symbols scene={scene} marks={landmarks}/>;
  return <svg ref={ref} xmlns="http://www.w3.org/2000/svg" className={specimen?'arena-specimen':'arena-illustration'} viewBox="0 0 600 324" role="img" aria-label={`${specimen?'Setting illustration':'Interpretive arena diagram'}: ${title}`}>
    <Definitions id={id}/><rect data-layer="paper" width="600" height="324" fill={`url(#${id}paper)`}/>
    <g data-layer="registration" stroke="#878c71" fill="none" opacity=".65"><path d="M12 22V12h10m556 0h10v10m0 280v10h-10m-556 0H12v-10"/>
      <path d="M26 12h548M26 312h548" strokeWidth=".5"/>
    </g>
    <g data-layer="setting">{illustration}</g>{!specimen && <Pins marks={landmarks}/>}<rect data-layer="texture" width="600" height="324" fill={`url(#${id}grain)`} opacity=".64" pointerEvents="none"/>
  </svg>;
}
