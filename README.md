# Raisul’s Marketing Lab

See [DEPLOYMENT.md](DEPLOYMENT.md) for the Vercel runtime, cloud MySQL configuration, migration, verification and rollback. For TiDB Cloud Starter on Windows, follow [TIDB-SETUP.md](TIDB-SETUP.md) for the clean-database setup and Admin bootstrap.

A Next.js, TypeScript, Node.js, Express and MySQL application migrated from the supplied portfolio. The Original layout includes Home, three service pages, About, Contact and Blog. Tailwind is compiled at build time. Fonts, responsive portraits and service images are served locally.

## Run with Docker Compose

1. Copy `.env.example` to `.env`. Set different strong values for `DB_PASSWORD` and `DB_ROOT_PASSWORD`. If the public port changes, update both `PORT` and `SITE_ORIGIN`.
2. Run `docker compose up -d --build`. The application migrates and seeds the site once MySQL is ready.
3. Set the initial administrator’s email and a password of at least 14 characters. The following commands prompt in the terminal and do not store the password in the project.

   ```bash
   read -r -p 'Admin email: ' ADMIN_EMAIL
   read -r -s -p 'Admin password: ' ADMIN_PASSWORD
   printf '\n'
   export ADMIN_EMAIL ADMIN_PASSWORD
   docker compose run --rm -e ADMIN_EMAIL -e ADMIN_PASSWORD app npm run db:admin
   unset ADMIN_EMAIL ADMIN_PASSWORD
   ```

4. Open [the public site](http://localhost:3000) and [Admin](http://localhost:3000/admin). The initializer refuses to run after the first account is created.

For local development with an existing MySQL 8.4 instance, create an empty database and an application user with access to that database. Configure `.env`, run `npm ci`, then `npm run db:migrate`. Supply `ADMIN_EMAIL` and `ADMIN_PASSWORD` as environment variables to `npm run db:admin`. Start both services with `npm run dev`. For a production build use `npm run build` and `npm start`. Node.js 22.13 or later is required.

## Update an existing installation

Keep the existing `.env` and MySQL database. With Docker Compose, run `docker compose up -d --build` with the existing volume. Startup applies the migration. For a direct Node.js installation, run `npm ci`, `npm run db:migrate` and `npm run build`, then restart the app. The migration adds tables and preserves existing accounts, drafts, published content, media and enquiries.

Migrations are versioned in `schema_migrations` and serialized with a database-specific MySQL advisory lock. Existing installations are adopted by the unchanged version 1 baseline without replacing saved content. Future explicit schema changes go in numbered SQL files under `server/migrations/`; applied files are checksum-checked and must stay unchanged. Back up before upgrades. An interrupted or failed migration stops startup for inspection because MySQL DDL may already have committed. See [migration authoring and recovery](server/migrations/README.md).

## Daily admin work

The Blog includes the six sample articles and sample testimonial from the design preview. The public listing starts with the articles. A new database or an untouched empty Blog gets these examples automatically. For a customized Blog, **Pages & content → Blog → Page fields → Page content** has a button to fill empty sections with preview samples in the draft. Select **Articles** to format an article's title, excerpt and body. **Show live preview** displays the current draft's article and card as you edit. Use **Section order** to change visibility and **Publish** to apply draft changes.

| Area | Controls |
| --- | --- |
| Overview | See publication status, seven days of site activity and the latest enquiries your account can access. |
| Pages & content | Select Home, About, a service page, Blog or Contact. Use Visual editor for a Desktop or Mobile preview and Page fields for the full settings. Each page has section order and visibility controls. |
| Home fields | Manage copy, links, shared logo, imagery, navigation, section order, visibility and custom sections. |
| About fields | Edit the introduction, portrait, biography, experience highlights, expertise, working process, contact invitation and SEO. Add, reorder or remove up to six items in each list. The home About section, header and footer link to `/about`. In About page fields, Ask AI links controls the prompt, website, labels, icons and provider visibility. |
| Client reviews | Select Home → Edit client reviews. Choose text, image or video for each review. Add an optional destination link. Images can be uploaded or linked. Upload MP4 or WebM clips up to 12 MB or use an HTTPS video file, YouTube or Vimeo link. The editorial gallery opens photos and videos in a centered modal and loads video only after selection. Add client details, show or hide each review, and reorder up to 20 entries. Example reviews stay labelled until replaced with genuine feedback. |
| Footer fields | Under Home → Page fields → Footer, edit the shared logo, description, column headings, links, contact details and copyright text. Configured Contact social profiles also appear as footer icons. |
| Service fields | In Content sections → Service offerings, upload, preview, replace or remove images and set alt text for each offering. Drag-free reorder buttons and visibility settings apply per service. The public grid uses three columns on desktop and two on phones. Edit the hero, details, tools, FAQ and SEO. Related work displays up to 24 projects in an animated image stack. With two or more projects, it advances every five seconds and provides previous, next, project selection and pause controls. |
| Contact fields | Edit page copy, background, WhatsApp, Facebook/LinkedIn/Instagram/X profiles, consultation hours and booking questions. Leave a social URL empty to hide its icon. |
| Blog | Use Page fields → Page content for the landing page, optional partner strip and testimonial. Use Articles to edit covers, categories, publication dates, author overrides and related links. Article layout controls the author profile, recent articles, archive, sharing and related sections. Section order controls the landing page layout. Save drafts to preview and mark articles visible before publishing. |
| Appearance | Choose a named palette using its color swatches. Website font updates headings and body copy together. A separate Heading font can override it. Choose the default mode and whether visitors can switch between Light and Night. |
| Media library | Upload a JPEG, PNG, WebP, AVIF or GIF image up to 7 MB or add an HTTPS image URL. Each editable site image also accepts a device upload or URL directly. Uploads are optimized as WebP. Archived items remain available to existing pages and revisions. |
| SEO and form | Manage title, description, canonical URL, favicon, social share image and indexing. Configure whether the enquiry form submits online and what confirmation to show. |
| Enquiries | Search and filter incoming messages, update status, view reserved consultation times, release a slot and export matching rows. Account permissions govern each action. |
| Analytics | Compare 7, 30 or 90 days of first-party traffic and events, page and UTM campaign views, approximate country counts, and enquiry totals. Daily analytics use UTC. The dashboard reports event counts. |
| Tracking | Enable built-in analytics and see recorded visits per public page and published article, including zero counts. Enter GA4 and Meta Pixel IDs in Direct mode or use GTM. |
| Publishing and revisions | Choose Publish to save and publish the current changes in one step. Save draft is available for edits awaiting review. Restoring a revision loads it into the draft. |
| Team and Audit | View a member's effective permissions and choose Edit access to override their role defaults. Create or disable accounts and review administrative activity. |
| Account | Change your password. Administrators can change the sign-in path using Admin login address. The saved path becomes the login page. |

Administrators have full access. Editors start with draft, appearance, SEO and media permissions. Analysts start with analytics, enquiry status and export access. Use Team → Edit access → Customize access to grant or remove rights for an individual account. A custom Publish grant allows that member to publish from the Visual editor.

The Contact form can reserve a 30-minute consultation. The schedule uses Bangladesh time. The booking page suggests the visitor's time zone and lets them browse popular locations or search by city, country, region, IANA identifier or UTC offset. Dates and times use the selected zone, and the confirmation and Enquiries show the corresponding Bangladesh time. Visitors answer the configured questions before submitting. The form also accepts an enquiry without reserving a time.

The Contact title, contact links and booking form use the same content width. The service pages use the active site palette and fonts for the hero, process, work samples and FAQ. Their on-page links jump to the relevant content. The pages use scroll reveals, desktop parallax and short transitions for visitors who allow motion.

## Booking email accounts

Open **Admin → Email Settings**. Add Personal Gmail, Google Workspace, Hosting / cPanel or Custom SMTP. Gmail and Workspace use `smtp.gmail.com:465` with SSL/TLS and a Google App Password. Google requires 2-Step Verification, and some Workspace organizations restrict App Passwords. Use the provider's outgoing SMTP host, port, security mode, username and authorized sender for hosting or custom accounts. The SMTP server must allow that sender address and be reachable from the application host using verified TLS. [Google App Password requirements](https://support.google.com/accounts/answer/185833)

Choose **Test connection** to check authentication. Use **Send test email** to check that the relay accepts a message from the configured sender. **Make active** checks SMTP authentication again before changing the active account. Import a previously saved Gmail mailbox with **Import existing Gmail**, then activate it when ready. Leaving the password field blank during an edit keeps the saved password. Changing the provider, host, port, security or username requires entering the password again.

For a new scheduled booking, the active account sends a confirmation to the visitor and receives a separate notification in its own inbox. The app saves the booking and queues both messages together. Switching or removing an account leaves already queued messages on their original configuration. If you remove the active account, delivery for new bookings pauses until you activate another one. Before the first activation, bookings use the previous email setup. Home and Contact enquiries submitted without reserving a time continue to use the enquiry settings below.

Follow the two delivery rows using the booking reference under **Recent booking email deliveries**. **Accepted by SMTP** means the relay acknowledged the message. Inbox placement and bounces are handled by the provider. Explicit temporary failures retry with backoff. If the connection drops during delivery and acceptance is uncertain, check the provider for the message before sending it again.

### One-time deployment setup

- Apply database migration 013 before starting the release. Run it with `npm run db:migrate` or use the existing Compose startup command.
- Provision a stable server-side `BOOKING_SMTP_KEY` containing 32 random bytes in base64. Generate it using `openssl rand -base64 32` and store it with your deployment secrets. If this is unset and the original `GMAIL_MAILBOX_KEY` is already set, the app derives a separate booking key from it. Keep the effective key the same across replicas, restarts and recovery. Account credentials and SMTP queue snapshots use authenticated encryption. Never put mailbox credentials into the environment for managed booking accounts.
- Set the public HTTPS `SITE_ORIGIN` and a stable `CONTACT_CONFIRMATION_SECRET` if visitors should receive an email-address verification link within the booking confirmation. Booking receipts and notifications can send without the verification link.
- Run the existing long-lived Node/Express process with both queues and access to the same database. Allow outbound connections to the SMTP provider's public port. A request-only or serverless deployment needs its own always-running queue worker to run this architecture.

## Existing enquiry email notifications

### Connect a Gmail mailbox

Use **Admin → Pages & content → Contact → Email notifications** to set the Gmail address for the site's Home and Contact enquiries. The same address appears on the public email links and sends the visitor's confirmation email. The confirmation goes to the email address the visitor entered.

1. Copy `.env.example` to `.env` and fill in your site URL and database credentials. Use your public HTTPS URL for `SITE_ORIGIN` in production.
2. Generate the two email secrets and paste the output into `.env`. Keep the values across deployments and use the same values on every application instance.

   ```sh
   node -e "const c=require('node:crypto'); console.log('GMAIL_MAILBOX_KEY='+c.randomBytes(32).toString('base64')); console.log('CONTACT_CONFIRMATION_SECRET='+c.randomBytes(32).toString('hex'))"
   ```

3. For a direct Node installation, run `npm run db:migrate`, build and restart the app. Docker Compose applies the migration and starts the app with `docker compose up -d --build`.
4. Turn on 2-Step Verification for the Gmail account and create a [Google App Password](https://myaccount.google.com/apppasswords). Enter the address and the App Password in **Email notifications**, enable enquiry notifications, and save. Gmail authenticates the mailbox before the change takes effect. See [Google's App Password guide](https://support.google.com/accounts/answer/185833).

To switch accounts, enter the new Gmail and an App Password created for that account, then save. Public links and new enquiries use the new address. Queued admin notifications keep the address saved with the enquiry. The App Password is stored encrypted on the server.

The host must allow outbound TLS to `smtp.gmail.com:465`. The admin delivery counts report when Gmail accepts a message. [Google's SMTP settings](https://developers.google.com/workspace/gmail/imap/imap-smtp)

### Existing Resend or SMTP setup

1. In Resend, add a domain or subdomain you own and publish the DNS records Resend provides. Wait for **Verified**, then create a **Sending access** API key for that domain. Use a sender address on the verified domain for `RESEND_FROM`. The Gmail address that receives the messages belongs in Admin.
2. In **Resend → Webhooks**, add `https://YOUR-SITE/api/webhooks/resend`. Subscribe to `email.delivered`, `email.bounced`, `email.failed` and `email.suppressed`. Copy the endpoint's signing secret.
3. Set `RESEND_API_KEY`, `RESEND_FROM` and `RESEND_WEBHOOK_SECRET` in the server environment. For a direct Node installation, run `npm run db:migrate`, build and restart. Docker Compose applies the migration on startup with `docker compose up -d --build`.
4. In **Pages & content → Contact → Email notifications**, enter the recipient, enable notifications and choose **Save email settings**. Submit from Home and Contact, use **Refresh delivery status**, and check the recipient's inbox. Change the address and repeat to test routing to the new inbox.

The app saves enquiries even when email is disabled, the recipient is blank, or the provider is unavailable. Each queued notification keeps the address saved when its enquiry was received. Temporary Resend errors retry with the same payload and idempotency key within Resend's 24-hour window. **Delivered** means Resend confirmed acceptance by the recipient's mail server. **Awaiting delivery confirmation** means the provider accepted the API request and the app is waiting for a signed event. Use Reply in the notification to reach the visitor.

Existing installations can continue to use their SMTP relay when all Resend variables are empty. SMTP relay acceptance is reported separately from confirmed delivery. On upgrade, old attempts without a recorded relay acknowledgement are marked failed so they cannot be sent twice. The enquiries are still available in the inbox. Security alerts continue to use the SMTP settings below.

### Visitor email confirmation

Visitor confirmation uses the connected Gmail mailbox or the existing Resend setup. Both need `CONTACT_CONFIRMATION_SECRET` and the public HTTPS site address in `SITE_ORIGIN`. When using Resend, keep click tracking off for the sending domain. The Resend webhook reports failed visitor deliveries.

Home and Contact submissions each queue a branded email to the visitor’s submitted address. The link is valid for 24 hours and the visitor confirms it on the site. For 30 days after submitting, they can request a replacement from the submission receipt or an expired link, subject to a two-minute cooldown and four sends per address in a 24-hour window. Resending replaces the previous link. View confirmation status in **Enquiries** and provider setup in **Pages & content → Contact → Email notifications**. Admin email notifications have their own recipient and delivery status.

## Security Center

Administrators can open **Security Center** to review severity and unread counts, acknowledge or resolve alerts, review sign-ins and audit actions, manage time-limited IP blocks, inspect submitted locations, and export filtered security events. The dashboard refreshes alerts automatically while the tab is visible. Treat traffic spikes and new sign-in patterns as signals to investigate. Security events and sign-in telemetry default to 90 days of retention and can be configured with `SECURITY_LOG_RETENTION_DAYS`.

- **Authenticator 2FA:** Set a unique, base64-encoded 32-byte `SECURITY_TOTP_KEY` in the server environment. For example, generate it with `openssl rand -base64 32` and store it in your deployment's secret store. Keep the same key across application instances and protect a recovery copy. Each team member enrolls in **Account → Two-factor authentication** and saves their one-use recovery codes privately. Authenticator codes are replay-checked and sign-in attempts are rate limited.
- **Critical alerts:** Set `SECURITY_ALERT_EMAIL` to the administrator's alert inbox and use the existing `SMTP_*` settings. The worker sends critical events within a polling cycle when SMTP is available, retries delivery, and reports accepted, waiting and failed messages. Delivery to an inbox still depends on the relay. Only event type and reference are sent; detailed records stay in Security Center.
- **Backups:** Set `SECURITY_BACKUP_DIR` to an absolute directory your backup job writes to and `SECURITY_BACKUP_MAX_HOURS` to its expected freshness window. Have the job write a temporary filename and rename the successful dump to its final `.sql`, `.sql.gz`, `.dump` or `.xbstream` filename. The monitor checks for completed, nonempty files. Schedule restore drills separately. With Compose, mount the backup directory into the app read-only and use the path inside the container.
- **Location.** Submitted bookings display their approximate IP location in the administrator’s **Enquiries** inbox. The bundled country database works when the app receives a public client IP from a trusted ingress. Set `SECURITY_GEO_CITY_DB` to a local GeoIP City MMDB for city or region results and optionally set `SECURITY_GEO_NETWORK_DB` to a local ISP or ASN MMDB. Mount custom databases read-only when using Compose. Public forms explain approximate IP lookup and submit without a browser location request. The location record is deleted with its enquiry and expires according to `CUSTOMER_LOCATION_RETENTION_DAYS`.
- **Availability:** The built-in checks probe the API, database, backup freshness and SMTP while the application runs. Use an external uptime monitor to detect complete host or process outages.

Apply the numbered migrations before starting the updated app on an existing database. The new tables and foreign keys leave existing content, users and bookings in place.

## Public service routes

| Route | Service |
| --- | --- |
| `/facebook-ads-2` | Facebook and Instagram advertising |
| `/google-ads` | Google Ads management |
| `/web-analytics` | Web analytics and tracking |
| `/contact` | Contact, WhatsApp and consultation booking |
| `/about` | Biography, experience, expertise and working approach |
| `/blog` | Published articles |
| `/blog/[slug]` | Public article with SEO metadata and structured data |
| `/preview?service=google-ads` | Example authenticated service draft preview |
| `/preview?page=contact` | Authenticated Contact draft preview |
| `/preview?page=about` | Authenticated About draft preview |
| `/preview?page=blog&post=[slug]` | Authenticated Blog article preview |

The Services submenu opens on hover on desktop and has a disclosure control for keyboard and touch. Aliases under `/services/` redirect to the canonical routes. The three service routes load published CMS data at request time. The Express cache is invalidated when publishing succeeds. The sitemap includes the indexable public pages. The service pages include Service and BreadcrumbList structured data.

The homepage heading keeps its three editable lines together and scales them to the available width. On mobile the heading uses the full content width and the portrait moves below the text and actions. About and social fields receive defaults when loading older saved content; no database reset is needed. If an older custom admin login path conflicts with a public route such as `/about`, the effective login address falls back to `/admin`; choose a new address in Account when ready. Existing authentication and account permissions still apply.

### Content and image sources

The copy is based on the original [Facebook Ads](https://raisulsmarketinglab.com/facebook-ads-2/), [Google Ads](https://raisulsmarketinglab.com/google-ads/) and [Web Analytics](https://raisulsmarketinglab.com/web-analytics/) pages. Hero artwork comes from those pages. The three selected work samples come from the Previous Work galleries on the [original homepage](https://raisulsmarketinglab.com/). Images are packaged as responsive WebP derivatives. Work sample images preserve the published records as visual examples. The new copy makes no claim about guaranteed results. The original uploaded images remain available under `public/assets/images/`.

To regenerate the homepage portrait and portfolio image sizes, run `node scripts/prepare-images.mjs`. To regenerate the service assets, pass a directory containing the original JPEGs named `meta.jpg`, `google.jpg`, `analytics.jpg` and the corresponding `*-case.jpg` files. Originals for the service images and corresponding selected work are:

| Asset | Reference filename on the original site |
| --- | --- |
| meta | Facebook-ads-Traffic-Sales-Leads.jpg |
| google | Google-ads-Traffic-Sales-Leads.jpg |
| analytics | Conversion-Tracking-Google-Tag-Manager-Google-Analytics-4.jpg |
| meta-case | 10x-ROAS-Facebook-Instagram-Ads-for-Ecommerce-Health-Beauty-1-scaled.jpg |
| google-case | B2B-Google-ads-ppc-serach-Pmax-Campaigng-2.jpg |
| analytics-case | GA4-and-Facebook-pixel-setup-by-GTM.jpg |

## Public navigation and motion

The shared Back control uses browser history for same-site navigation. Direct article visits fall back to Blog, direct service visits to the Home services section, and top-level pages to Home. The separate Back-to-Top button displays the current scroll percentage.

About uses a 4.5-second rotating expertise carousel with arrows, dots, drag and swipe. Motion responds to the system reduced-motion setting.

## Tracking setup

First-party page views are enabled by default and can be disabled in Admin → Tracking. They use no cookies or analytics popup. When a trusted public client IP is available, the bundled GeoIP data provides an approximate country code. The page-view table does not store visitor IP addresses or GPS coordinates. Apply migration 008 to add the country column. First-party click and enquiry-event counts have their own setting. In Direct mode GA4 waits for analytics consent and Meta Pixel waits for marketing consent. GTM mode waits for both choices. Enquiry names, emails, websites and business goals are stored separately from analytics events.

The GTM container receives these custom data layer events: `rml_page_view`, `rml_contact_click`, `rml_whatsapp_click`, `rml_portfolio_view`, `rml_lead_submit`. Configure the container’s triggers, consent checks and destination tags. The original website design is available with consent declined. Preview never sends leads or tracking events. Rotate Consent version when the site’s tracking purposes change.

Use GA4 DebugView, Meta Events Manager Test Events or GTM Preview with your account and domain after configuring IDs. This project includes browser Pixel support.

## Client reviews and service cards

Open **Admin → Pages & content → Home → Client reviews**. Select **Add image review** or **Add video review**, then upload the file or enter its HTTPS URL. Videos accept MP4 or WebM uploads up to 12 MB and supported YouTube or Vimeo links. You can also add a video cover image. Enable **Show client reviews on Home** and select **Publish** to apply the edits.

The responsive offering card is in `components/ui/gradient-card.tsx`, with the class utility in `lib/utils.ts`. The project already uses TypeScript and Tailwind CSS. Run `npm ci` to install the card’s dependencies. Its colors follow the site’s theme. Card titles, descriptions, images, alt text and visibility come from **Service → Content sections → Service offerings**.

The Related Work carousel uses `components/ui/animated-testimonials.tsx` with theme styles in `app/service-work-carousel.css`. Edit the project order, titles, descriptions, images and links in **Admin → Pages & content → service page → Page fields → Related work**. The same Unsplash photos listed below fill in when a project has no image.

Time zone search uses public-domain [IANA time zone data](https://www.iana.org/time-zones), including 2026f identifiers and aliases. UTC offsets use the browser's installed time zone rules. The bundled December 2026 IP-to-Country Lite file is [provided by DB-IP](https://db-ip.com/db/download/ip-to-country-lite) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Replace `server/data/dbip-country-lite.mmdb` with a current release to refresh the lookup.

The service cards use cropped, locally stored photos from Unsplash for [Meta Ads](https://images.unsplash.com/photo-1516321318423-f06f85e504b3), [Google Ads](https://images.unsplash.com/photo-1460925895917-afdab827c52f), and [Web Analytics](https://images.unsplash.com/photo-1551288049-bebda4e38f71).

## Production operation

- Set an HTTPS `SITE_ORIGIN` and terminate TLS at the hosting ingress. The API binds to loopback and is reached through the Next.js same-origin route. Keep MySQL on a private network. Terminate traffic for the approved origin only.
- For per-visitor rate limits behind a reverse proxy, set `TRUSTED_CLIENT_IP_HEADER` (for example, `x-real-ip`) only when that trusted ingress is the sole public entry and replaces the header with one verified client IP. Restrict direct access to Next.js and keep the API private. Do not copy a visitor-supplied header or blindly trust an existing `X-Forwarded-For` chain. Compose forwards this environment variable to the app but does not establish ingress trust. Leave it unset for direct public access; without trusted forwarding, API limits share the loopback proxy address.
- Back up the MySQL database. It contains content, media, leads, user accounts and revisions. Uploaded media URLs are public assets. Keep private files outside the media library.
- Use `npm run db:prune` or `docker compose exec app npm run db:prune` daily to apply analytics retention and delete expired sessions.
- Set a managed database TLS CA using `DB_SSL_CA` where appropriate. Keep secrets in the hosting environment.
- Frontend/app code is packaged for a Node.js runtime. A static-only upload cannot serve the API, authenticated CMS, enquiries or MySQL.

## Verification

See [PERFORMANCE.md](PERFORMANCE.md) for this release’s performance measurements, browser checks and main source files. [VERIFICATION.md](VERIFICATION.md) records earlier release checks.

## Development

- `app/` contains the public React renderer, admin dashboard, draft preview and same-origin API route.
- `server/` contains the Express API, MySQL schema, owner setup, sessions, uploads and analytics.
- `lib/site.ts` defines the content model and validation. `generated/` holds the design tree, palette data and original field defaults.
- `public/` contains the original assets and migrated browser interaction scripts. `scripts/import-design.py` can regenerate the design from the supplied source HTML using Python and lxml. Existing field IDs depend on the source markup, so review ID changes before re-importing against a database with saved edits.
- `npm run typecheck`, `npm test` and `npm run build` are available for verification.
- `npm run test:integration` exercises database-backed authentication, permissions, draft/publication conflicts, reservations, media, analytics, SMTP retries and migrations in a newly created `rml_test_*` schema. It drops only its own schema after closing the test server. Use a local development database account with permission to create and drop test schemas; the configured site database is preserved.
- After a build, `npm run test:browser` starts a disposable manual browser-test environment at `http://localhost:3100` with its API on loopback port 4100. It prints test-only sign-in details, deliberately delays settings saves and email refreshes, and disables external email delivery. Override ports with `TEST_PORT` and `TEST_API_PORT`. Stop it gracefully with a loopback `POST http://127.0.0.1:4100/__test/shutdown` (or the selected API port); it closes both services and removes its test schema.

The CMS controls the editable website data while the supplied design and component behavior are maintained in source code. New component types, third-party container logic and deployment policies are developer changes.
