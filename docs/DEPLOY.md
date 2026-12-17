# Deploying to Cloudflare Pages

The site is static. Vite builds it into `dist/`, and one Pages Function (`functions/api/event.ts`) records anonymous events in Workers Analytics Engine.

## 1. Create the Pages project

1. In the Cloudflare dashboard, go to Workers & Pages, create a Pages project and connect this repository.
2. Set the build command to `npm run build`, the output directory to `dist`, and the production `VITE_SITE_URL` to `https://panem.io`. This sets canonical links, the sitemap and social-card URLs. Use `SEO_NOINDEX=1` for preview builds, **not** production. The build runs the link and SEO crawl checks. See [SEO launch checks](SEO.md) before submitting the sitemap.
3. For a manual release, build with the same `VITE_SITE_URL` and run `npx wrangler pages deploy dist` from the project root so Wrangler sees `functions/`. A static file server can preview `dist/` without analytics.

`wrangler.jsonc` holds the project name, output directory and the Analytics Engine binding.

## 2. Connect panem.io

1. Add `panem.io` as a Cloudflare zone. At the registrar, replace the nameservers with `becky.ns.cloudflare.com` and `neil.ns.cloudflare.com`. The zone stays pending until this change propagates.
2. Attach `panem.io` to the Pages project as a custom domain. The apex DNS record is a proxied CNAME from `panem.io` to `panem-io.pages.dev`.
3. Keep `www.panem.io` as a redirect-only hostname. Its DNS record is a proxied A record pointing to `192.0.2.1`. The account-level Bulk Redirect list `panem_host_redirects` sends `www.panem.io` to `https://panem.io`, preserving the path and query string. Do not attach `www.panem.io` as a second Pages custom domain; that would serve the same site on both hosts instead of redirecting.
4. Turn on **Always Use HTTPS** in the zone's SSL/TLS settings.
5. After the zone becomes active, retry the Pages custom-domain validation if its status remains pending, then run the live checks in [SEO launch checks](SEO.md).
6. When `https://panem.io` returns `200`, add `panem-io.pages.dev` to `panem_host_redirects` with the same target and settings. Adding it earlier would send the working Pages URL to a domain that does not resolve yet.

## 3. Analytics Engine dataset

Analytics Engine creates the `panem_events` dataset on the first write, so there is nothing to create by hand. Enable Analytics Engine on the account (Workers & Pages > Analytics Engine) if it is not on yet. The binding is `METRICS` in `wrangler.jsonc`; if you deploy through the dashboard, add the same binding under the project's Settings > Bindings.

Each event stores: `blob1` event name, `blob2` path, `blob3` referrer host, `blob4` country, `double1` = 1. No IP addresses, cookies or user agents are stored. Browsers with Do Not Track on send nothing.

## 4. Caching

`public/_headers` caches hashed files in `/assets/` for a year and HTML for 60 seconds, with a day of stale-while-revalidate. A traffic spike is served from Cloudflare's edge cache. Only `/api/event` runs code.

## 5. Querying

Use the SQL API with an API token that has Account Analytics read access:

```sh
curl "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/analytics_engine/sql" \
  -H "Authorization: Bearer $API_TOKEN" \
  -d "SELECT blob2 AS path, SUM(_sample_interval) AS views
      FROM panem_events
      WHERE blob1 = 'pageview' AND timestamp > NOW() - INTERVAL '1' DAY
      GROUP BY path ORDER BY views DESC LIMIT 20"
```

For shares, change `blob1 = 'pageview'` to `blob1 = 'share_copy'`. Use `SUM(_sample_interval)` rather than `COUNT()`, because Analytics Engine samples at high volume.
