# Reddit map notes: non-contiguous Panem

Source: ["Map I made of Panem"](https://www.reddit.com/r/Hungergames/comments/1yiq01d/map_i_made_of_panem/) by u/blakhawk12, posted December 11, 2026. At capture, the post had 4,673 points and 258 comments. These notes reflect the post and its highly scored replies. Treat them as informed fan cartography, not settled canon.

## Main lesson

The strongest reaction favored a non-contiguous Panem. Readers praised the map because the districts appeared as small inhabited areas separated by wilderness. The top comment, with 2,627 points, described them as "dots on a map surrounded by wilderness/wasteland."

That does not require deleting all borders. Use two geographic ideas:

- Inhabited geography: compact settlements, industrial sites, resource hinterlands, and rail corridors.
- Claimed geography: large administrative regions that the Capitol may draw on propaganda maps.

Default to inhabited geography when the goal is book logic. Offer continuous borders as a Capitol-map overlay when the goal is visual clarity or in-world propaganda.

## Why the non-contiguous reading convinced people

- Reaping logistics: each district seems to gather its children in one central square. Districts the size of several modern states would make that impractical without the books describing mass travel.
- Victory-tour travel: the train journey in *Catching Fire* includes long travel times and a refueling stop even between nearby districts. That implies distance and empty land.
- Capitol control: isolated settlements are easier to monitor and harder for rebellions to coordinate across.
- The Covey: nomadic groups only make sense when travel routes and open land exist outside settled district cores.
- District 13 and refugees: people moving through woods toward 13 make more sense when fences and settled areas do not cover every border.
- Arenas: Panem needs space for at least 75 large arenas, plus whatever lodging or tourism infrastructure survives after each Games.
- Ruins: Snow describes passing dead and empty cities. Large gaps between settlements give those ruins somewhere to exist.
- Post-collapse scale: climate disaster, war, and social collapse likely reduced the human population. Small population centers fit the setting better than dense state-like territories.

## Land, water, and infrastructure

- The original poster modeled about 70 meters of sea-level rise, the approximate maximum from ice melt, with Floodmap. The coastline should look altered. Do not trace the modern United States outline unchanged.
- Panem occupies North America, not only the modern United States. Either include parts of Canada and Mexico or explain why the map scope stops at former US borders.
- Rail should carry the visual structure of the map. Districts connect to the Capitol through corridors crossing wilderness.
- Existing railroad alignments are a better base for future rail than interstate highways because trains need shallow grades. Interstates are an acceptable rough proxy when no rail data exists, but label them approximate.
- The Capitol rail network can explain both political control and travel time. A thin line through large empty space communicates the setting faster than another polygon.
- Dead cities, ruins, and arenas belong in the wilderness layer. They make the empty space meaningful rather than blank.

## District size and placement

Use different footprints for population, production, and jurisdiction.

- Most district populations can live in compact settlements near factories, mines, dams, barracks, or ports.
- Agriculture and resource districts need larger working hinterlands. Commenters repeatedly named Districts 7, 9, 10, and 11. District 4 may also need a large maritime zone.
- District 9 and District 11 especially need room for grain, fields, orchards, and farm hamlets. Their population centers can stay compact while their productive land spreads outward.
- District 12 can remain small and walkable. West Virginia or wider Appalachia fits the coal seams and the book's Appalachian reference. Commenters debated the exact county.
- District 2 should probably sit near Colorado Springs and Cheyenne Mountain if the Nut alludes to NORAD. Several readers thought the posted map placed it too far north.
- The Capitol placement around Salt Lake City received support because the city sits immediately west of the Rockies. Denver remained a common alternative. Treat the exact city as theory.
- District 7 fits the wet, forested Pacific Northwest. Western Washington received specific support because of timber, sawmills, ports, rail, and Johanna's water torture.
- District 4 in the posted map used San Francisco and the flooded Central Valley, giving fishing access to the open sea and shallow water. Other readers argued for different coasts. Canon evidence is thin.
- District 1 in Montana was disputed. If it stays there, explain the connection through minerals, gems, or luxury manufacturing rather than assuming luxury belongs there.
- District 5's large footprint in the posted map was questioned. A large power district can make sense when solar or hydro infrastructure needs land, but the map should say so.
- District 13 around upstate New York appeared in the thread, but there was no strong consensus. Its graphite, nuclear weapons, mountains, and surviving military infrastructure should drive the choice.

The thread also warned against over-rationalizing the economy. District specialization is political control: each district depends on the Capitol because no district can survive alone. Efficiency is secondary.

## Visual and interaction lessons

- Do not rely on color alone. A colorblind reader explicitly asked for district numbers. Keep direct number labels visible at every zoom level.
- Use empty space as information. Wilderness should dominate the map visually. Filling the whole landmass with district colors hides the point.
- Separate layers beat one dense map. Useful layers are inhabited areas, resource hinterlands, Capitol claimed borders, rail, ruins, arenas, pre-collapse borders, elevation, and flood extent.
- Use zoom-dependent detail. At low zoom, show district symbols or compact labels. At high zoom, reveal settlement footprints, hinterlands, rail corridors, and ruins.
- Use a scale reference or travel-time labels. Readers praised the posted map because its scale felt plausible.
- Avoid accidental shapes. The original poster used county coloring, which produced awkward district outlines. Hand-authored SVG shapes should look intentional or be labeled approximate.
- Keep uncertainty visible. Exact district placement is speculative. Geometry should carry `canon`, `fanon`, or `theory` status, and possibly a confidence note.
- If continuous borders appear, label them as a Capitol administrative or propaganda map. That preserves the familiar official look without presenting it as the inhabited reality.

## Application to this project

The current SVG in `src/features/map/panem-map.svg` uses large contiguous regions. That makes the districts readable, but it conflicts with the thread's strongest lesson.

Recommended direction:

1. Keep the existing contiguous map as an optional "Capitol administrative map."
2. Create a default "inhabited Panem" map with altered coastlines, compact district cores, large wilderness areas, and rail connections.
3. Add larger production zones for Districts 4, 7, 9, 10, and 11. Render them differently from population centers.
4. Add empty-space points of interest: arenas, ruins, dead cities, fences, and possible rebel routes.
5. Add layer toggles rather than forcing one interpretation.
6. Keep the numbered district badges. Improve contrast and test them for colorblind readability.
7. Extend district geometry data so each feature can say what it represents: population center, production hinterland, claimed territory, rail corridor, ruin, or arena.
8. Add a source or confidence note to every disputed placement.

## Acceptance checklist

A redesigned map succeeds when:

- Most of the visible land is wilderness, ruins, water, or unincorporated space.
- Districts do not touch each other in the default view.
- Rail lines visibly connect the Capitol to isolated district centers.
- Agricultural and resource districts have larger production zones than urban or industrial districts.
- District numbers remain readable without relying on color.
- Continuous borders appear only in a clearly labeled administrative or propaganda layer.
- The coastline reflects sea-level rise rather than the modern coastline.
- Every disputed placement carries source or confidence metadata.
