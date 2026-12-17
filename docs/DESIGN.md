# Panem.io — Design Doc

## Current edition

Home shows search, the atlas and a continuous timeline of Games 1–75 along the bottom. Scroll or swipe the timeline to reach another year. The edition switch sits inside the lower-right corner of the map, leaving the space below the search header for the drawing. Explore opens the indexes, the fan archive, and the reading room; the District 12 feature and quiz live there. The district map preserves the original shared borders. The North America edition uses a different projection and shows settlements, production zones and rail corridors; the two drawings cannot be overlaid. On a phone, the map stays above the selected record. Scroll down or use the reading link beneath the map to reach the file; links within a file take you to the next record’s heading.

Science Gothic headings and brass rules carry through from map labels to record pages. The map uses numbered regions, and source labels are written out where the distinction matters. District records lead with the district industry, then list victors, tribute appearances and other people on file. Character records lead with human portrait studies. Documented details are cited; the illustrated likeness itself is an interpretation. Objects and identifying marks are secondary.

Use one portrait study per identity: the same human illustration, palette and crop in the index, roster, and dossier. Use the same fine rule and small imprint on character art.

On a Games route, the map slot follows the selected year. Prefer a sourced arena diagram to the national map only when the record supports it. A setting study is not a floor plan. Label the source continuity, leave uncertain geography unresolved, and allow a return to Panem. Show recorded elimination order from earliest to latest without inventing days or a precise order inside an unresolved group.

Game files separate the reaping, arena events and outcome when sources describe them. A year with no file still has a URL and stays on the timeline. Fan-written Games from The Hunger Games Archives Wiki are printed in full on the year page, with a separate source label and revision. `/field-notes/` lists those accounts without adding them to the book rosters.

## Original design brief

The sections below describe the project’s initial plan, retained for context. For current commands, routes and deployment instructions, see [the README](../README.md).

## Stack

- Vite + React + TypeScript (SPA)
- CSS Grid app shell, custom SVG map
- zod for schema validation (the contract)
- Static JSON data, bundled at build time — no backend in v1

## Data contract

`src/types/schema.ts` — zod schemas, source of truth. Generates TS types.
Every data file validates at build time; bad data fails the build.

```ts
type Source = "canon" | "fanon" | "theory";

Game:     { id, name, era, year, victorIds: string[], arena?: string,
            placements: Placement[], source, uncertain?: string[] }
Placement:{ tributeId, place?, placeMin?, placeMax?, timeOfDeath?,
            killedBy?: string, causeOfDeath?, uncertain?: string[] }
Tribute:  { id, name, districtId, gameId, age?, bio?, personId?, source,
            uncertain?: string[] }
District: { id, name, industry, region, placementNote?, svgPathId, source,
            uncertain?: string[] }
Person:   { id, name, districtId, gamesWon: number[], bio?, source,
            uncertain?: string[] }

Search:   person/tribute names indexed at build time → client-side fuzzy search
          (data is small; no server needed). Person profile = "score sheet":
          games played, placement, kills list, kills received, district.
```

- `Placement.place` — exact rank when canon gives one. Use `placeMin` and
  `placeMax` when canon gives only a range, such as a Cornucopia bloodbath group.
  Leave all three absent for survivors of the 75th Games and pre-arena deaths.
- `killedBy` is a `tributeId` when known → lets the UI build a kill graph
  ("Semel killed Vee, Cicely, Ganner") and derive kill counts per tribute.
- `timeOfDeath` as recorded ("1 hour, 39 minutes") — normalized to seconds in
  JSON, formatted for display.
- `placements` ordered by place → the game view renders the sequence of kills
  as an elimination timeline for free.

Rules:
- IDs everywhere (`"katniss-everdeen"`), never names as keys.
- `source` on every record → drives the canon/fanon/theory badge.
- One file per game: `data/games/001.json`. One file per district: `data/districts/12.json`.

## Access layer

`src/data/api.ts` is the ONLY file that knows where data comes from.

```ts
getGame(74)      // today: import("../data/games/074.json")
                 // later: fetch("/api/games/74") — components unchanged
```

Components never import JSON directly.

## Data pipeline

```
scripts/scrape/  →  data/  →  zod validate  →  bundle
 (run by hand)   (source of truth)   (build gate)
```

- Scraper uses Fandom's MediaWiki API (`/api.php?action=parse`), not HTML scraping.
- Facts only (names, placements, victors). Bios written by us — no copied prose.
- Re-run manually when we want fresh data. Runtime never touches the wiki.

## Folder layout

```
src/
  types/schema.ts      # contract
  data/api.ts          # access layer
  data/games/          # one file per archived game
  data/districts/
  data/people/
  data/fan-chronicle/
  features/
    archive/           # shared record derivation, formatting and routing helpers
    character-art/
    district/
    engagement/
    fan-chronicle/
    field-notes/
    game/
    home/
    index-pages/
    map/
    person/
    search/
    timeline/
  components/          # shared primitives
  config/
  lib/
  styles/
scripts/
  scrape/              # dev-time wiki importer
  fan-chronicle/
  og/
  seo/
functions/
  api/                 # Cloudflare Pages Functions
```

## App shell (CSS Grid)

```
+----------------------------+-----------+
|         MAP (zoom)         |  DETAIL   |
|                            |  PANEL    |
+----------------------------+-----------+
|            TIMELINE                    |
+----------------------------------------+
```

## Visual direction

- Dark, gritty Capitol theme; gold/red accents
- Hunger Games–style typography (stencil/serif display font for headings)
- Small badge styles: canon (gold dot), fanon (silver), theory (hollow)

## Map interpretation

The inhabited map is interpretive. It shows altered coastlines, compact settled cores, production hinterlands for resource districts, rail corridors, and optional ruins or routes. It does not show surveyed canon borders. Exact district locations, flood extent, and wilderness features remain uncertain; labels and source badges must keep that visible. Research basis and future layer guidance: `docs/MAP-BORDER-RESEARCH.md`.

## Agent task split (no shared files → parallel work)

1. **Contract + seed data** — `types/schema.ts`, `data/api.ts`, a few hand-written
   canon files (74th, 75th games) as reference shape. DONE FIRST, alone.
2. **Map** — `features/map/` SVG district shapes, zoom, click → district panel.
3. **Timeline + game view** — `features/timeline/`, `features/game/` incl. kill timeline.
4. **District view + badges** — `features/district/`, `components/Badge`.
5. **Person profile + search** — `features/person/`, `features/search/` score sheet.
6. **Scraper** — `scripts/scrape/` imports games 1–75 from the wiki API.
7. **Theme** — fonts, colors, grid shell polish.

Dependency: 2–7 all depend on 1. After 1 lands, run 2–7 in parallel.

Wireframe options for the front-end: see `WIREFRAMES.md`.

## Engagement loop

The archive has to be useful before people will return. Reference content brings the first visit: a fan wants to settle a question about a victor, district, or death. Dense links turn that answer into a rabbit hole. Daily and collection mechanics only amplify that core.

V1 loop:

1. Trigger — the Daily Reaping offers one question per day.
2. Action — answer in under a minute; no account.
3. Reward — immediate feedback, a linked archive record, and a streak.
4. Investment — the archive passport stores opened records in local storage. Unopened threads and random records point to the next click.

The daily pool is generated from archive data and rotated by question type. Tribute, placement, killer, age, district, victor, and game-history questions appear on a weighted cycle so one format does not dominate. Questions skip facts marked as uncertain when the answer depends on them.

Shareable record URLs let fans send pages to each other and use browser back through a rabbit hole. Community corrections, submissions, comments, and notifications need accounts or a backend later.

The loop fails if the archive stays shallow. Content completeness is a retention feature. The canon-detailed game files are the 10th, 50th, 74th, and 75th Games; most other years are represented only through victor records until reliable data exists.

## Later (not v1)

- D1 only if user accounts/favorites/submissions appear
