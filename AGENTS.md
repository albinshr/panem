# Agent instructions

## Typography

- Display headings (the brand, district names, section titles, map label numbers) use Science Gothic, set in uppercase at weight 500 with about 0.12em letter spacing. Science Gothic is modeled on Bank Gothic, the closest real typeface to the film logo. It is licensed under the SIL Open Font License 1.1, which allows commercial use and self-hosting. The file is `src/assets/fonts/science-gothic-latin.woff2` (Latin subset), and its license is in `src/assets/fonts/OFL.txt`.
- Body text and UI controls use the system UI font stack.
- Do not ship Jordan Seth's "Hunger Games" font (`docs/assets/fonts/Hunger Games.ttf`). DaFont lists it as donationware, and no written license comes with it. It stays in the repo for reference only.
- Bank Gothic is a commercial font. Do not add it without a purchased webfont license.

## Repository layout

- The root holds only `README.md`, `AGENTS.md`, `LICENSE` and the Vite/TypeScript config files. Design docs, mocks and reference images live in `docs/`.
- `src/types/schema.ts` defines the data contract (zod). `src/data/api.ts` is the only application module that reads the JSON in `src/data/{districts,games,people}/`. Components must never import JSON directly. The build plugin `scripts/vite-archive-data.mjs` reads the same three directories to emit the client’s hashed JSON asset. Keep its data layout in sync with the SSR imports in `src/data/api.ts`. Fan-written Games live in `src/data/fan-chronicle/` in a separate namespace; `scripts/vite-fan-index.mjs` projects their names into a lazy search index. Never merge these rosters with the book and adaptation files.
- `src/features/map/inhabited-geography.ts` is generated map geometry. Do not edit it by hand. Edit `scripts/generate-inhabited-geography.ts` and run `npm run generate:inhabited-geography` instead.
- `src/features/map/panem-map.svg` is the legacy contiguous district map. Keep it unchanged for reference and validation; do not edit, redraw or simplify its paths, because neighbouring districts share border vertices.
- `uncertain: string[]` on a record lists fields whose values come from fandom-wiki inference rather than the books.

## Commands

- `npm install`: install dependencies.
- `npm run dev`: start the Vite dev server at http://localhost:5173.
- `npm run validate`: check every data file against the schema and cross-references (`scripts/validate.ts`).
- `npm run generate:inhabited-geography`: regenerate `src/features/map/inhabited-geography.ts` from `scripts/generate-inhabited-geography.ts`.
- `npm run generate:og`: generate Open Graph share images (`scripts/og/generate.ts`).
- `npm run build`: run validation, generate OG images, run `tsc -b`, build the client and the SSR bundle (`src/entry-server.tsx`), then run `scripts/prerender.ts`. The prerender step writes one static HTML file per path URL into `dist/`, plus `sitemap.xml`, `robots.txt` and `404.html`. Bad data fails the build.
- Do not rerun `scripts/prerender.ts` against an existing `dist/`. It uses `dist/index.html` as its template, so the input must come from a fresh client build; otherwise route head tags duplicate.
- `npm run preview`: serve the production build locally.
- `npm run typecheck:functions`: type-check the Cloudflare Pages Functions in `functions/` (`functions/api/event.ts` records anonymous events in Workers Analytics Engine).
- `npm run report:coverage`: write the informational archive coverage summary and machine-readable `reports/archive-coverage.json` (`scripts/coverage-report.ts`).
- `npm run scrape`: import victors for Games 1–75 from the Fandom MediaWiki API into `src/data/people/`. By default it only creates new person files. Every run writes `scripts/scrape/report.json`. Pass flags after `--`, for example `npm run scrape -- --update`. `--update` writes nothing to `src/data/` and reports differences between local records and the wiki. `--dry-run` writes nothing to `src/data/`. `--refresh` ignores the cache in `scripts/scrape/cache/`.
- `npm run test:scrape`: run the wikitext parser tests.
- `npm run test:unit`: run the archive unit tests.
- `npm test`: run the wikitext parser tests, then the archive unit tests.
- `npm run test:browser`: run the Playwright browser tests against the production build.
- `npm run check:perf`: enforce the gzipped main JavaScript and archive JSON budgets in the built site.
- `npm run check:pages`: audit generated pages for identity, metadata, links, canonicals, structured data and share images.
- `npm run check:seo`: audit crawl paths, indexing and sitemap output in the built site.
- `npm run check:art`: audit character art references, captions and generated files.
- `npm run postbuild`: run the performance, page, SEO and art audits; npm runs it automatically after `npm run build`.

Imported records keep their wiki page in `sources` for CC BY-SA attribution. Keep that field when editing scraped records.

Deployment to Cloudflare Pages is described in `docs/DEPLOY.md`. `wrangler.jsonc` holds the project name, output directory and the `METRICS` Analytics Engine binding.

## Git workflow

- This repository uses a direct-to-`main` workflow. Commit on `main`; do not create feature branches unless the user asks. Push to `origin/main` only when the user asks for a push.
- Check `git status` before editing. Protect unrelated uncommitted work; never overwrite, delete, or stage it.
- Keep commits small and atomic. One commit should contain one logical change and the files needed for it.
- Review `git diff` before staging. Stage explicit paths; use `git add -A` or `git add .` only after inspecting every file they would add.
- Keep generated files, dependencies, secrets, and local machine settings out of commits. `node_modules/` and `dist/` belong in `.gitignore`; do not force-add them.
- Before committing, run `npm run validate` for edits limited to `src/data/`; otherwise run `npm run build`. If a check cannot run or fails, tell the user.
- Write commit messages in the imperative mood. Use a subject line of 72 characters or fewer that states the change. For non-obvious changes, add a body that explains why. Do not add AI or agent co-author trailers.
- Commit as `Albinshr <43053302+Albinshr@users.noreply.github.com>`. Do not change repository or global Git configuration.
- Before pushing, run `git fetch` and check whether `main` has diverged from `origin/main`. Use `git pull --ff-only` when the local branch is behind. If the branches have diverged, stop and ask the user how to proceed.
- Never rewrite published history, force-push, run `git reset --hard`, run `git clean -fd`, or delete branches unless the user explicitly asks for that exact operation.

## Writing standards

- You must invoke the `humanizer` skill before writing or editing prose, including UI copy, documentation, marketing text, and user-facing messages. Apply its review process before delivering the final text. If the skill is unavailable, follow the standards below and disclose that you could not run it.
- You must also use the relevant guidance from [Creative Writing Skills](https://github.com/haowjy/creative-writing-skills). For general prose, use its `llm-writing` guidance alongside Humanizer. For fiction, also use `writing-principles` and the relevant craft, planning, or review skills. Load these skills when available; otherwise consult the upstream guidance before drafting. Do not claim a skill is installed or has run when it has not.
- Write for the intended reader and task. Before drafting, identify what the reader knows, what they lack, and what they came for. Lead with the information or action they need. Match the user's voice and any supplied writing samples.
- Durable text must make sense without the chat that produced it. Explain necessary context, use the project's exact names, and remove unexplained internal labels or references such as “as discussed.”
- Revise the whole piece for purpose, structure, and evidence before polishing individual sentences. Explain how things work instead of naming vague concepts. Remove empty sections and unsupported conclusions.
- Use plain language, concrete details, and active voice. Prefer familiar words. Explain unfamiliar terms when the reader needs them. Keep terminology consistent.
- Make every sentence useful. Cut filler, repeated points, generic introductions, empty conclusions, and commentary about the writing itself.
- Avoid inflated claims, corporate jargon, sales language outside sales copy, stock AI phrases, staged contrasts, forced groups of three, and dramatic one-line closers. Use headings, bold text, and dashes only when they improve clarity.
- Keep the rhythm natural. Vary sentence length when useful; do not replace AI patterns with choppy fragments, forced personality, or invented anecdotes.
- Preserve meaning and factual accuracy. Never invent evidence, quotations, statistics, sources, or product capabilities. State uncertainty honestly and ask for missing facts when they matter.
- For UI copy, use concise, specific labels. Error messages must explain what happened and give a practical next step when one exists. Avoid blaming the user.
- Before finishing, reread the text for clarity, accuracy, repetition, and AI writing patterns. Rewrite awkward passages, then check that no facts or qualifications were lost. Preserve exact code, identifiers, commands, paths, and link targets when editing surrounding prose.
