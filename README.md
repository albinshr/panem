# Panem.io

[![prompts](https://howmanyprompts.dev/github/albinshr/panem.svg)](https://howmanyprompts.dev/github/albinshr/panem)

An illustrated fan atlas and reading guide to the Hunger Games. Switch between the original district map and an interpretation of inhabited North America. Browse all 75 Games years, follow a tribute from the reaping to their arena record, or open the Fan archive under Explore. A year without a sourced book or adaptation file stays marked as a gap, even when the fan wiki tells a full story.

Small labels identify the source of a record or a particular detail: a released film, for example, is distinct from a screenplay draft or a reader’s inference. Explore → About explains the labels and the archive’s use of AI. Character records pair sourced object illustrations or individual archive marks with a small number of separately credited, licensed photographs of the film cast. Fan-written players have their own marks and never inherit a book character’s art. See [character art and photo permissions](docs/CHARACTER-ART.md) to add a representation. Record links open directly and have share images.

## Development

```sh
npm ci
npm run dev        # http://localhost:5173
npm run build      # validate data, generate OG images, build and prerender into dist/
npm run preview    # serve dist/ locally
```

Other commands:

- `npm run validate`: check data files against the schema.
- `npm run generate:inhabited-geography`: regenerate the geographic map data.
- `npm run generate:og`: regenerate share images (`scripts/og/`).
- `npm run typecheck:functions`: type-check the Pages Functions in `functions/`.
- `npm run scrape`: import victors from the Hunger Games Fandom wiki. Flags go after `--`: `--update` reports differences without writing data, `--dry-run` writes no data, `--refresh` skips the cache. Each run writes `scripts/scrape/report.json`.
- `npm test`: run parser and archive logic tests. Use `npm run test:scrape` or `npm run test:unit` to run one suite.
- `npm run check:perf`: enforce the gzipped main JavaScript and archive JSON budgets in the built site. `npm run check:pages` and `npm run check:seo`: verify links, crawl paths, canonicals, structured data, and the indexable sitemap. `npm run check:art` verifies character art references. `npm run postbuild` runs all four audits automatically after `npm run build`. See [SEO launch checks](docs/SEO.md) for the steps that require the live domain.
- `npx playwright install chromium` and `npm run test:browser`: test the production build on desktop and at phone width. Run `npm run build` first.

## Deployment

The deployment target is Cloudflare Pages. Set `VITE_SITE_URL` to your public origin before building for release. One Pages Function, `functions/api/event.ts`, records anonymous usage events in Workers Analytics Engine. Setup steps are in [docs/DEPLOY.md](docs/DEPLOY.md), and `wrangler.jsonc` holds the project config.

## Data and attribution

Data lives in `src/data/` as JSON and is checked against `src/types/schema.ts`. Some records come from the [Hunger Games Fandom wiki](https://thehungergames.fandom.com/), whose text is licensed under CC BY-SA. Those records list their source pages in a `sources` field.

The [Hunger Games Archives Wiki](https://the-hunger-games-archives.fandom.com/wiki/1st_Hunger_Games) is a different wiki with its own fan-written continuity. Its year files live in `src/data/fan-chronicle/`. Each carries its own source revision, roster IDs and coverage (`edition` or `victor-index`). Opening a fan account loads that year only. The fan data does not feed the book timeline’s victory statistics or the Daily Reaping.

To refresh the fan chronology, run `python3 scripts/fan-chronicle/import_chronicle.py --refresh`, then `npm run validate`. The importer uses a local response cache. Original summaries are pinned to reviewed revision IDs in `scripts/fan-chronicle/notes/`; review them before accepting a new revision. `python3 -m unittest discover -s scripts/fan-chronicle -p 'test_*.py'` checks the parser without contacting the wiki.
