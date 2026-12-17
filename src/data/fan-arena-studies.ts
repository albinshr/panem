import type { ArenaScene, ArenaStudy } from './arena-studies';
import type { FanChronicle } from './fan-chronicle/schema';

// Editorial readings of The Hunger Games Archives Wiki, NOT additions to the book/film catalog.
// Each note is tied to the revision in which it was checked. A new revision needs a new reading.
// Pins label the relationship described in the text; they are not geographic coordinates.
type Pin = readonly [label: string, detail: string, x: number, y: number];
type Plate = { revision: number; scene: ArenaScene; description: string; pins: readonly Pin[]; caveat?: string };
const plate = (revision: number, scene: ArenaScene, description: string, pins: readonly Pin[] = [], caveat?: string): Plate =>
  ({ revision, scene, description, pins, caveat });

const plates: Readonly<Partial<Record<number, Plate>>> = {
  1: plate(8376, 'stadium', 'The old Capitol sports arena had fallen into disrepair. Spectators still occupied its stands, looking down on an open field in bright sunshine.'),
  2: plate(9394, 'stadium', 'Spectators were present for this edition. Their interference led the Capitol to close the stands to the public after the Games.'),
  3: plate(8732, 'stadium', 'Without an audience, the playing area expanded from the central field into the surrounding stands.', [
    ['Field', 'The contest began on the open field.', 50, 49], ['Stands', 'The empty seating surrounded the field and became part of the arena.', 77, 31],
  ]),
  4: plate(7870, 'stadium', 'A storm passed over the old performance arena. Its entrance doors failed to close, so the hallways beyond the turnstiles became part of the Games.'),
  5: plate(8830, 'stadium', 'The edition returned to the Capitol Arena during a heat wave. The account reports the effects of the heat but gives no new arrangement for the field.'),
  6: plate(9527, 'stadium', 'The Capitol held these Games in its disused performance arena during an unusually cold summer.'),
  7: plate(9439, 'stadium', 'Rain left standing water on the exposed arena floor. The account describes the wet surface rather than a new arrangement of the building.'),
  8: plate(7594, 'stadium', 'The former performance arena remained in use. The author describes an exposed field with little cover.'),
  9: plate(7148, 'stadium', 'An oval field stood below the bleachers. A high wall separated the field and seating, but damage from the war had broken up its surface.', [
    ['Oval field', 'The sun reached the open ground.', 48, 50], ['Wall', 'A wall marked the edge of the field.', 71, 42], ['Bleachers', 'The seating beyond the wall offered shade.', 83, 31],
  ]),
  10: plate(9390, 'stadium', 'The fan edition identifies the location as the damaged Capitol Arena. It does not establish a complete building plan.'),
  11: plate(8143, 'island', 'A mountainous island replaced the Capitol stadium. Near the middle of the island, a clearing held three raised screens for the countdown.'),
  12: plate(7164, 'ice', 'On the arctic island, a narrow neck of land joined two larger land masses. The Games occupied the smaller one.'),
  13: plate(9395, 'island', 'The fan account sets the four-day Games on Alcatraz, a former prison island. Gulls appear in the account, and the sea figures in the ending. The source does not place individual prison buildings or give a route through them.', [
    ['Prison island', 'The former prison island is the setting for this edition.', 49, 47],
    ['Sea', 'In the final encounter Timbo falls into the water off the island. The article does not identify which stretch of shore.', 79, 69],
  ], 'Conceptual island and sea only. This is not the shape of Alcatraz or a plan of the prison.'),
  14: plate(6916, 'woodland', 'An electric boundary enclosed dense forest. With no island shoreline, the forest itself filled the playing area.'),
  15: plate(7128, 'desert', 'The article names a palm desert and records a sandstorm during the seven days of competition.'),
  17: plate(6903, 'wetland', 'The salt marsh experienced both drought and heavy rain. No locations for channels or individual pools are given.'),
  18: plate(9546, 'woodland', 'Rocky ground lay under the forest. The account describes a fire spreading through the woods.'),
  19: plate(8377, 'island', 'Several islands shared a lagoon. The changing tide periodically exposed crossings between them.', [
    ['Islands', 'Separate patches of land broke the surface of the lagoon.', 38, 44], ['Tidal crossing', 'Passages appeared between islands as the tide changed.', 60, 59],
  ], 'The article describes the tide, not the number, shapes or positions of the islands.'),
  20: plate(9608, 'woodland', 'Cliffs interrupted a snowy forest. Two falls in the account establish steep ground, but not where the cliffs stood.'),
  21: plate(9259, 'garden', 'Fruit trees grew in rows across rolling ground. The northern fields had more vegetables and fewer orchard trees; rows also followed the slopes on the eastern and western sides.', [
    ['Northern fields', 'Vegetables occupied more of the northern ground.', 50, 19], ['Orchard', 'Rows of fruit trees crossed the softer hills.', 48, 57], ['Side slopes', 'The account puts orchard rows against the mountainsides at either side.', 79, 47],
  ]),
  22: plate(9529, 'volcano', 'A volcanic eruption interrupted the forest Games. Falling debris and flows reached the wooded ground.'),
  23: plate(9221, 'cavern', 'The setting was a system of crystal caverns. Part of the cave collapsed during the Games; no passage-by-passage layout is recorded.'),
  24: plate(9258, 'wilderness', 'The article calls this a hot chaparral. Its account of wildfire supports an illustration of dry scrub, not a desert dune map.'),
  25: plate(9118, 'maze', 'A circular patch of grass interrupted the stone maze. Four openings connected that central clearing to the labyrinth.', [
    ['Cornucopia', 'It stood inside the grassy clearing.', 49, 50], ['Clearing', 'The starting ring occupied open ground within the maze.', 57, 40], ['Stone labyrinth', 'Four passages left the clearing in the cardinal directions.', 76, 60],
  ], 'The four exits are described. The paths beyond them are not reconstructed.'),
  28: plate(9607, 'mountain', 'Fog settled among dark crags, mountain slopes and boulder-strewn plains. The writer places the setting in northern Panem but gives no Panem map coordinates.'),
  30: plate(8407, 'woodland', 'The author sets these Games in a rainforest valley. The position of individual clearings and the course of the valley are not described.'),
  31: plate(7122, 'grassland', 'The setting is a hot savanna. The account includes a stampede and makeshift forts but does not locate the forts.'),
  32: plate(9518, 'industrial', 'The playing surface ran along the tops of linked electrical pylons, high above the ground. The source does not trace the network.'),
  34: plate(6934, 'woodland', 'The fan story takes place among redwoods. Its last encounter reaches into the trees, not a separately named sector.'),
  35: plate(9122, 'woodland', 'The article places the Games in forested taiga and includes a herd of musk oxen. It gives no route through the trees.'),
  36: plate(9595, 'ruins', 'The competitors entered ancient ruins. The article describes wildfires and venomous animals among the remains.'),
  38: plate(7297, 'woodland', 'Fast rivers ran through rocky forest. Trout and wild birds appear in the account; the rapids feature in its ending.'),
  39: plate(9146, 'wetland', 'Fog hung over the marshes during this edition. The record supports the wetland setting but not a chart of its waterways.'),
  40: plate(8805, 'grassland', 'The tall grass could conceal small objects. A flash flood crossed the grasslands late in the Games.'),
  41: plate(9413, 'island', 'Tropical islands were divided by open water. Sharks appeared between them on the second day.'),
  42: plate(9074, 'woodland', 'The fan article identifies a bamboo forest as the setting of the nine-day Games.'),
  43: plate(9623, 'woodland', 'Blizzards and avalanches swept through snowy pine forest. The source does not locate the individual slides.'),
  44: plate(9632, 'coast', 'The setting combined coastal cliffs, pines and mountains. The account places pines on the western side of the cliff and describes a stone colosseum around the starting platforms.', [
    ['Coastal cliff', 'The arena stood on a cliff by the sea.', 59, 64], ['Pine forest', 'The west side of the cliff was wooded.', 25, 50], ['Colosseum', 'Pillars and stone walls surrounded the ring of starting platforms.', 54, 42],
  ]),
  49: plate(9422, 'mirrors', 'Shifting glass mirrors and changing lights continually altered what the tributes could see. A fixed maze plan would misrepresent this account.'),
  50: plate(9605, 'meadow', 'The fan account compares the arena to an eye. A flowered meadow formed the iris, with woods on one side and a snow-covered volcanic mountain on the other.', [
    ['Meadow', 'The Cornucopia sat in the grass at the center, like the pupil of the eye.', 51, 50], ['Woods', 'Forest lay beyond one end of the meadow.', 23, 32], ['Volcano', 'The snowcapped mountain on the opposite side erupted during the Games.', 77, 66],
  ]),
  51: plate(9357, 'ruins', 'An abandoned hospital stood within cold woods. The fan writer describes both the building and its surroundings, not a floor plan.'),
  52: plate(9551, 'woodland', 'Cold pine forest surrounded a barren field. The Cornucopia stood in the central opening.', [
    ['Clearing', 'A bare field in the middle held the Cornucopia.', 50, 51], ['Pine forest', 'The woodland surrounded the central field.', 76, 32],
  ]),
  53: plate(9524, 'grassland', 'Grain grew under a circular dome. A flat clearing around the central Cornucopia interrupted the fields, and severe storms passed across them.'),
  54: plate(9570, 'billiards', 'The arena resembled a colossal pool table. Long grass broke up the playing surface, and pockets opened into passages under its rim.', [
    ['Playing surface', 'The green extended across the plateau.', 48, 50], ['Pockets', 'Openings at the edges were described as caves.', 78, 34], ['Outer rim', 'The account connects the pockets by tunnels around the perimeter.', 68, 71],
  ], 'This is an analogy to a pool table, not a survey of the caves.'),
  55: plate(9564, 'industrial', 'A strip of roads and rail lines crossed the middle of a long island. A wooded slope rose on its northern side; a cliff dropped to the ocean in the south.', [
    ['Wooded slope', 'The forest rose toward the northern edge.', 51, 22], ['Transport strip', 'Roads and railway tracks intersected across the middle.', 48, 51], ['Coastal cliff', 'The southern cliff overlooked cold ocean water.', 56, 79],
  ]),
  56: plate(9525, 'coast', 'The fan account calls its setting Acid Beach and describes the tributes starting on platforms. The name alone does not establish what made the beach acidic.'),
  57: plate(9549, 'garden', 'In a garden enlarged to insect scale, a shed lay southwest of the northern starting ground. Giant ant hills dotted the garden.', [
    ['Starting ground', 'The Cornucopia lay at the far northern end.', 51, 22], ['Garden', 'Giant plants and scattered ant hills dwarfed the tributes.', 55, 51], ['Shed', 'The shed stood toward the southwest.', 26, 74],
  ]),
  58: plate(9548, 'dark', 'There was no daylight in this open arena. The Cornucopia sat in the middle of ground that varied from smooth stone to jagged gravel; moving spotlights appeared in the finale.'),
  59: plate(7338, 'ruins', 'Trees grew through the ruins of a town. The starting place was a roofless stone building in its center; steeper wooded hills enclosed the town.', [
    ['Roofless building', 'The Cornucopia stood inside the central ruin.', 51, 48], ['Power plant', 'The article puts a disused plant at the south end of town.', 53, 72], ['Pine hills', 'The forest thickened beyond the streets.', 79, 31],
  ]),
  60: plate(6762, 'cavern', 'The fan account describes caves in a glacier. Sound travelled through this setting during a sonic surge; the article supplies no cave survey.'),
  61: plate(6776, 'woodland', 'A carpet of fallen leaves covered the autumn forest floor, making footsteps audible.'),
  62: plate(7621, 'industrial', 'Disused factories formed the playing ground for eight days. The account describes dogs roaming the complex, not a plan of the individual buildings.'),
  63: plate(7817, 'mountain', 'Pines grew on the rocky hills. Rockslides and hail changed the conditions underfoot.'),
  64: plate(8944, 'volcano', 'Rainforest grew beneath an active volcano. The eruption sent streams of lava through the lower ground.'),
  65: plate(8945, 'island', 'Waterfalls fed streams in the interior of a tropical island. Sandy and rocky beaches gave way to shallow reefs offshore, followed by deeper water.', [
    ['Interior falls', 'Several waterfalls fed rivers and ponds.', 46, 43], ['Shore', 'Coconut palms lined sandy and rocky beaches.', 66, 60], ['Reef', 'Coral occupied the shallows before the seabed dropped away.', 81, 72],
  ]),
  66: plate(8995, 'grassland', 'Wheat fields were part of the rugged plains. The article places a wildfire in the southwest and records a cliff without assigning it a location.'),
  67: plate(9083, 'desert', 'Red-rock canyons surrounded a patch of cracked earth with the Cornucopia at its center. A few streams crossed the dry landscape.'),
  68: plate(9600, 'ice', 'The starting platforms and Cornucopia stood on a frozen lake in the middle of a barren tundra.', [
    ['Frozen lake', 'The Cornucopia and platforms stood on ice.', 50, 51], ['Tundra', 'Treeless, snowy ground stretched away from the lake.', 77, 34],
  ]),
  69: plate(9565, 'desert', 'Yucca and scrub grew between mounds of boulders. The hilly desert included caves and rock overhangs rather than uninterrupted sand.'),
  70: plate(9403, 'flood', 'A dam stood above a forested valley. When an earthquake broke it, the shallow stream below was overwhelmed by floodwater.', [
    ['Dam', 'The Cornucopia stood in front of the dam.', 46, 25], ['Stream', 'A rocky stream ran down the valley behind the starting area.', 50, 53], ['Valley forest', 'The flood spread through the wooded low ground.', 68, 75],
  ]),
  71: plate(8561, 'woodland', 'Snow lay in the boreal forest. The arena description puts the starting ring near the northern perimeter, and the narrative follows Johanna beyond a central lake.', [
    ['Starting ring', 'The platforms surrounded the Cornucopia near the northern edge.', 49, 23], ['Central lake', 'The account distinguishes the lake from the hills and tree line.', 52, 52],
  ]),
  72: plate(8974, 'wetland', 'Murky water surrounded the clearing. Rivers and marshes lay to the north; a strip of land extended south from the Cornucopia into a wooded swamp.', [
    ['Marshes', 'Rivers and low vegetation occupied the northern ground.', 49, 23], ['Wet clearing', 'The Cornucopia stood in a soggy clearing amid water.', 52, 49], ['Wooded swamp', 'South of the clearing, the ground gave way to muddy, dense woodland.', 48, 76],
  ]),
  73: plate(9076, 'ruins', 'The Cornucopia looked like scrap in an overgrown city park. Floodwater covered stretches of street; beyond the ruined neighborhoods were evergreen woods and snowy mountains.', [
    ['Overgrown park', 'The fan account places the scrap-like Cornucopia in the park.', 49, 48], ['Flooded streets', 'Beyond the clearing, water covered whole blocks in places.', 66, 56], ['Mountain rim', 'Evergreen forest and a snowy range surrounded the city.', 81, 29],
  ]),
  74: plate(9616, 'woodland', 'The fan version places the starting plain in the north. A grain field lies west, and the lake in front of the Cornucopia drains into a stream on the east.', [
    ['Starting plain', 'The Cornucopia stood on hard-packed earth near the northern end.', 51, 25], ['Grain field', 'The ground sloped west into grain and tall grass.', 23, 53], ['Lake and stream', 'The lake fed a stream along the eastern side of the arena.', 75, 56],
  ]),
  75: plate(7833, 'clock', 'On a crater island, a ring of salt water separated the sandy central islet from the outer shore. Twelve spokes linked the islet to shore, and twelve sectors kept time around it.', [
    ['Central islet', 'The Cornucopia stood on the sand.', 50, 50], ['Salt water', 'A pool surrounded the islet.', 61, 57], ['Spokes and sectors', 'Twelve spokes reached toward the shore and the timed sectors.', 75, 32],
  ]),
};

// Edition 16's infobox names a cage above tunnels, but its narrative describes canyon valleys.
// Do not combine these into one arena. The nine victor-list-only entries contain no venue at all.
export function fanArenaCoverage(entry: FanChronicle): 'mapped' | 'illustrated' | 'name-only' | 'unavailable' {
  const p = plates[entry.year];
  if (!entry.arena || entry.coverage !== 'edition') return 'unavailable';
  if (!p || p.revision !== entry.source.revisionId) return 'name-only';
  return p.pins.length ? 'mapped' : 'illustrated';
}

export function curatedFanArena(entry: FanChronicle): ArenaStudy | undefined {
  const coverage = fanArenaCoverage(entry);
  if (coverage === 'unavailable' || coverage === 'name-only') return undefined;
  const p = plates[entry.year]!;
  return { year: entry.year, continuity: 'fan', title: entry.arena!, scene: p.scene, mode: p.pins.length ? 'diagram' : 'setting',
    basis: 'fan-story', description: p.description,
    caveat: p.caveat ?? (p.pins.length ? 'Schematic only. Markers show relationships, not measured positions.' : 'Setting illustration; no layout is implied.'),
    landmarks: p.pins.map(([label, detail, x, y]) => ({ label, detail, x, y })),
    sources: [{ title: entry.source.title, url: entry.source.url, revisionId: p.revision }],
  };
}
