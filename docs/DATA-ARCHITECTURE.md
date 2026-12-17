# Data architecture

Date of source audit: 2026-12-16.

## Decision

Keep the curated archive in Git-backed JSON, validate it at build time, and publish static HTML and JSON through Cloudflare Pages. Do not add D1, KV, or R2 for read-only archive traffic.

Cloudflare's [Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/) makes static asset requests free and unlimited when they do not invoke a Function. `public/_routes.json` limits Function invocation to `/api/*`, so archive pages and assets stay static. Pages Functions are billed as Workers requests. A database would add reads, latency, operational failure modes, and moderation surface without making a curated reading archive faster.

## Cost model for 10,000 readers

If 10,000 readers each open 8 archive pages in a day, the site serves about 80,000 HTML pageviews plus static CSS, JavaScript, JSON, and images. Those requests are static assets and do not create per-request Pages charges.

`/api/event` is different. It is a Pages Function, so anonymous analytics events count toward Workers usage. Eighty thousand events in a day fit inside the current free 100,000 daily Workers request allowance, but leave little headroom. At higher traffic, sample analytics or reduce event types before paying for more traffic. Do not move archive reads into a database to solve a problem static files already solve.

File count is the harder limit. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) allow 20,000 files per site and 25 MiB per file on the Free plan. Paid plans can reach 100,000 files. The current production build has 5,871 files, including 1,846 route metadata files. The generated `public/images` tree has 1,760 files: 1,748 portraits and 12 story-object plates. Every prerendered route, share image, and metadata file adds to the same budget. Long-term growth needs a file budget as well as a byte budget.

## Content classes

| Class | Storage | Rule |
| --- | --- | --- |
| Book canon | `src/data/games/`, `people/`, `districts/` | Primary factual record. `basis` or `fieldBasis` is `book`. |
| Film and other adaptations | Same record fields when they describe the same entity | Use `film`, `stage`, `draft`, `companion`, or `adaptation`. Do not flatten conflicting versions into one unstated blend. |
| Inference | Same record, explicit label | `inference` means the archive is reasoning from evidence. `uncertain` records confidence separately. |
| Fan-written continuity | `src/data/fan-chronicle/` | Separate namespace and roster IDs. Never merge these people, victories, or placements into book statistics. |
| Fan theories | `src/data/theories/` | Editorial articles with verdicts, evidence, citations, and links to archive records. They never write into factual record fields. |
| Community discussion | External links | Link out. Do not bulk-import Reddit threads, blog comments, or forum posts. |

This split is deliberate. `source` is the legacy broad category, `basis` and `fieldBasis` identify the work or evidence behind a fact, and `uncertain` records whether the archive is confident. A fan theory can be well supported and still remain a theory. A book fact can be uncertain. Those are different axes.

## Current source audit

Both Fandom sources report `CC-BY-SA` through the MediaWiki rightsinfo API:

- [The Hunger Games Wiki](https://thehungergames.fandom.com/): 967 articles and 454,018 total pages. Its large page count includes user, blog, thread, and comment namespaces. Useful mainspace coverage includes characters, Games, locations, events, books, films, organizations, muttations, and concepts.
- [The Hunger Games Archives Wiki](https://the-hunger-games-archives.fandom.com/wiki): 358 articles, 1,181 total pages, and 549 images. This is a separate fan-written continuity, not a canon source.

The fan continuity import already covers every year from 1 through 75: 66 nonempty edition articles and 9 victor-index records. It stores 1,594 named appearances, compact roster facts, original editorial notes, section links, and pinned source revisions. It does not copy the full fan stories.

The Archives Wiki also contains character articles, district tribute tables, alliance pages, statistics pages, future-century Games, duplicate apostrophe titles, and contradictory variants. Treat those as supplemental fan-continuity evidence. Do not merge them into the edition roster automatically, because the wiki sometimes disagrees with itself.

The main Hunger Games Wiki has no curated mainspace theory category. Most theory material lives in user blogs and discussion threads, mixed with fan fiction and old speculation. Bulk importing those posts would create a rights, quality, and moderation problem. The better source model is a curated theory file written in our own words, with canon citations and outbound community links.

## Authoring format

Use one small JSON file per record. Keep the authoring data normalized enough to avoid copying facts, then compile reader-facing views at build time.

Current namespaces:

- `src/data/districts/*.json`
- `src/data/games/*.json`
- `src/data/people/*.json`
- `src/data/fan-chronicle/*.json`
- `src/data/theories/*.json`

Likely next namespaces:

- `src/data/works/` for novels, films, stage adaptations, companion books, and their publication metadata.
- `src/data/locations/`, `events/`, `creatures/`, and `concepts/` when those records have enough sourced material to be useful.
- `src/data/adaptation-notes/` if book-to-film comparisons outgrow `versionNotes` on Games records.

Do not start with a full entity-attribute-value claim graph. It would make every simple edit slower and harder to review. The existing record plus `fieldBasis` model handles most of the archive. Add per-field source references only for fields that actually attract competing evidence. Use separate rows or `versionNotes` when adaptations genuinely disagree.

`src/features/archive/graph.ts` is the narrow relationship layer, not a general ontology. It indexes primary district, Game, person, tribute, and placement edges once per immutable archive input, exposes duplicate/dangling diagnostics to validation, and keeps fan-written and theory node namespaces type-distinct so future references cannot silently affect primary victory or placement statistics.

## Coverage report

Run `npm run report:coverage` after changing data or before planning a source pull. The command reads only local JSON and writes:

- a maintainer-readable summary to stdout;
- machine-readable `reports/archive-coverage.json`, with `schemaVersion: 1`.

The report separates primary continuity, fan-written continuity, and theories. It counts namespaces, evidence labels, uncertainty, primary and fan coverage states, and citations. Its `gaps` list is the work queue: every row names a gap kind, record ID, local file, and maintainer note. Use it to find missing primary Games files, sparse Games records, uncertain victories or geography, fan years limited to the victor index, missing fan placements, and theory citations without pinned sources.

The report is informational, not a quality score and not a build gate. Schema/reference failures still belong in `npm run validate`; incomplete source coverage should be triaged deliberately because some gaps reflect missing historical evidence rather than fixable data errors. The generated `reports/` directory is local-only and ignored by Git.

## Delivery format

The authoring format and delivery format do not need to be identical.

1. `npm run validate` checks schema and cross-references.
2. The SSR build reads authoritative JSON.
3. The prerender writes static HTML for each route.
4. The interactive atlas loads a compact canon archive asset.
5. Fan chronicles load one year at a time.
6. Theory articles compile into static HTML with no application JavaScript.
7. Search indexes stay lazy and contain only search fields, not full records.
8. The machine guide writes `/llms.txt`, `/archive-index.json`, and typed record-summary shards under `/archive-summaries/` from the same shared summary projection.

Measured in the 2026-12-16 production build:

- The full canon archive asset is 103 KB minified, 21 KB gzip, or 17 KB Brotli.
- The largest fan year shard is 8.6 KB minified, 1.3 KB gzip, or 1.1 KB Brotli.
- The lazy fan search index is 62.7 KB minified or 14.1 KB Brotli.
- The lazy theory search index is 988 bytes minified or 437 bytes Brotli.
- The machine archive index is 276 KB minified or 7.7 KB Brotli because repetition compresses well.
- The largest machine summary shard is 62 KB minified or 2.7 KB Brotli; each fan-tribute year shard is at most 1.2 KB Brotli.

The canon archive is small today. Do not shard it yet only for architectural purity. Shard it when the compressed archive or route data makes the first interactive load heavy.

## Budgets

Keep these budgets in the build review:

| Budget | Limit | Reason |
| --- | --- | --- |
| Initial canon archive | Under 30 KB Brotli | Needed by the interactive atlas. |
| Detail shard | Under 20 KB Brotli | One record should feel immediate. |
| Lazy search index | Under 50 KB Brotli | Search should not include long prose. |
| Static longform page | No application JavaScript | Reading pages need HTML, CSS, links, and disclosures only. |
| Initial application JavaScript | Under 120 KB Brotli | React and application code currently use about 105 KB Brotli together. |
| Pages file count | Under 16,000 files | Keeps 20 percent headroom below the Pages Free limit. |

Theory files use the default share card. Do not generate a unique Open Graph image for every low-traffic article. Generate unique cards only for indexable pages with proven share traffic.

## Scaling triggers

Split the canon archive when it exceeds about 100 KB Brotli or when most routes need only a small part of it. Use a small manifest for names and navigation, then one hashed JSON shard per record or record type.

Reduce generated files before moving hosts. If the site approaches 16,000 files, audit Open Graph images, portrait variants, route metadata, and noindex fan-tribute pages. R2 can hold large media later, but moving small SVGs there would add complexity without improving reader experience.

Add D1 only when the product needs mutable user data: accounts, submissions, votes, moderation state, or private favorites. Even then, published reading pages should remain static snapshots. A future submission flow can use D1 for review state, then publish approved theories back into Git or build artifacts.

Use KV for cache or configuration, not as the archive's source of truth. Use R2 for large binary media, not small JSON records that Pages already serves well.

## Import rules

- Import compact facts, not full article prose.
- Write original summaries.
- Keep exact wiki titles, URLs, and revision IDs for attribution.
- Treat wikis as finding aids and secondary references. Book chapter citations remain the strongest canon evidence.
- Do not infer missing ages, placements, relationships, or geography.
- Keep conflicting fan versions separate. Do not create a composite continuity the source did not write.
- Readers never call Fandom at runtime. Imports happen manually or in build tooling.

## Next data pulls

1. Works and adaptations: novels, films, stage versions, companion guides, release dates, and canonical edition relationships.
2. Main-wiki entities beyond victors: characters, locations, events, organizations, muttations, objects, and concepts with enough source material.
3. Archives Wiki supplements: character articles, district tribute tables, alliance pages, and records pages, stored as fan-continuity evidence rather than merged roster truth.
4. Curated theories: original summaries with canon citations and selected outbound community discussions.

## Implementation status

The first theory foundation is implemented in `src/data/theories/`, `src/features/theories/TheoryPages.tsx`, and the prerender. Theory pages are static reading pages, linked from Explore, Reading room, search, and the sitemap. They do not hydrate the atlas or download the fan chronicle index. Search loads a separate theory index only after someone uses archive search.
