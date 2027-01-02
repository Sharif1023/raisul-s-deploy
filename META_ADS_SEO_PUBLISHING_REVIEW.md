# Meta Ads 2027 Blog — SEO Publishing Requirements Review

Reference: the user's **COMPLETE SEO PUBLISHING SETTINGS** for **“5 Meta Ads Strategies to Increase E-commerce Sales in 2027”** (3 January 2027).

Source reviewed: the already upgraded Raisul SEO Blog project, **not** the user's current Windows working tree or live TiDB CMS records. This upgrade is **incremental** and never changes a database, `.env`, credentials, historical migrations, or an existing published article automatically.

## Findings

| Requirement | Evidence / status |
|---|---|
| Article title, slug, category, 10 tags, author, excerpt | Match in `scripts/client-blog-pack-2027.json`. |
| SEO title, description, focus/secondary keywords, index/follow | Match in the reference article. Self-canonical is generated from `SITE_ORIGIN` when the override is empty. |
| Featured image | Local 1200×675 WebP (~25.1 KB); both 1200×900 (4:3) and 1000×1000 (1:1) WebP variants exist. File size differs from the brief's approximate 27.9 KB but smaller is not an error. |
| Image ALT | **Corrected the import fixture** to describe the actual navy-background title-and-marketing-card illustration, rather than claiming the artwork visibly shows all five tactics. **Existing saved CMS ALT must be reviewed in Admin; the patch does not silently modify DB content.** |
| Image HTML | Intrinsic dimensions, responsive `srcSet`/`sizes` for static Next images, eager loading for primary cover and lazy loading for lower images are present. The live smoke check verifies these. |
| Social sharing | Open Graph and X metadata already existed. This patch adds OG image ALT and known dimensions, independent Facebook/LinkedIn **simulated** preview cards, and links to the platforms' live inspectors. Both platforms share OG tags; it is not correct to promise completely independent platform metadata overrides. |
| Article/Breadcrumb/FAQ schema | Existing automatic JSON-LD retained. **Fixed visible Home → Blog → Article breadcrumb to match three-level schema** and use CMS brand logo in publisher structured data. |
| Relevant internal links | Article currently links to `/facebook-ads-2`, `/web-analytics` and `/blog/facebook-ads-funnel-strategy`; those are known application routes. Brief suggests more contextual links, such as `/google-ads`. This remains a content-editor decision: do not insert awkward or irrelevant commercial links automatically. |
| Official external links | Four official Meta URLs exist in the rich-text article; currently discoverable official Meta pages have the same subject. Recheck redirects/reachability from the deployed domain. |
| Sitemap and robots | Dynamic sitemap excludes non-indexable/redirected articles; robots advertises sitemap and does not disallow the public Blog. Must verify real deployed HTML and generated XML. |
| SEO score | Fixed false-negative for 16:9 static cover + 4:3 and 1:1 static variants. The score is an internal checklist, not a guarantee of ranking or external rich result approval. |
| Scheduled article internal links | Updated checker so **future scheduled posts are not incorrectly counted as already public**. |
| TypeScript warning | Folded in the previous `editorialReview` duplicate-key fix to the patch. |
| Publishing status, dates | The **source pack has published status but intentionally no dates**; the importer/CMS fills actual dates. The supplied reference says "Draft / publish after final review". Since the user's local URL already returned 200, **this patch deliberately does not unpublish or fabricate history**. Review actual draft/published data and publish date in Admin. |
| Author profile | Reference uses placeholder `[Actual Author Profile URL]`; source post currently links to `/about`. Confirm `/about` genuinely represents the author. No fabricated personal link is added. |
| Live Facebook, LinkedIn, Google Search Console, PageSpeed | Cannot be verified from a source ZIP, and platform share caches cannot be reliably predicted. Explicit live/manual follow-ups remain. |

## New read-only verification

Start the site (`npm run dev`), then in another PowerShell window at the project root run:

```powershell
node .\scripts\verify-meta-ads-seo.mjs http://localhost:3000
```

The script checks live HTTP 200, server-rendered title, description, canonical, robots, OG image and metadata, author, single H1, HTML breadcrumb, JSON-LD, publication/modified dates, featured image dimensions and responsive image markup, service/related links, sitemap and robots. It does not touch the database or submit anything to Google.

On the production environment, after deployment and ensuring the correct domain, run:

```powershell
node .\scripts\verify-meta-ads-seo.mjs https://raisulsmarketinglab.com
```

It will report **FAIL** for unmet technical checks and **MANUAL** for live Facebook Debugger, LinkedIn Post Inspector, PageSpeed and Search Console work. Production domain must truly point to the updated website; the script does not change DNS or deployment.

## Apply/install safety

Use the included `merge-patch.mjs` from this upgrade's standalone ZIP; it makes a backup and uses a conflict-aware 3-way merge. If it reports a conflict, **do not force overwrite**. Copy the reported path and review the conflict preview instead. No database schema change is required for this delta patch.

## Human final review before publishing

Confirm the actual Article Status (Draft or Published), original publication date, author profile, factual claims, the image ALT text **in the saved CMS**, and editorial checkboxes. Then inspect the public HTTPS URL in Facebook Sharing Debugger, [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/), [Google Rich Results Test](https://search.google.com/test/rich-results), [Schema Markup Validator](https://validator.schema.org/), [PageSpeed Insights](https://pagespeed.web.dev/) and Google Search Console after publishing. Neither indexing nor social preview cache refresh can be guaranteed by the application.
