# The Hunger Games Archives: fan chronology

This dataset describes **one fan-authored continuity**. It neither verifies nor supplements a book-canon record. Names, invented arenas, alternate outcomes and even details that resemble the novels are claims by wiki contributors. Games/year is a navigation key, not an instruction to merge people. A roster ID denotes one appearance in this continuity only.

The [wiki introduction](https://the-hunger-games-archives.fandom.com/wiki/The_Hunger_Games_Archives_Wiki?oldid=8157) identifies it as fan-made and unfinished. We read its [tribute index](https://the-hunger-games-archives.fandom.com/wiki/The_List_of_Tributes?oldid=8855), [victor index](https://the-hunger-games-archives.fandom.com/wiki/List_of_Victors?oldid=9567) and every numbered title from [the 1st Games](https://the-hunger-games-archives.fandom.com/wiki/1st_Hunger_Games?oldid=8376) through the 75th. The original articles and their histories belong to **The Hunger Games Archives Wiki contributors** ([CC BY-SA, per the wiki’s rightsinfo API](https://www.fandom.com/licensing)). Data consists of compact extracted facts, original editorial notes and links to pinned revisions, not copies of the stories.

## Import and verify

Run from the repository root (Python 3.9+; standard library only):

```sh
python3 scripts/fan-chronicle/import_chronicle.py --check    # compare files with local cache or latest available revisions
python3 scripts/fan-chronicle/import_chronicle.py --refresh  # explicitly fetch latest and regenerate; inspect diffs
python3 -m unittest discover -s scripts/fan-chronicle -p 'test_*.py'
npx tsx --test scripts/fan-chronicle/schema.test.ts
npm run validate
```

The MediaWiki client uses `action=query`, `prop=revisions`, `rvslots=main`, revision ID/timestamp/content and `redirects=1`. It queries ten titles at a time, pauses between requests and backs off for transient errors. The cache is outside the repo (`~/.cache/panem-fan-chronicle`, overridable with `PANEM_FAN_CACHE`). Readers make no requests to Fandom. Revision changes preserve editorial notes but flag them for review in the import conflict report; they are not silently reassigned to a new draft. Revision-pinned manually reviewed exceptions are likewise not carried across article edits.

## Provenance and curated corrections

`provenance.json` is a sidecar manifest for the importer. It records the importer name and version, each record's source title, pinned revision, source timestamp, cache identity, generated fields, and curated fields. It is build input only; the runtime data payload does not include it.

`overlays.json` holds hand corrections separately from imported facts. An overlay entry names the curated value, the last imported base value, and the source revision where that base was seen:

```json
{
  "version": 1,
  "records": {
    "fan-game-004": {
      "arena": {
        "value": "Curated arena description",
        "baseValue": "Imported arena description",
        "baseRevisionId": 9122,
        "note": "Why the correction was made"
      }
    }
  }
}
```

Only `arena`, `victors`, `roster`, `sections`, and `summary` can be overlaid. Record IDs, years, titles, and source attribution stay importer-owned so pinned CC BY-SA revision links remain accurate. On refresh the importer preserves overlays and editorial notes. If the source revision or imported value moves away from the recorded base, `import-conflicts.json` reports the record, field, old imported value, refreshed imported value, revision, and review action. After reviewing, update the overlay base or pass `--replace-curated` for a deliberate one-run replacement.

## Snapshot and boundaries

* **75 years, 66 nonempty edition articles.** Game 26 has an [empty revision](https://the-hunger-games-archives.fandom.com/wiki/26th_Hunger_Games?oldid=9550); the edition titles for 27, 29, 33, 37 and 45–48 were absent. These nine records are labeled `victor-index`. They contain only the index's named victor, district, age and winning placement, not an invented roster or plot.
* **1,594 named appearances** (includes nine winner-only rows). The source supports 1,246 single ranks and 70 grouped ranks. An unstated rank is null, not “did not place.” An explicit range never assigns an individual exact rank. Empty fields and headings are not evidence. Original, revision-checked narrative notes are present for all 66 edition articles; 398 section links include 11 editions with substantive dedicated reaping headings. Accounts can mention reapings in other sections or introductory text.
* Roster columns are identified by their header, not ordinal position; mentor and score tables do not produce participants. No generic District Boy/Girl placeholders are invented. Game 44 names three people in prose, not a full field. Game 49’s table has names in only ten districts. Game 50’s table has 48 names, but its prose and rankings identify two others who were replaced or selected as substitutes; all 50 are retained. Ages are not inferred. Game 74 has two winners; Game 75 has no winner.
* An infobox supplies the winner independently of the roster, and a ranking line is attached only to a clear identity. The source sometimes disagrees with itself. For instance Game 4’s infobox and placement list give its winner different surnames. The Game 68 table calls the male tribute from District 6 “Titus,” but the infobox calls the winner “Justin Mech”; we do not assert they are the same person. Multiple book/film rankings are **not** merged; only their shared explicit rank/name pairs are stored, with separate source links for the alternatives. Wikilink display names are preserved; changed labels can leave a rank unresolved.
* We use the **edition article** when available. The victor and district tribute indexes contain conflicting versions, including a different first victor in the victor index than in the first edition’s article. We do not combine these sources into a putative master roster. The original source remains accessible on every record and is the place to read its full narrative, unparsed rows, ambiguous variants and revision history.
