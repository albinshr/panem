export type InsightStatus = 'canon' | 'fanon' | 'theory';

export interface MapInsight {
  id: string;
  title: string;
  body: string;
  status: InsightStatus;
}

export const mapInsights: MapInsight[] = [
  {
    id: 'compact-settlements',
    title: 'District centers stay compact',
    body: 'Most district populations can fit in compact settlements near work sites such as factories, mines, dams, barracks, or ports. District 12 has about 8,000 people and one reaping square, which supports a small, walkable core.',
    status: 'fanon',
  },
  {
    id: 'production-hinterlands',
    title: 'Production zones spread beyond district centers',
    body: 'Districts 4, 7, 9, 10, and 11 need larger working areas for fishing, timber, grain, livestock, orchards, and farm hamlets. These areas show production rather than dense settlement.',
    status: 'fanon',
  },
  {
    id: 'capitol-overlay',
    title: 'Continuous borders are a Capitol administrative overlay',
    body: 'Large contiguous regions can show what the Capitol claims for administration or propaganda. They do not mean people live throughout the outlined land.',
    status: 'theory',
  },
  {
    id: 'rail-corridors',
    title: 'Rail corridors cross empty land',
    body: 'Trains connect district centers to the Capitol across long gaps. Corridors on the map are approximate because the books do not give a route network.',
    status: 'fanon',
  },
  {
    id: 'wilderness-ruins',
    title: 'Wilderness and ruins fill the gaps',
    body: 'Snow describes dead and empty cities, and Bonnie and Twill cross open country toward District 13. The gaps also leave room for possible arenas, fences, and Covey travel. Exact locations remain unknown.',
    status: 'fanon',
  },
];
