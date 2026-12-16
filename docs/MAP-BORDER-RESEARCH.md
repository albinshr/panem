# Map border research

Source: [r/Hungergames, “Why Are the Borders Like That?”](https://www.reddit.com/r/Hungergames/comments/1y6lkz3/why_are_the_borders_like_that/). The raw capture is stored at `docs/research/reddit-thread-1y6lkz3.json`.

Thread metadata: post `1y6lkz3`, 1,680 points, 150 comments including replies, posted by SorcererestSorcerer on 27 November 2026. Scores quoted below are capture-time scores. Reddit comments are community evidence, not canon by themselves. Their value here is that they show where the map confuses readers and which interpretations need labels.

## The question

> Every version of this map I can find has these weird gaps between the borders? It seems to be an intentional detail and not just an aesthetic choice. Is there literally a giant web of unclaimed land separating all the districts, or does it represent something else? How am I meant to interpret this?

## Well-supported readings

### Unused land exists outside district fences

The strongest book-based summary came from cara1888, comment `19t96nctif7z9`, score 434. The comment cites Katniss and Gale hunting beyond the District 12 fence, Bonnie and Twill traveling through wild country after fleeing District 8, and the Avox captured in the woods. These examples support unused or lightly controlled land outside the settled district areas.

Product consequence: the site should not describe district polygons as exact settled territory. Even where the SVG shapes touch for visual clarity, the interface needs to say that the real geography includes wilderness and uncertain space.

### District populations look much smaller than the map shapes

The highest-scored size correction came from novangla, comment `19t9aejrdqski`, score 425. It argues that many districts are closer to towns, cities, or industrial regions than to huge present-day states. A reply from Illiad7342, comment `19t9wwy2n64o3`, score 56, cites District 12's population of about 8,000 people. Another reply from nimzoid, comment `19t9d7e7l9pur`, score 168, describes the maps as a way to make Capitol control look total.

Product consequence: use language such as “control zone” or “archive map” for the polygons. Reserve “settlement,” “town,” or “population center” for a separate layer that can be smaller and more precise.

### Separation helps the Capitol control the districts

Several comments read the gaps as political geography. Lenin_Fink's top-level comment `19t95pc4ncxlx`, score 1,521, says direct movement from one district into another would undermine Panem's design. A deleted user's comment `19t96vfwpy61u`, score 72, says unclaimed land keeps districts alienated and makes communication harder.

Product consequence: the gaps should be explained as part of the Capitol's control system. They are not only empty space or a strange drawing choice.

## Contested or speculative readings

### Traps, mines, and arena machinery

Lenin_Fink first said the trapped-border idea was implied in `Mockingjay`, then corrected the citation to `Catching Fire` in comment `19t965de2utr5`, score 90. Harddaysnight1990 disputed the trap reading in comment `19t9pf91l5q1u`, score 36, pointing out that Bonnie and Twill faced ordinary wilderness dangers such as terrain, animals, and poisonous food.

Product consequence: do not mark mined or trapped borders as canon. If the site uses that idea, label it as theory.

### Arenas in the in-between land

Comment `19ta0wwudt9us`, score 84, suggests that arenas may be built in the no man's land between districts. cara1888's comment also connects unused land with arenas because tributes travel by hovercraft and old arenas become tourist sites. This is plausible, but the thread does not prove exact arena locations.

Product consequence: an arena layer can use this theory, but it needs separate styling and a theory badge. It should not share the visual authority of book-backed district or game records.

### Maps as Capitol disinformation

Some commenters read simplified maps as propaganda: they make Panem look fully controlled while hiding where people actually live. That fits the politics of the series, but the thread does not supply direct canon evidence that the Capitol knowingly publishes false district shapes.

Product consequence: the site can call its map an abstraction or control map. It should not claim that a specific fan or movie map is in-universe disinformation unless a canon source says so.

### One settlement model does not fit every district

District 12 seems small enough for one town, one school community, and one reaping square. Commenters note that District 11 is described as much larger and may need a different reaping system. Agricultural and industrial districts may also need more land than District 12.

Product consequence: avoid a universal “one city per district” claim. Use district-specific notes when evidence appears.

## Changes made from this research

- `src/features/map/map-insights.ts` now holds the reusable border interpretations, each with a confidence label: book-backed, strong inference, or theory.
- `src/features/map/MapInsights.tsx` renders those interpretations in the home panel with the source legend.
- `src/features/map/PanemMap.tsx` and `src/features/map/map.css` add a persistent “Capitol control map” note. The district strokes are dashed to show that the boundaries are approximate.
- `src/features/district/DistrictPanel.tsx` adds the same boundary caveat to each district archive page.
- `src/components/Badge.tsx` now gives canon, fanon, and theory dots accessible text labels.
- `src/index.css` completes the visual treatment for the home guide, search, timeline, record cards, quiz, and archive passport so the new material is readable.

## How to use this in future design

1. Treat the current polygons as broad control zones. Do not use them as precise canon boundaries.
2. Add settlement locations as points or small regions when evidence supports them. Do not shrink the existing polygons by guesswork.
3. Keep wilderness, travel routes, arenas, and border defenses in separate layers. Each layer needs its own source confidence.
4. Keep dashed, hatched, or otherwise incomplete boundary symbology in future redraws. Solid contiguous polygons imply surveyed certainty.
5. Add citations to the data schema before marking more geographic claims as canon. A `references` or `evidence` field would be more useful than hiding caveats in prose.
6. Keep movie-map geometry labeled as fanon or adaptation-derived unless a book source confirms it.

## Canon verification still needed

Before any of these claims receive a canon badge, check the books and record chapter references:

- `The Hunger Games`: District 12 population, the fence, Katniss and Gale hunting, and the Avox capture.
- `Catching Fire`: Bonnie and Twill's flight, the woods outside District 12, District 11's size, and any border or travel details.
- `The Ballad of Songbirds and Snakes`: Snow's train journey and the ruins he sees on the way to District 12.
- Arena transport and arena tourism references across the trilogy.

Page numbers should not be required because editions differ. Book and chapter references are enough.
