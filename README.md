# Raisul’s Marketing Lab

Next.js App Router website with an authenticated content workspace, Express API and MySQL/TiDB storage. The existing public components also render the admin’s desktop/mobile live preview.

## Admin workflow

Open your configured admin address (the default is `/admin`). Under **Website pages**, select a page, edit in **Live editor** or **Content & sections**, and use **Save draft** or **Publish**. Saved-draft preview is private. Publish copies the current validated draft to the public site; revisions remain available for recovery.

| Area | Controls |
| --- | --- |
| Home | Current hero copy/image, case-study button, navigation, active sections, custom sections, reviews, shared footer |
| Home → Page settings | AI links visibility/title and the growth call to action |
| About | Introduction, portrait, story, AI providers, statistics, expertise, process, CTA, section order/visibility and SEO |
| Services | Hero/checklist, process, related work, FAQs, consultation/WhatsApp buttons, section order/visibility and SEO |
| Previous Work | Separate Facebook Ads, Google Ads and Web Analytics collections; Home cards, project images/text/links, visibility, ordering and SEO |
| Case Studies | Case content, metrics, galleries, Home assignments, section order and SEO |
| Blog | Articles, rich text, covers, authors, listing/article layout, partners, CTA and SEO |
| Contact | Page copy/background, social profiles, WhatsApp, consultation questions, platform choices and booking availability |
| Contact → Page settings | Existing split-layout dimensions, colours and booking-step labels |
| ROAS / ROI | Calculator copy, guides, FAQs, CTA, enablement and search settings; shared currency/report controls |
| Global controls | Shared colours/buttons, motion, calculator navigation and reports |
| Appearance | Existing theme, colours and typography |

Calculator settings and global controls remain administrator-only. Content, SEO, publishing and media permissions retain their existing scopes. Invalid destinations are rejected by the server. Form validation, calculator arithmetic and account security use the application’s functional rules.

### Previous Work storage

`site.previousWork` is the saved source for Home galleries and `/previous-work/[category]`. Service-page **Related work** keeps its independent `servicePages[slug].examples` collection. The initial content migration preserves the former displayed combination of saved service samples and imported images, then stops appending imported projects during rendering. Empty saved collections stay empty.

Migration `016_previous_work_content.sql` adds `site_content_migration_backups`; its transactional TypeScript backfill upgrades draft, public content and historical revisions without replacing existing fields. Original JSON snapshots are retained in the backup table. A successful repeat migration does not import projects again. Keep `lib/previous-work-data.json`: it is still used for legacy snapshots and new-install defaults.

### Motion

Existing installations receive the previously effective review timing (6 seconds per tile) and project timing (2 seconds). After that one-time normalization, the saved motion controls drive the real frontend. Reduced-motion and interaction-pause behaviour still apply.

## Local setup

Use Node.js 22.13 or newer with a separately installed MySQL server for local development. Docker is not required. Keep local and production databases independent. Install the exact dependencies from the lockfile:

```bash
npm ci
```

For a new installation, create your local `.env` from `.env.example` and configure database and site URLs. Preserve an existing `.env` and its encryption keys when updating. Never commit real credentials.

```bash
npm run db:migrate
npm run db:admin
npm run dev
```

`db:admin` is for initial account setup. An ordinary existing-install update only needs the migration command after applying source changes. Do not reset or overwrite a database to apply a source or content update.

For production:

```bash
npm run build
npm start
```

Detailed environment, Node hosting, TLS and email settings remain in [DEPLOYMENT.md](DEPLOYMENT.md). Use [TIDB-SETUP.md](TIDB-SETUP.md) for TiDB and [VERCEL-DEPLOY.md](VERCEL-DEPLOY.md) for function deployment.

## Repository map

- `app/`: public pages, shared views, admin editors and draft preview.
- `lib/`: validated content models, defaults, permission definitions and public helpers.
- `server/`: API, persistence, booking/email delivery, media and account/security services.
- `server/migrations/`: ordered migration files; previously applied files must remain unchanged.
- `generated/`: runtime design tree, fields, palettes and browser behaviours. These files are required.
- `public/assets/`: frontend media and fonts. Keep assets referenced by saved content/revisions.
- `scripts/`: startup and asset maintenance tools.
- `tests/`: existing regressions plus CMS persistence, permissions and migration coverage.

This cleaned project excludes Docker files, historical patch installers and unused root-level images. Frontend, backend, CMS, Blog SEO, runtime assets, migrations and tests are preserved. Localhost and production use independent database configurations.

## Verification

```bash
npm run typecheck
npm test
npm run build
```

The integration suite requires a separately configured database account permitted to create disposable test schemas:

```bash
npm run test:integration
```

Never point destructive test setup at an existing production schema. The existing test harness generates and removes its own `rml_test_*` schemas.

## Source and licence notices

Existing copy and hero artwork were supplied from the original [Facebook Ads](https://raisulsmarketinglab.com/facebook-ads-2/), [Google Ads](https://raisulsmarketinglab.com/google-ads/) and [Web Analytics](https://raisulsmarketinglab.com/web-analytics/) pages; work samples came from the supplied Previous Work galleries. Source images remain in `public/assets/images/`. `scripts/prepare-images.mjs` regenerates the responsive derivatives.

Time-zone search uses public-domain [IANA time zone data](https://www.iana.org/time-zones). Browser time-zone rules determine displayed UTC offsets. The bundled IP-to-Country Lite database is [provided by DB-IP](https://db-ip.com/db/download/ip-to-country-lite) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Existing locally stored Unsplash photos: [Meta Ads](https://images.unsplash.com/photo-1516321318423-f06f85e504b3), [Google Ads](https://images.unsplash.com/photo-1460925895917-afdab827c52f), [Web Analytics](https://images.unsplash.com/photo-1551288049-bebda4e38f71). Component source retains its applicable licence notices.

For migration authoring and interrupted-migration recovery, see [server/migrations/README.md](server/migrations/README.md). This content update does not alter previously applied migration definitions.

## SEO Blog CMS upgrade (2027-01-02)

See [SEO-BLOG-UPGRADE.md](SEO-BLOG-UPGRADE.md) for the requirement-by-requirement source additions, environment keys, safe migration/deployment sequence and [SEO_BLOG_TEST_REPORT.md](SEO_BLOG_TEST_REPORT.md) for verified vs. unverified tests. The upgrade preserves existing published CMS data and adds migration 019 for PageSpeed cache.
