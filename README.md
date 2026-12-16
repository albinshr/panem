# panem

A fan-made map of Panem for Hunger Games fans. Every view has its own path URL, and the build prerenders each one to static HTML with an Open Graph share image.

## Development

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # validate data, generate OG images, build and prerender into dist/
npm run preview    # serve dist/ locally
```

Other commands:

- `npm run validate`: check data files against the schema.
- `npm run generate:og`: regenerate share images (`scripts/og/`).
- `npm run typecheck:functions`: type-check the Pages Functions in `functions/`.
- `npm run scrape`: import victors from the Hunger Games Fandom wiki. Flags go after `--`: `--update` reports differences without writing data, `--dry-run` writes no data, `--refresh` skips the cache. Each run writes `scripts/scrape/report.json`.
- `npm run test:scrape`: run the scraper parser tests.

## Deployment

The site runs on Cloudflare Pages. One Pages Function, `functions/api/event.ts`, records anonymous usage events in Workers Analytics Engine. Setup steps are in [docs/DEPLOY.md](docs/DEPLOY.md), and `wrangler.jsonc` holds the project config.

## Data and attribution

Data lives in `src/data/` as JSON and is checked against `src/types/schema.ts`. Some records come from the [Hunger Games Fandom wiki](https://thehungergames.fandom.com/), whose text is licensed under CC BY-SA. Those records list their source pages in a `sources` field.
