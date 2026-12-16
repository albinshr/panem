// Small line engravings sit on the land only. They are illustrative relief,
// not a second set of surveyed locations.
export function EngravingDefs({ id }: { id: string }) {
  return <>
    <pattern id={`${id}-grain`} width="8" height="8" patternUnits="userSpaceOnUse"><path d="M1 2h.7m3 4h.8" stroke="#dbd8ae" opacity=".45" strokeWidth=".8"/></pattern>
    <pattern id={`${id}-contours`} width="1000" height="744" patternUnits="userSpaceOnUse">
      <g fill="none" stroke="#e0d5a7" strokeWidth=".82" opacity=".5">
        {[
          [-20,36,34,1.26], [90,146,68,.9], [151,240,63,.75], [173,398,48,1.1],
          [271,160,56,.74], [328,240,49,.86], [401,375,63,.86], [367,494,103,.79],
          [271,603,63,.77], [605,92,26,.83], [724,85,-36,.58], [779,241,-48,.98],
          [672,350,-45,.75], [580,427,-40,.81], [459,590,-34,.69], [843,128,-50,.76],
        ].map(([x,y,a,k],i) => <g key={i} transform={`translate(${x} ${y}) rotate(${a}) scale(${k})`}>
          {[.4,.56,.72,.89,1.04,1.2,1.37].map((scale,j) => <path key={j} transform={`scale(${scale} ${scale * (i%2 ? .8 : 1)})`} d={i%3 === 0
            ? 'M-76-1 Q-62-14-35-11C-18-8-7-21 11-16S52-10 72-1C57 1 41 5 26 11S1 20-12 12-51 12-61 5Z'
            : i%3 === 1 ? 'M-63-3C-52-14-33-16-14-13S3-23 26-16 50-13 65-6Q57 1 42 1C31 3 24 14 8 13S-16 7-29 11Q-45 14-63-3Z'
              : 'M-58-2C-40-9-39-15-21-15S5-7 17-12 36-17 59-4Q50 1 34 3C18 4 13 17-4 13S-47 11-58-2Z'}/>)}</g>)}
      </g>
    </pattern>
    <g id={`${id}-mount`} fill="none" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-22 7l8-9 3 3L-3-13l5 5 3-3L20 8M-3-13l-1 9-6 9m12-12 2 8 3 4m-4-10 6 10m-4-8 6 9m-3-7 5 7m-25-10-1 5-5 5m18 0 3 2"/>
    </g>
    <g id={`${id}-pine`} fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round">
      <path d="M0 5V-10m0 1-4 6 4-1 3 1-3-6m-2 7-4 4 6-1 5 1-4-5m-2 4-4 4 5-1 5 1-3-4"/>
    </g>
  </>;
}

const relief = {
  districts: { mountain: [[159,166,-17],[185,184,8],[201,167,-10],[197,208,4],[241,271,-5],[254,290,4],[285,309,14],[299,323,-3],[369,385,12],[354,398,-15],[398,417,6],[697,355,-20],[718,344,-15],[735,361,-12],[761,348,-22],[791,310,-17],[809,297,-17],[868,183,-8],[893,166,-14]], forest: [[132,65],[150,59],[140,76],[164,68],[163,86],[147,91],[174,96],[190,85],[780,103],[793,111],[805,105],[815,119],[825,103],[838,113],[757,130],[770,136],[780,125],[294,471],[311,479],[320,470],[338,473]] },
  geography: { mountain: [[242,175,-5],[253,190,9],[266,207,2],[275,224,-11],[286,244,11],[293,263,-8],[301,286,4],[309,301,-12],[317,316,1],[325,342,12],[322,367,-14],[592,366,-16],[608,354,-20],[625,341,-16]], forest: [[154,175],[164,162],[174,179],[166,197],[180,185],[186,173],[192,163],[607,247],[617,235],[625,252],[635,241],[642,252],[654,243],[673,233],[685,237]] },
};
export function Relief({ id, mode }: { id: string; mode: keyof typeof relief }) {
  const { mountain, forest } = relief[mode];
  return <g className="atlas-relief" aria-hidden="true">
    {mountain.map(([x,y,a],i) => <use key={`m${i}`} href={`#${id}-mount`} transform={`translate(${x} ${y}) rotate(${a}) scale(${mode === 'districts' ? 1.09 : .66})`}/>)}
    {forest.map(([x,y],i) => <use key={`p${i}`} href={`#${id}-pine`} transform={`translate(${x} ${y}) scale(${mode === 'districts' ? 1 : .75})`}/>)}
  </g>;
}

export function Compass() {
  return <svg className="atlas-compass" viewBox="0 0 80 95" fill="none" aria-hidden="true">
    <text x="40" y="13" textAnchor="middle" fill="currentColor" fontFamily="Georgia, serif" fontSize="14">N</text>
    <g transform="translate(40 54)" stroke="currentColor" strokeWidth=".8">
      <circle r="23"/><circle r="19.5" strokeDasharray="1 3"/>
      {[0,90,180,270].map(a => <g key={a} transform={`rotate(${a})`}><path d="M0-34 5-6 0 0-5-6Z" fill="#23352d"/><path d="M0-34 0 0-5-6Z" fill="currentColor"/><path d="M13-13 3-5 0 0 5-3Z" fill="currentColor"/></g>)}
      <circle r="2.2" fill="currentColor"/>
    </g>
  </svg>;
}
