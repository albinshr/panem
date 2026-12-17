# Search release checklist

Panem.io serves HTML for each record. The release gate reads those files without JavaScript, then follows ordinary HTML links from `/`. A sitemap entry is not a substitute for a link. Passing the gate does **not** prove that DNS points to this release, that search engines have crawled it, or that a rich result will appear.

## Before deploying

- Set `VITE_SITE_URL=https://panem.io` for production (origin only; no path). Leave `SEO_NOINDEX` unset. For staging, set `SEO_NOINDEX=1` at **build time**. Build staging and production separately; do not promote a staging artifact unchanged. Branch-preview hostnames are not production canonical URLs.
- Run `npm ci` and `npm run build`. The build’s postbuild checks include `npm run check:pages` and `npm run check:seo`. To audit existing output without rebuilding: `npm run check:seo`. To audit another output tree: `npm run check:seo -- /path/to/dist`. Use the same origin and preview environment as the build.
- The sitemap should contain only indexable canonical pages. `/search/` is a utility, `/timeline/` is an alias of `/games/`, and some files contain too little sourced material to index. Keep these available to readers and crawlers but out of the sitemap. `noindex` is not access control; protect private previews separately.
- `/llms.txt`, `/archive-index.json`, and `/archive-summaries/*` are machine-agent resources, not search landing pages. They ship with `X-Robots-Tag: noindex`, stay out of the sitemap, and remain ordinary readable static files. `npm run check:machine-guide` verifies their schema, links, shard counts, headers, and local HTTP status/content types.

## After deploying (requires the domain or deployment owner)

1. Confirm the apex and preferred HTTPS host resolve to the intended Pages project. Configure actual permanent redirects for host/protocol aliases you control; do not rely on a canonical tag to repair a misrouted domain. See [deployment setup](DEPLOY.md).
2. Check **GET responses on the live host**, not just Vite preview. `/`, `/games/74/`, a person record, a fan-account page, `/robots.txt` and `/sitemap.xml` should return `200`. An invented path must return HTTP `404` and a `noindex` error document, not the homepage with status `200`. Check `Content-Type`, `Location` and `X-Robots-Tag`, including any headers added by Cloudflare or other proxies. For example:

   ```sh
   curl -sS -o /dev/null -w '%{http_code} %{content_type}\n' https://panem.io/games/74/
   curl -sS -o /dev/null -w '%{http_code}\n' https://panem.io/this-record-does-not-exist/
   curl -fsS https://panem.io/robots.txt
   curl -fsS https://panem.io/sitemap.xml | head -c 1500
   ```

3. View source on representative records and the fan archive, then navigate between them in a browser. Confirm the title, description, canonical, share image and breadcrumb data describe the current page, not the homepage or previous record. Make sure fan-written material is labeled as such. Test an image URL anonymously: it should return an image, not an HTML challenge or a login page. Test a public preview separately: pages must remain `noindex` and its sitemap should have no URLs. An edge-wide `noindex` on production is a release blocker.
4. In [Google Search Console](https://search.google.com/search-console/) add the **Domain** property `panem.io`. The DNS owner should add the exact TXT verification record provided there and retain it while verification is needed. Do not commit credentials, API keys or private verification downloads. Submit `https://panem.io/sitemap.xml` in Sitemaps. Repeat site verification and sitemap submission in [Bing Webmaster Tools](https://www.bing.com/webmasters/).
5. Use Search Console URL Inspection on a Games record, a district and a fan account. Check whether the live URL is crawlable, its declared canonical, and later the search engine’s selected canonical. Inspect an intentional `noindex` page too. Use the [Rich Results Test](https://search.google.com/test/rich-results) or [Schema Markup Validator](https://validator.schema.org/) to inspect structured data. Do not request indexing for aliases, utility pages, staging, or 404s.
6. After recrawl, check the sitemap fetch status, indexing exclusions and crawl errors. Investigate unexpected duplicate canonicals, soft 404s, blocked resources, and indexed preview hosts. Compare impressions and clicks over time; neither submitting a sitemap nor publishing structured data guarantees indexing, ranking, or rich results.
