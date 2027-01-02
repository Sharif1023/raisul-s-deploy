# Raisul's Marketing Lab — SEO Blog Upgrade (2 January 2027)

This ZIP contains the **full existing project plus targeted SEO Blog additions**. Existing blog data, published state, historical migration files, admin authentication, website design and permissions were not replaced. The only new SQL migration is `019_blog_seo_performance_cache.sql`, which creates a separate cache table.

## Implemented in project source

| Requirement | Implementation |
|---|---|
| Blog CMS / custom per-post SEO | Preserved all existing create/edit/draft/schedule/archive/publish, per-post metadata/canonical/robots, rich editor, SEO checklist, Google Search Console integration. |
| Publish-time validation | Mandatory checks now apply to **new and modified** live/scheduled posts. Only completely unchanged previously published posts are grandfathered for unrelated CMS updates. New scheduled times must be in the future. |
| Original publication / update dates | First published date is preserved from previous published DB state; meaningful published edits set updated date. Existing published dates are read-only in the editor. |
| 301 redirects and removals | Slug changes retain existing permanent redirect behavior. Removing an article now allows 301 to another published article, normal 404 or explicit 410 Gone. SEO redirects and tombstones are validated for conflicts/loops; admin can manage 410 records. |
| Images / WebP / responsive | Existing Sharp WebP conversion/compression at upload is preserved. Public DB-hosted images now deliver on-demand, CDN-cacheable 16:9 (`wide`), 4:3 (`landscape`), 1:1 (`square`) derivatives, with responsive width options 320–1600. **These derivatives are generated on request, not all pre-written into DB at upload**. Old image URLs work without data backfill. Cover and body images use `srcSet`/`sizes`, width/height and proper loading priority. |
| Rich-text image SEO | ALT, title, captions and intrinsic dimensions are preserved; body images can be inserted with ALT+caption and captions edited later. Image markup uses figure/figcaption. No arbitrary raw HTML is accepted. |
| Schema markup | Shared builder creates BlogPosting, BreadcrumbList, Organization, WebSite and visible FAQPage markup. Server validates its own generated JSON-LD fields when changed articles are published. **This does not replace Google's Rich Results Test.** |
| Social previews | Existing OG/X metadata retained; visual social card preview added beside per-article SEO fields. Actual social-platform cache may lag. |
| SEO audit | Enhanced score checks real rich-editor link targets, known internal route availability, database-backed responsive variant support and human content-review attestation. Internal score is **not a Google rank/quality measurement**. |
| GSC | Added country/device aggregated blog performance, submitted sitemap statuses, expanded indexing/crawl information. Reuses existing encrypted read-only Google OAuth and DB caches. Does not request general-blog indexing. |
| PageSpeed / Core Web Vitals | Added on-demand mobile+desktop PageSpeed Insights measurements on live HTTPS published blog pages. Lab LCP/CLS and real-user LCP/INP/CLS when Google has enough field data; successful reports cached in `seo_performance_cache`. Optional `PAGESPEED_API_KEY`. |
| AI-assisted SEO | Optional **Generate SEO Settings with AI** admin button with server-only `SEO_AI_API_KEY`, typed/sanitized suggestion response and explicit human Apply action into **unsaved draft**. Never auto-publishes; does not claim search-volume or keyword-difficulty data. |
| Security and audit | Existing permissions, sanitization and media validation preserved. SEO/content draft edits, redirects and 410 publishing are now audit-logged. Added encrypted `.rmlbak` database+DB-media backups, strict staging-only restore and retention. |
| Preferred domain | When `SITE_ORIGIN` is a production HTTPS custom domain, Next.js can redirect the other `www` / non-`www` variant to that canonical host, if both domains are configured at the host/DNS. |

## Important limitations / external services

1. **Use your existing `.env`**. No secrets and no actual database are included. Do not copy a blank `.env.example` over your real `.env` or manually delete/edit old migration files.
2. The full project still uses the existing `site_state` JSON CMS with up to 50 blog posts / ~2MB blog payload. A dedicated-post database migration for much larger publishing volumes would be a separate architecture change; this update intentionally does not migrate or delete any live content.
3. GSC country/device/sitemaps and URL Inspection require a verified Google property and an authenticated account in Admin > Google Search Console. A read-only OAuth scope cannot submit a sitemap; use GSC itself for submission. Google does not guarantee indexing.
4. AI suggestions require `SEO_AI_API_KEY` in the **server-only** environment, outbound API access, authorized model/quota and human review. Without this optional key, all core SEO editing functions remain available.
5. PageSpeed requires the blog to be published on publicly reachable HTTPS and Google API availability. Field INP may be unavailable if Chrome UX Report lacks sufficient traffic. Key is optional for quotas. Do not infer CWV from SEO score.
6. Encrypted backups run on a **persistent Node/VPS/worker machine** with MySQL 8 CLI (`mysqldump`, `mysql`). Set an offsite `SECURITY_BACKUP_DIR`, secret `BACKUP_ENCRYPTION_KEY`, and schedule `npm run db:backup` with cron or Windows Task Scheduler. Vercel functions cannot replace durable offsite DB backups. For managed TiDB, enable and verify provider-native backups as well.
7. `npm run db:restore -- /path/to/file.rmlbak` is **deliberately blocked** on production or Vercel. Only run against a disposable staging DB with `RESTORE_CONFIRM=YES_REPLACE_DATABASE` and its private key. Store backups, passwords and encryption keys separately.
8. Google Rich Results Test, Schema.org Validator, PageSpeed, Google Search Console, production HTTP redirects/canonicals/sitemaps, real mobile devices, external links and actual Lighthouse scores still **require live deployment and manual verification**. Automated schema checks are only application-level preflight.
9. This container could not complete `npm ci` due unavailable npm networking. TypeScript syntax and import resolution were checked, but a full `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build` and live DB verification **have not run** here. See `SEO_BLOG_TEST_REPORT.md`.

## Safe setup and verification order

1. Extract upgraded ZIP into a **new** directory. Keep your current deployment and original database backed up.
2. Preserve existing `.env` and secret settings in the new copy; add `SITE_ORIGIN`, optional API keys and backup values as needed. Set both custom domains on the hosting dashboard if using automatic www redirect.
3. In the new project directory, use Node.js 22.13+: `npm ci` (with normal internet access).
4. Test on a disposable **staging database** first. Run `npm run db:migrate`. Verify the new version **019** and existing versions **001–018** in `schema_migrations`.
5. Run `npm run typecheck`, `npm test`, `npm run test:integration` (staging only), and `npm run build`. Fix any environment-specific errors before deploying.
6. Start `npm run dev`; test article edit, SEO edits, draft/preview, critical SEO publish rejection, scheduled posts, slug 301 and deletion 404/410, responsive media URL `?variant=wide&width=640`, sitemap, robots, and server-generated `<head>`/JSON-LD.
7. Configure GSC OAuth in Admin and inspect a published URL; use Google's **Rich Results Test**, **URL Inspection** and **PageSpeed Insights** against the actual live URL.
8. Schedule encrypted backups outside Vercel, verify offsite copies and rehearse a staging restore before switching production traffic.

### Optional `.env` additions

```ini
SITE_ORIGIN=https://your-canonical-domain.example
SEO_AI_API_KEY=replace-with-a-real-secret
SEO_AI_MODEL=gpt-4.1-mini
PAGESPEED_API_KEY=optional-google-api-key
SECURITY_BACKUP_DIR=/absolute/persistent/offsite-backed-up-directory
BACKUP_ENCRYPTION_KEY=64-characters-of-random-hex
BACKUP_RETENTION_DAYS=14
```

### New files and important source locations

- `lib/blog-link-check.ts`, `lib/blog-structured-data.ts`, `lib/blog-seo-audit.ts`, `lib/blog.ts`
- `server/media.ts`, `server/blog-pagespeed.ts`, `server/seo-assistant.ts`, `server/gsc-service.ts`, `server/gsc-router.ts`, `server/app.ts`
- `app/admin/blog-editor.tsx`, `app/admin/blog-performance.tsx`, `app/admin/blog-rich-editor.tsx`, `app/admin/gsc-dashboard.tsx`
- `app/blog/blog-view.tsx`, `app/blog/blog-rich-text.tsx`, `app/robots.ts`, `proxy.ts`, `next.config.ts`
- `server/migrations/019_blog_seo_performance_cache.sql`
- `scripts/blog-backup.mjs`, `scripts/blog-restore.mjs`
- `tests/blog-seo-completion.test.ts`, adjusted existing integration tests

**Be careful:** A code-complete feature does not mean Google, a CDN, the browser, and your production database have passed a real-world integration test. Do the staging/live checks listed above.
