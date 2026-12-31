# Migrate the blog to stv.pm

The production destination is `stv-site`, the original `stv-pm` Worker renamed in place. The old blog application may be retired after the redirect has been verified independently of the old Worker. Keep the old hostname proxied and redirecting indefinitely.

## P0 · Prepare and preview

1. Record the currently active deployment versions of `stv-site` and `blog-stv-pm`, their Git connections, build settings, domains, and the Cloudflare DNS entries. Verify `blog.stv.pm` and `stv.pm` in Search Console. Identify any other production aliases and any older custom redirect rules.
2. Compare both live RSS feeds and the live sitemap with the candidate output. Check that every old article, feed, social card and attachment has an equivalent. Review any machine-readable URLs that appear in production before cutover. The local Markdown negotiation work on `main` is separate. Preserve the zone’s existing managed robots and AI crawler settings. The unified build provides a site-wide `/robots.txt` with the new sitemap.
3. Run `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm build`, and `pnpm test:build`. To test the build at Cloudflare before promotion, enable Version URLs for `stv-site` and run `pnpm --filter @stv/blog exec wrangler versions upload --preview-alias unified-cutover` from the repository root. Save the returned URL and version ID. Inspect the actual public URLs for existing giscus discussions after promotion, because custom comment styles load from the canonical site.
4. Verify home in English, Japanese and Chinese, all three writing indexes, theme switching, search, article links, comments, attachments, feeds, social cards, canonical links, sitemap and a missing page. Inspect the photo gallery and Feishu booking on desktop and mobile.

[Cloudflare version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)

## P0 · Deploy the destination

1. Pause the old Git triggers for both Workers during the switch. Merge the reviewed branch and point `stv-site` at this repository and the `apps/blog` build root. Set the exact commands and include paths in [deployment](deployment.md). Leave the production custom domain `stv.pm` on `stv-site`.
2. Deploy the tested candidate or trigger a build of the merged commit in Workers Builds. Check the resulting deployment commit. Confirm that `https://stv.pm/blog/` and representative deep links return 200 and that `stv.pm/` still serves the homepage.
3. Resume the `stv-site` production trigger after the new deployment passes its smoke checks. Keep `blog-stv-pm`, its custom domain and the old build settings in place through the redirect trial. Leave the old trigger paused.

## P0 · Redirect the old hostname

In the `stv.pm` zone, open **Rules → Redirect Rules** and add the following Single Redirects in order. Set **Type** to **Dynamic** and **Preserve query string** to on. Use 302 during the trial and switch each rule to 301 after verifying the mappings. These expressions use Cloudflare’s wildcard and string functions.

| Order | Custom filter expression | Target URL expression |
| --- | --- | --- |
| 1 · Shared files | `http.host eq "blog.stv.pm" and (http.request.uri.path in {"/favicon.svg" "/sitemap-index.xml" "/robots.txt" "/404.html"} or starts_with(http.request.uri.path, "/sitemap-") or starts_with(http.request.uri.path, "/_astro/") or starts_with(http.request.uri.path, "/favicons/") or starts_with(http.request.uri.path, "/embeds/"))` | `concat("https://stv.pm", http.request.uri.path)` |
| 2 · Talk decks | `http.host eq "blog.stv.pm" and starts_with(http.request.uri.path, "/talks/")` | `concat("https://stv.pm", http.request.uri.path)` |
| 3a · gate | `http.host eq "blog.stv.pm" and http.request.uri.path in {"/posts/raft-untold-designs/gate" "/posts/raft-untold-designs/gate.html"}` | `"https://stv.pm/blog/posts/raft-untold-designs/#fig-safe-gap"` |
| 3b · notice-journey | `http.host eq "blog.stv.pm" and http.request.uri.path in {"/posts/raft-untold-designs/notice-journey" "/posts/raft-untold-designs/notice-journey.html"}` | `"https://stv.pm/blog/posts/raft-untold-designs/#fig-notice-window"` |
| 3c · Other retired diagrams | `http.host eq "blog.stv.pm" and http.request.uri.path in {"/posts/raft-untold-designs/agent-migration.html" "/posts/raft-untold-designs/credential-proxy.html" "/posts/raft-untold-designs/driveby-mute.html" "/posts/raft-untold-designs/five-layers.html" "/posts/raft-untold-designs/freshness-check.html" "/posts/raft-untold-designs/mention-loop.html" "/posts/raft-untold-designs/merge-gate.html" "/posts/raft-untold-designs/runtime-recovery.html" "/posts/raft-untold-designs/trace-upload.html"}` | `wildcard_replace(http.request.uri.path, "/posts/raft-untold-designs/*.html", "https://stv.pm/blog/posts/raft-untold-designs/#fig-${1}")` |
| 3d · Other retired diagrams | `http.host eq "blog.stv.pm" and http.request.uri.path in {"/posts/raft-untold-designs/agent-migration" "/posts/raft-untold-designs/credential-proxy" "/posts/raft-untold-designs/driveby-mute" "/posts/raft-untold-designs/five-layers" "/posts/raft-untold-designs/freshness-check" "/posts/raft-untold-designs/mention-loop" "/posts/raft-untold-designs/merge-gate" "/posts/raft-untold-designs/runtime-recovery" "/posts/raft-untold-designs/trace-upload"}` | `wildcard_replace(http.request.uri.path, "/posts/raft-untold-designs/*", "https://stv.pm/blog/posts/raft-untold-designs/#fig-${1}")` |
| 4 · Embedded HTML aliases | `http.host eq "blog.stv.pm" and http.request.uri.path strict wildcard "/posts/*.html" and not ends_with(http.request.uri.path, "/index.html")` | `wildcard_replace(http.request.uri.path, "/*.html", "https://stv.pm/blog/${1}")` |
| 5 · Remaining blog paths | `http.host eq "blog.stv.pm"` | `concat("https://stv.pm/blog", http.request.uri.path)` |

Examples to check with real public URLs:

| Source | Destination |
| --- | --- |
| `https://blog.stv.pm/` | `https://stv.pm/blog/` |
| `https://blog.stv.pm/posts/amex-debit-cgbc/?ref=legacy` | `https://stv.pm/blog/posts/amex-debit-cgbc/?ref=legacy` |
| `https://blog.stv.pm/en/posts/amex-debit-cgbc/` | `https://stv.pm/blog/en/posts/amex-debit-cgbc/` |
| `https://blog.stv.pm/en/rss.xml` | `https://stv.pm/blog/en/rss.xml` |
| `https://blog.stv.pm/posts/raft-untold-designs/trace-upload.html` | `https://stv.pm/blog/posts/raft-untold-designs/#fig-trace-upload` |
| `https://blog.stv.pm/posts/raft-untold-designs/trace-upload?ref=legacy` | `https://stv.pm/blog/posts/raft-untold-designs/?ref=legacy#fig-trace-upload` |
| `https://blog.stv.pm/talks/mushenzhen-aaif-2026/?ref=legacy` | `https://stv.pm/talks/mushenzhen-aaif-2026/?ref=legacy` |
| `https://blog.stv.pm/talks/mushenzhen-aaif-2026/en/` | `https://stv.pm/talks/mushenzhen-aaif-2026/en/` |
| `https://blog.stv.pm/sitemap-index.xml` | `https://stv.pm/sitemap-index.xml` |

Use `curl -sSI 'https://blog.stv.pm/posts/amex-debit-cgbc/?ref=legacy'` to check the status and exact Location, then use `curl -sSL -o /dev/null -w '%{http_code} %{num_redirects}\n' '<old URL>'` to check the destination and redirect count. Include HTTP and HTTPS in the trial. Test both forms of embedded HTML URLs. Canonical page URLs and the listed file URLs should take a single hop. A slashless page URL can take a second hop as Workers Static Assets adds its trailing slash. Fingerprinted `/_astro/` files can change between builds. If logs show important external references to old hashes, serve those files from the retained old build or copy them into the new deployment before applying rule 1 to them.

Submit `https://stv.pm/sitemap-index.xml` in Search Console after cutover. Use Change of Address if the verified properties qualify. Keep both properties to monitor indexing and old-host errors. Spot-check that giscus displays existing Discussions and that RSS reader GUIDs still use the old URLs as identifiers.

[Cloudflare Single Redirects](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/settings/) · [Google site moves](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes)

## Publishing the unified navigation and index

The talk and retired diagram rules above must precede both the HTML alias and the general blog rule. Configure them in the zone that receives the request. The repository also generates exact 301s for deck editions under `/blog/talks/` and both forms of each of the eleven retired Raft diagrams on the current host. Keep those destinations working for visitors who cached the previous redirect. [The migration to inline figures](https://github.com/stvlynn/stv/commit/61e3c59) renamed `gate` to `safe-gap` and `notice-journey` to `notice-window`. The other nine retained their stems, including `#fig-trace-upload`. Keep the separate talk QR shortcuts at 302.

1. Before rollout, export equal-length Search Console windows for the affected pages by query, country and device. Save the previous sitemap, RSS GUIDs and HTTP redirects. Sample selected canonicals for the English and Japanese article interfaces. Review pages already bringing in translated queries before changing their indexing signals.
2. Run the built-site tests. The current inventory has 3 homepages, 3 writing indexes, 3 archives, 42 topics, 9 translated info pages, 31 original articles and 2 deck editions. That gives 93 canonical URLs. The 62 other article interfaces continue to return 200. Content changes can change these counts.
3. Verify the old-host mappings above in production. Check the exact Location, preserved query and one hop to 200. Check the destination fragment in a browser and make sure unknown paths still return 404. Check an article and profile using [Rich Results Test](https://search.google.com/test/rich-results) and [Schema Markup Validator](https://validator.schema.org/).
4. Submit the sitemap and inspect representative URLs in each language, including a translated info page, a Chinese article, its alternate interfaces and both decks. Compare non-brand clicks, impressions, CTR and the canonical selected by Google weekly. Track mobile p75 LCP (≤ 2.5 s), INP (≤ 200 ms) and CLS (≤ 0.1) by template when field data is available. If a canonical is wrong or important queries decline, pause rollout, revert that template’s metadata, discovery links and sitemap together, then resubmit.

## P1 · Remove the old deployment

1. Keep the old worker and recorded versions while redirects and new routes stabilize. Once the redirect is ready to stand alone, remove the `blog.stv.pm` Custom Domain from `blog-stv-pm` and verify its Cloudflare-managed DNS record. If that record is removed, immediately use a proxied `AAAA` record named `blog` with value `100::`. Keep TLS active for `blog.stv.pm`.
2. Re-test the public redirect with the Worker detached. Confirm that no other route, hostname, integration or rollback procedure still needs `blog-stv-pm`, then delete that Worker. Keep the redirect rules and the proxied record.
3. Remove the old homepage build secret after the first unified publication and the rollback window. Keep the Unsplash Access Key wherever the separate photo refresh is run. Archive any previous Vercel project or GitHub homepage repository after checking that it serves no other domains or automation.

[Cloudflare redirect-only DNS](https://developers.cloudflare.com/fundamentals/manage-domains/redirect-domain/)

## Repository and Worker names

Rename the existing GitHub repository from `stvlynn/blog.stv.pm` to `stvlynn/stv` in place to retain its Discussions and issues. The site configuration uses the new repository name, retaining the repository ID, discussion category ID and article IDs. Update local remotes with `git remote set-url origin https://github.com/stvlynn/stv.git` and confirm Workers Builds points at the renamed repository.

Keep the Worker name in Wrangler in sync with Cloudflare. The internal paths `apps/blog` and `@stv/blog` can be renamed as a separate change if the Workers Builds root and workspace scripts are updated together.

[GitHub repository rename](https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository)

## Rollback

While the former blog Worker still exists, disable the old-host rules and confirm that `blog.stv.pm` serves its original deployment. Reattach its Custom Domain if it has been detached. Only then roll `stv-site` back to the saved homepage version. Disable automatic deployments during rollback. Browsers may keep a cached 301, so keep the new blog routes working while correcting a post-cutover problem whenever possible. After the old Worker is deleted, use a previous unified deployment as the routine rollback target.
