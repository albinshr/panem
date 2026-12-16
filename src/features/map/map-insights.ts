export type InsightStatus = 'book-backed' | 'strong inference' | 'theory';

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
    body: 'Most people can live near work sites such as factories, mines, dams, barracks, or ports. District 12 has about 8,000 people and one reaping square, so its core should remain small and walkable.',
    status: 'strong inference',
  },
  {
    id: 'production-hinterlands',
    title: 'Production zones spread beyond district centers',
    body: 'Districts 4, 7, 9, 10, and 11 need larger working areas for fishing, timber, grain, livestock, orchards, and farm hamlets. These areas show production rather than dense settlement.',
    status: 'strong inference',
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
    status: 'strong inference',
  },
  {
    id: 'wilderness-ruins',
    title: 'Wilderness and ruins fill the gaps',
    body: 'The books use open land for dead cities, ruins, arenas, fences, refugee travel, and the Covey\'s movement. Exact locations for most of these features remain unknown.',
    status: 'strong inference',
  },
];
