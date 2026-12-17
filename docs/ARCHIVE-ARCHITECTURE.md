# Archive architecture patterns

This document collects architectural patterns for Panem.io, with interface consequences tracked where they affect the design. Use it when planning data, rendering, contribution, and machine-access work. It records product patterns only: no copied code, text, artwork, data, or visual identity.

## Target shape

```text
source imports -> normalized records -> validation -> relationship graph -> projections -> static delivery
                     ^
              editorial overlay
```

The important separation is authoritative record versus derived view. Imports and editors write the record. Validation protects it. The relationship graph indexes it. Projections shape it for search, catalog rows, record pages, maps, timelines, share images, and machine readers. Delivery publishes those projections without making the authoring format public by accident.

## What Panem.io already has

- Git-backed JSON records with zod validation.
- Separate namespaces for primary records, fan-written continuity, and theories.
- Record and field-level evidence labels, uncertainty flags, source URLs, and pinned source revisions.
- Static prerendering, one compact canon archive asset, lazy fan-year shards, and lazy search indexes.
- Generated portraits, story objects, arena studies, share images, and route metadata.
- A documented cost model and payload budgets in [DATA-ARCHITECTURE](DATA-ARCHITECTURE.md).

The main gaps sit below the interface: relationships are derived in several places, record summaries have no shared contract, importer provenance is thin, maintainer coverage reporting is missing, and machine readers have no stable public data contract.

## Architectural pattern inventory

| Pattern | Architectural meaning | Panem.io action | Tracking |
| --- | --- | --- | --- |
| Shared relationship graph | Resolve record references once, then reuse those edges in validation, UI, search, prerendering, and generated assets. | Build a typed graph for primary district, Game, person, tribute, and placement relationships. Keep fan and theory nodes in separate namespaces. | [#79](https://github.com/albinshr/panem/issues/79) |
| Shared record-summary projection | Give every routable record one small typed summary for search, indexes, previews, metadata, share cards, and machine output. | Define the projection separately from full detail records and adopt it in at least two consumers first. | [#80](https://github.com/albinshr/panem/issues/80) |
| Provenance-aware import overlay | Treat imported facts as a base layer and curated corrections as an overlay with explicit precedence and conflict reporting. | Pilot provenance metadata and conflict handling in one importer before generalizing it. | [#81](https://github.com/albinshr/panem/issues/81) |
| Generated coverage report | Turn sparse fields, uncertainty, missing citations, and coverage gaps into a countable maintainer work queue. | Generate a local report without adding accounts or a moderation system. | [#82](https://github.com/albinshr/panem/issues/82) |
| Versioned machine contract | Give agents and fan tools stable static files and schema versions so they do not scrape HTML or bundled internals. | Publish `/llms.txt` and a small archive index with explicit payload tiers. | [#78](https://github.com/albinshr/panem/issues/78) |
| Separate read and write planes | Keep published reading snapshots static even if future submissions, review state, or accounts need mutable storage. | Start with contextual correction links. Add mutable infrastructure only when review volume proves the need. | [#77](https://github.com/albinshr/panem/issues/77) |
| Delivery budget enforcement | Keep HTML, JavaScript, archive JSON, generated files, and media inside explicit budgets. | Continue the bundle-splitting and offline-cache work already planned. | [#67](https://github.com/albinshr/panem/issues/67), [#68](https://github.com/albinshr/panem/issues/68) |
| Graph rendered through multiple projections | The same relationship data can power lists, maps, timelines, guides, and detail pages without copying facts into each view. | Use the shared graph before expanding guided tours, kill graphs, or richer previews. | [#79](https://github.com/albinshr/panem/issues/79), [#62](https://github.com/albinshr/panem/issues/62), [#65](https://github.com/albinshr/panem/issues/65) |
| Data-quality inventory | Incomplete records become visible work instead of hidden weaknesses. | Use `uncertain`, sparse fields, evidence gaps, and coverage states as report inputs. Reader-facing labels stay separate. | [#82](https://github.com/albinshr/panem/issues/82), [#69](https://github.com/albinshr/panem/issues/69) |

## Layered ingestion and provenance

A durable fan archive separates high-volume extraction from judgment. Importers can normalize names, dates, roster facts, source revisions, and other structured material. Editors handle interpretation, prose, disputed facts, and facts that automated extraction cannot observe. The served record is the result of those layers, with provenance clear enough to refresh the base layer without losing curated work.

Panem.io already prevents runtime wiki access and writes original summaries. The missing piece is explicit provenance. The pipeline should know which fields came from an importer, which fields are curated, which importer version wrote them, and which source revision they represent. That knowledge belongs in sidecar manifests or schema-approved metadata, not necessarily in runtime payloads.

Work: [#81 Add provenance-aware import overlays](https://github.com/albinshr/panem/issues/81).

## Identity and versioning

A record needs a stable internal identity independent of its display title. Display names can repeat, change, or differ across adaptations. Internal identity cannot. Exact source identifiers can distinguish duplicate names inside an import pipeline while editors choose display titles separately. Versioning also has more than one axis: source revision, importer version, editorial revision, build revision, and public schema version answer different questions.

Panem.io already has stable slugs for primary records and structured fan roster IDs. It should not rename those identifiers casually. The next step is to make build and schema versions explicit in machine output, then attach importer provenance where imports happen.

Work: [#78 Publish a machine-readable archive guide](https://github.com/albinshr/panem/issues/78) and [#81 Add provenance-aware import overlays](https://github.com/albinshr/panem/issues/81).

## Relationship resolution

Facts and relationships are different kinds of data. A tribute ID inside a placement is a fact in the authoring record. The reverse indexes that answer “every appearance by this person” or “every victim of this tribute” are derived relationships. They should be built once, tested once, and shared.

The graph does not need to become a general ontology. Panem.io already rejected a full entity-attribute-value claim graph in [DATA-ARCHITECTURE](DATA-ARCHITECTURE.md), and that remains the right constraint. Build the edges the product already uses. Keep unresolved or ambiguous relationships explicit instead of forcing a clean answer.

Work: [#79 Build a shared archive relationship graph](https://github.com/albinshr/panem/issues/79).

## Summary and detail projections

A full record is too heavy for search, catalog rows, previews, share cards, and machine indexes. Those surfaces need a small summary: stable identity, title, route, continuity, evidence, coverage, short description, media key, and a few counts. Detail pages need the full record. List and preview payloads can be orders of magnitude smaller because they omit prose and deep relational detail. Bulk export needs a separate shape and should exist only when there is a consumer.

The authoring JSON, runtime bundle, prerendered HTML, and public machine contract do not need identical shapes. Define each projection deliberately and test it against the source record. Keep long prose and full rosters out of summary payloads.

Work: [#80 Define a shared record-summary projection](https://github.com/albinshr/panem/issues/80).

## Payload tiers

Machine access works best when clients can choose the smallest useful tier:

1. Archive index: versions, namespaces, counts, labels, routes, and file links.
2. Record summary: enough data for search, linking, and previews.
3. Record detail: full curated record for one entity.
4. Bulk export: partitioned data for batch consumers, if demand ever justifies it.

The first implementation does not need all four. It does need to say which tiers are stable. Panem.io should start with the index and summaries, then decide whether detail shards are necessary under the budgets in [DATA-ARCHITECTURE](DATA-ARCHITECTURE.md). Do not expose the current bundled asset path as a public contract.

Work: [#78 Publish a machine-readable archive guide](https://github.com/albinshr/panem/issues/78).

## Multiple projections of the same graph

Lists, spatial maps, timelines, guides, and detail pages should be different projections of shared relationships. They should not own duplicate copies of the facts. This matters most for features that cross record types: guided tours, kill graphs, timeline previews, district previews, arena diagrams, and machine output.

Panem.io already has the visual projections. The architectural work is to put the shared edges underneath them. That order prevents each feature from encoding a slightly different interpretation of the archive.

Work: [#79](https://github.com/albinshr/panem/issues/79), then feature issues [#62](https://github.com/albinshr/panem/issues/62), [#64](https://github.com/albinshr/panem/issues/64), [#65](https://github.com/albinshr/panem/issues/65), and [#53](https://github.com/albinshr/panem/issues/53).

## Read and write planes

Published reading pages can remain static even if the archive later accepts corrections or submissions. The write plane is the mutable part: authentication, evidence upload, review state, rate limits, audit history, and moderation. Mixing those concerns into the read plane would raise cost and attack surface for every reader.

The correct first step for Panem.io is small: contextual correction links that preserve record metadata. A review queue should wait until correction volume justifies it. If that day arrives, mutable state belongs in a service or database selected for that job, while approved content publishes back into Git or static build artifacts.

Work: [#77 Add correction links to archive records](https://github.com/albinshr/panem/issues/77).

## Coverage as an operating report

Completeness needs a representation outside individual record pages. A maintainer should be able to answer: which fields are uncertain, which years are sparse, which records lack prose or citations, which fan years have only index coverage, and which relationships are missing. This report is operational data, not a public promise of completeness.

Generate the report from existing schema fields. Do not maintain a separate spreadsheet or hand-written status label that can drift. Reader-facing coverage labels can reuse the same derivation, but maintainer reporting should be more detailed.

Work: [#82 Generate an archive coverage report](https://github.com/albinshr/panem/issues/82) and [#69 Show archive coverage at a glance in the Games index](https://github.com/albinshr/panem/issues/69).

## Delivery architecture

Static HTML, immutable hashed assets, lazy detail shards, and explicit cache rules fit the archive. Large server-rendered pages can still become expensive when they carry every row, image URL, and relationship in one document. Payload shape matters as much as compression.

Panem.io already has the right broad model. Continue measuring initial JavaScript, archive JSON, generated file count, image count, and route HTML. Split payloads when measured budgets require it, not to satisfy a diagram. The bundle work in [#67](https://github.com/albinshr/panem/issues/67) and offline work in [#68](https://github.com/albinshr/panem/issues/68) should consume the same measurements.

## Multi-product shell

A shared archive kernel can serve more than one fictional world: schema validation, import provenance, relationship indexing, projections, search, static rendering, and machine output are repeatable. Branding, navigation, visual identity, and content types are not automatically shared.

Do not build a white-label platform before a second archive exists. The correct preparation is simpler: keep Panem-specific names at the edges, keep data pipeline pieces typed and testable, and avoid hard-coding visual identity inside data contracts.

## Interface consequences

The interface issues remain separate. Architecture supplies the data shapes underneath them:

| Interface pattern | Tracking |
| --- | --- |
| Filterable catalog pages | [#72](https://github.com/albinshr/panem/issues/72) |
| Persistent section navigation | [#73](https://github.com/albinshr/panem/issues/73) |
| Grouped global search | [#74](https://github.com/albinshr/panem/issues/74) |
| Section navigation in long records | [#75](https://github.com/albinshr/panem/issues/75) |
| Recently opened and continue-reading surfaces | [#76](https://github.com/albinshr/panem/issues/76) |
| First-run orientation | [#52](https://github.com/albinshr/panem/issues/52) |
| Mobile movement between map and record | [#66](https://github.com/albinshr/panem/issues/66) |

Implementations of #72, #74, #53, #64, and #78 should use the shared summary projection once [#80](https://github.com/albinshr/panem/issues/80) exists. Implementations of #62, #65, and guided cross-record navigation should use the shared relationship graph once [#79](https://github.com/albinshr/panem/issues/79) exists.

## Boundaries

- Use original implementation, copy, iconography, data, and visual treatment for Panem.io.
- Do not merge primary continuity, fan-written continuity, inference, and theories into one undifferentiated content pool.
- Do not build a graph database, public graph API, or general ontology for facts the product does not use.
- Do not add accounts, reputation tiers, comments, reactions, live editing, or moderation storage before correction volume proves the need.
- Do not build a generic user-content system keyed by content type while the archive has fixed curated types.
- Do not add a runtime query API while generated static files fit the read-only archive.
- Do not shard the canon archive before the measured budgets in [DATA-ARCHITECTURE](DATA-ARCHITECTURE.md) require it.
- Do not expose hashed build artifacts as stable public API contracts.
- Do not build a multi-brand shell before a second archive needs it.

## Suggested order

1. [#79 Build a shared archive relationship graph](https://github.com/albinshr/panem/issues/79)
2. [#80 Define a shared record-summary projection](https://github.com/albinshr/panem/issues/80)
3. [#82 Generate an archive coverage report](https://github.com/albinshr/panem/issues/82)
4. [#81 Add provenance-aware import overlays](https://github.com/albinshr/panem/issues/81)
5. [#78 Publish a machine-readable archive guide](https://github.com/albinshr/panem/issues/78)

The first two give later interface and build work a stable foundation. The coverage report can proceed independently. Provenance and machine access should land before large new data pulls or outside consumers appear.

## Open questions

- Should provenance live inside record JSON, sidecar manifests, or importer-specific metadata?
- Should the coverage report stay maintainer-only, or become a public archive-status page after correction links exist?
- Which payload tier should fan-written detail use if fan pages grow beyond their current small shards?
- When does the canon archive cross the measured size or route-use threshold that justifies detail sharding?
- Which parts of the pipeline are genuinely reusable if a second archive ever exists?
