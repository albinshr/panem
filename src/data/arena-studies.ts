import { evidenceFor } from '../components/evidence';
import type { EvidenceBasis, GameFile, RecordSource } from '../types/schema';
import type { FanChronicle } from './fan-chronicle/schema';
import { curatedFanArena } from './fan-arena-studies';

export type ArenaScene = 'stadium' | 'wilderness' | 'mirrors' | 'meadow' | 'desert' | 'flood' | 'ruins'
  | 'woodland' | 'clock' | 'island' | 'ice' | 'wetland' | 'cavern' | 'volcano' | 'maze' | 'mountain'
  | 'industrial' | 'grassland' | 'coast' | 'garden' | 'dark' | 'billiards' | 'unmapped';

export interface ArenaLandmark {
  readonly label: string;
  readonly detail: string;
  /** Illustration anchors in percent; never geographic coordinates. */
  readonly x: number;
  readonly y: number;
}
export interface ArenaStudy {
  readonly year: number;
  readonly continuity: 'reference' | 'fan';
  readonly title: string;
  readonly mode: 'diagram' | 'setting';
  readonly scene: ArenaScene;
  readonly basis: EvidenceBasis | 'fan-story';
  readonly description: string;
  readonly caveat: string;
  readonly landmarks: readonly ArenaLandmark[];
  readonly sources: readonly RecordSource[];
}

const ref = (title: string, revisionId: number): RecordSource => ({
  title, revisionId, url: `https://thehungergames.fandom.com/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}?oldid=${revisionId}`,
});
const stadium = ref('Capitol Arena', 966310);
const point = (label: string, detail: string, x: number, y: number): ArenaLandmark => ({ label, detail, x, y });
type Reference = Omit<ArenaStudy, 'year' | 'continuity' | 'basis'> & { basis: EvidenceBasis };
const early: Reference = {
  title: 'The old Capitol Arena', mode: 'setting', scene: 'stadium', basis: 'book',
  description: 'For the first nine Games the Capitol used the same sports stadium. A wall separated the field from the tiers of seats.',
  caveat: 'The stadium is documented for this whole period. No year-specific starting positions are shown.',
  landmarks: [], sources: [stadium, ref('List of Hunger Games', 976204)],
};
const reference: Readonly<Partial<Record<number, Reference>>> = {
  10: {
    title: 'The bombed stadium', mode: 'diagram', scene: 'stadium', basis: 'book',
    description: 'The tenth Games still took place in the Capitol’s oval stadium. Bomb damage opened gates into the walls, giving the tributes places to disappear from view.',
    caveat: 'The drawing separates the field, stands and wall passages. The gate positions and tunnel routes are not known.',
    landmarks: [
      point('Arena floor', 'The old playing field was strewn with rubble.', 50, 54),
      point('Bleachers', 'Above the field, broken masonry gave the tributes a way to climb into the stands.', 28, 27),
      point('Wall passages', 'Damage to the gates exposed passages in the stadium walls where tributes could hide.', 77, 47),
    ], sources: [stadium, ref('10th Hunger Games', 976231)],
  },
  11: {
    title: 'Out in the wild', mode: 'setting', scene: 'wilderness', basis: 'book',
    description: 'The Capitol took the Games out of the stadium for the first time. Mags remembered sharing night watches with her allies.',
    caveat: 'No particular mountain, island or boundary is identified in this book account.',
    landmarks: [], sources: [ref('11th Hunger Games', 962202)],
  },
  49: {
    title: 'Nest of Mirrors', mode: 'setting', scene: 'mirrors', basis: 'book',
    description: 'Mirrors covered rocks, caves and cliffs. Wiress followed the reflected light to a rock above a lake where even the cameras lost sight of her.',
    caveat: 'The water and reflections are described; the shoreline and the location of Wiress’s hiding place are not mapped.',
    landmarks: [], sources: [ref('49th Hunger Games', 968779), ref('Nest of Mirrors', 976240)],
  },
  50: {
    title: 'The meadow and the mountain', mode: 'diagram', scene: 'meadow', basis: 'book',
    description: 'The second Quell arena had the shape of an eye. Its pupil was the Cornucopia; around it lay a flowering meadow, with woods in one direction and a snowcapped mountain in the other.',
    caveat: 'The woods and mountain lie on opposite sides of the meadow. Distances, slopes and the precise position of the cliff are schematic.',
    landmarks: [
      point('Cornucopia meadow', 'The tributes started around the Cornucopia in a meadow full of poisonous flowers.', 51, 52),
      point('Woods', 'The trees stood beyond one side of the meadow. Survivors took shelter there when the mountain erupted.', 26, 46),
      point('Snowcapped volcano', 'What looked like a mountain from the starting ground was an active volcano.', 78, 27),
      point('Boundary cliff', 'Beyond the hedge, Haymitch found a cliff where the force field returned objects that fell over the edge.', 13, 70),
    ], sources: [ref('50th Hunger Games arena', 974474), ref('50th Hunger Games', 976251)],
  },
  69: {
    title: 'Burning desert', mode: 'setting', scene: 'desert', basis: 'companion',
    description: 'The Tribute Guide describes a desert arena. It does not identify water sources, starting positions or a route through it.',
    caveat: 'A setting study, not a map. The guide does not connect this desert to the sandy arena Katniss remembers in the novel.',
    landmarks: [], sources: [ref('69th Hunger Games', 972858)],
  },
  70: {
    title: 'The flooded arena', mode: 'setting', scene: 'flood', basis: 'book',
    description: 'An earthquake broke a dam and flooded most of the arena. Annie Cresta outlasted the other tributes in the water.',
    caveat: 'The flood is known. The book does not locate the dam relative to the Cornucopia or trace the shoreline.',
    landmarks: [], sources: [ref('70th Hunger Games', 975077)],
  },
  73: {
    title: 'A city in ruins', mode: 'setting', scene: 'ruins', basis: 'film',
    description: 'On the train to the Capitol, Katniss watches the last moments of these Games on a screen. The replay shows rubble from a ruined city.',
    caveat: 'The released film gives no street plan or city name. An earlier screenplay is not the basis for this view.',
    landmarks: [], sources: [ref('73rd Hunger Games', 970691)],
  },
  74: {
    title: 'From Katniss’s starting plate', mode: 'diagram', scene: 'woodland', basis: 'book',
    description: 'Katniss faced the Cornucopia. Grain grew on the slope beyond it; the lake was on her right, the woods to her left and behind her.',
    caveat: 'Top means ahead of Katniss, not north. Relative sides come from the novel; boundaries and distances are illustrative.',
    landmarks: [
      point('Cornucopia clearing', 'The Cornucopia stood on bare ground inside the ring of starting plates.', 51, 52),
      point('Lake', 'The Careers camped by the lake, on the right as Katniss faced the horn.', 75, 54),
      point('Woods', 'Katniss left the clearing for the trees, where she could find cover and climb to sleep.', 24, 70),
      point('Grain field', 'Beyond the horn the ground dropped towards tall grass and grain.', 52, 23),
    ], sources: [ref('74th Hunger Games arena', 945410), ref('74th Hunger Games', 975989)],
  },
  75: {
    title: 'The clock arena', mode: 'diagram', scene: 'clock', basis: 'book',
    description: 'Twelve stone spokes crossed a round salt lake from the central island to the beach. The jungle beyond was divided into twelve sectors, each with its own hour.',
    caveat: 'Twelve o’clock is an hour, not a compass bearing. The widths of the lake, beach and jungle are illustrative.',
    landmarks: [
      point('Cornucopia island', 'At first, the tail of the horn pointed towards twelve. The Gamemakers could rotate the island.', 50, 50),
      point('Stone spokes', 'The spokes crossed the salt water between the island and the beach.', 62, 50),
      point('Beach', 'A ring of sand separated the lake from the jungle.', 50, 76),
      point('Lightning tree', 'Lightning struck a tree in the sector between twelve and one.', 60, 13),
    ], sources: [ref('75th Hunger Games arena', 966885), ref('75th Hunger Games', 975971)],
  },
};

/** Never re-label a book schematic with a different edition’s evidence. */
export function referenceArenaStudy(year: number, game?: GameFile): ArenaStudy | undefined {
  if (!Number.isInteger(year) || year < 1 || year > 75 || (game && game.id !== year)) return undefined;
  const study = year <= 9 ? early : reference[year];
  if (!study || (game?.arena && evidenceFor(game, 'arena') !== study.basis)) return undefined;
  return { ...study, year, continuity: 'reference' };
}

/** The caller passes only the loaded fan year; none of the rosters belong in this module. */
export function fanArenaStudy(year: number, entry?: FanChronicle): ArenaStudy | undefined {
  if (!entry || entry.year !== year || entry.coverage !== 'edition' || !entry.arena) return undefined;
  return curatedFanArena(entry);
}
