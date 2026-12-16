# Wireframes — Panem

Three layout options for the app shell. Pick one (or mix).

Legend: `·` badge = canon (gold) / fanon (silver) / theory (hollow)

---

## Option A — Command Center (my recommendation)

Map is the hero. Everything else orbits it.

```
+------------------------------------------------------+
| ⌂ PANEM ARCHIVES          [🔍 Search tributes...]    |
+------------------------------------------------+-----+
|                                                |     |
|                   PANEM MAP                    | D-12|
|        (zoomable SVG, click districts)         | coal|
|                                                |     |
|   ○────○────○────●════○────○────○              | VIC-|
|   D1   D2   ... D12 selected                   | TORS|
|                                                | •Kat-|
|                                                | niss|
|                                                | •Peeta|
+------------------------------------------------+-----+
| TIMELINE  |1|---|25|---|50|----[74]-|75|  slide to pick game  |
+-------------------------------------------------------------+
```

Click district → right panel swaps to district view (victors, industry, latest tributes).
Slide timeline → map highlights districts of that game's victor; panel swaps to game view.

**Game view (replaces right panel or expands full width):**

```
74TH HUNGER GAMES · arena: forest
+--------------+----------------------------------------+
| T   R I B U T E S  (grid, grouped by district)        |
| [D1][D1][D2][D2]...[D12 Katniss][D12 Peeta]           |
+--------------+----------------------------------------+
| ELIMINATIONS                                          |
| 24th ... → 3rd Cato · killed by wolf mutts            |
|  2nd Clove · killed by Katniss                        |
|  1st Katniss · VICTOR 🏆    1st Peeta · VICTOR 🏆      |
+-------------------------------------------------------+
```

**Person profile — "score sheet" (modal or panel):**

```
+------------------------------------------+
| KATNISS EVERDEEN ·        D12 ·       [X]|
|------------------------------------------|
| GAMES      PLACEMENT   KILLS             |
| 74th       1st (V)     4 — Glimmer,      |
|                        Marvel, Cato*,... |
| 75th       survivor    1                 |
|------------------------------------------|
| KILL LOG                                 |
| 74th · Marvel — spear, avenging Rue      |
| 74th · Cato  — arrow (mercy)             |
+------------------------------------------+
```

**Pros:** map always visible = core identity; panel context swaps feel fast; scales to mobile (panel becomes bottom sheet).
**Cons:** detail views are narrow; heavy data (75th's 48 tributes) may need full-width mode.

---

## Option B — Page-based

Classic site: map is one page among several. Simpler, less "wow".

```
+------------------------------------------------------+
| PANEM ARCHIVES   Map | Games | Districts | Search    |
+------------------------------------------------------+
|                                                      |
|                 [page content]                       |
|                                                      |
+------------------------------------------------------+
```

**Pros:** easiest to build; each page gets full width.
**Cons:** loses the "everything on one screen" feel; timeline/map interplay weaker.

---

## Option C — Map-overlay (map always full screen, UI floats)

```
+------------------------------------------------------+
|            FULL-BLEED PANEM MAP (zoomable)           |
|                                                      |
|  [floating cards slide in over map]                  |
|  ┌─ D-12 ─────────┐                                  |
|  │ Victors: ...   │                                  |
|  └────────────────┘                                  |
|                                                      |
| bottom: timeline strip (always visible)              |
+------------------------------------------------------+
```

**Pros:** most immersive, cinematic — very "Capitol broadcast".
**Cons:** cards cover the map; harder to read long data; more layout edge cases.

---

## Recommendation

Option A. Map stays the identity, detail panel gives real reading room,
timeline ties it together. Cards-on-map (C's idea) can be layered into A
later for flavor.

## Shared pieces (all options)

- **Search bar** (top, always present): fuzzy name match → person score sheet
- **Badge dot**: gold/silver/hollow next to any name or fact
- **Score sheet**: person's games, placements, kills given/received
- **Elimination timeline**: placements list with `killedBy` links — click a
  killer's name → their score sheet
