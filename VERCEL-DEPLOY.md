# Vercel Deployment Guide

This project is configured as one Next.js Vercel project. The frontend uses the App Router. The existing Express API is hosted through the same-origin serverless handler at `/api/*` in `pages/api/[...path].ts`.

## Important plan requirement

The site advertises marketing services and accepts bookings. Vercel's Hobby plan is limited to personal, non-commercial use. Use an eligible Pro or Enterprise team for a public commercial production deployment. Do not deploy this commercial site to Hobby as a workaround. No paid plan is activated by this guide.

## Update an existing Vercel deployment

### Check the production database

Use the database that the current production deployment already uses. Run this query in its SQL editor.

```sql
SELECT DATABASE() AS selected_database;
SELECT version, name, applied_at
FROM schema_migrations
ORDER BY version;
```

If versions 1 through 15 all have a non-NULL `applied_at`, this update needs no database schema changes. Migration 005 creates the admin authenticator tables, and migration 014 adds the shared serverless rate limit and upload tables. A missing migration ledger or an unfinished row needs review before an upgrade. [Migration recovery instructions](server/migrations/README.md)

For pending migrations, take a production backup and use a database account with migration permissions. From PowerShell at the project root, use the connection values for the existing production database. These commands use TiDB Cloud.

```powershell
$env:DB_HOST = "YOUR_PRODUCTION_TIDB_HOST"
$env:DB_PORT = "4000"
$env:DB_NAME = "YOUR_EXISTING_PRODUCTION_DATABASE"
$env:DB_USER = "YOUR_MIGRATION_USER"
$env:DB_DIALECT = "tidb"
$env:DB_SSL = "true"
$dbPassword = Read-Host "Enter the migration user's password" -AsSecureString
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new("", $dbPassword).Password
try {
  npm run db:migrate
  if ($LASTEXITCODE -ne 0) { throw "Database migration failed. Inspect the error before retrying." }
} finally {
  Remove-Item Env:DB_PASSWORD
}
```

For hosted MySQL, use the provider's port and TLS settings and set `DB_DIALECT` to `mysql`. After migration, verify the ledger again and close that PowerShell window. If you already have an admin account, use it for the next steps.

### Enable authenticator 2FA

In the project's **Environment Variables** settings, keep **Enable access to System Environment Variables** selected. The app uses these variables to run the embedded API on Vercel and recognize production and deployment domains. [Vercel system environment variables](https://vercel.com/docs/environment-variables/system-environment-variables#enable-system-environment-variables)

1. In the existing Vercel project, open **Settings → Environment Variables**. Select **Production** and add `SECURITY_TOTP_KEY` as a **Sensitive** variable. If the production database has enrolled accounts, keep the key that encrypted those accounts, including when those accounts were enrolled locally against the same database or migrated from another database. [Vercel sensitive variables](https://vercel.com/docs/environment-variables/sensitive-environment-variables)
2. For the first enrollment in a separate production database, generate a new Base64 key locally and paste only the value into Vercel.

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```

3. Set `SITE_ORIGIN` to the primary HTTPS origin shown under **Settings → Domains**, for example `https://your-project.vercel.app`. Open Admin on that domain. Keep the key in a secure backup and use the same value on future deployments.
4. Deploy the updated code. If you only changed variables, choose **Deployments → Redeploy** on the production deployment. The running build picks up the new values after redeployment. [Vercel environment variable settings](https://vercel.com/docs/environment-variables/managing-environment-variables)
5. Sign in to your admin URL and open **Account → Two-factor authentication → Set up authenticator**. Enter your password, scan the QR code, then enter your password and the current six-digit code to enable it. Save the recovery codes and verify a second sign-in with a fresh code.

### Verify the updated deployment

On the primary HTTPS domain, open `/api/health`, sign in to Admin, preview a draft, and open the site on mobile. If the TiDB cluster is in Singapore, use the Singapore function region (`sin1`) to reduce database round trips. Match the function region to the database's region for other providers. [Vercel function regions](https://vercel.com/docs/functions/configuring-functions/region)

Run Lighthouse in a clean browser profile on the production URL. For a local comparison, run `npm run build` and `npm start`, then audit the same origin as the local `SITE_ORIGIN`.

## Set up a new Vercel deployment

## A. Prepare TiDB first (on your Windows PC)

1. Keep the earlier database `raisul_marketing_lab` untouched; it has an interrupted migration record.
2. In the existing TiDB Starter cluster, create a new empty database:

   ```sql
   CREATE DATABASE IF NOT EXISTS raisul_marketing_lab_clean;
   ```

3. Extract this ZIP and open PowerShell in the project folder containing `package.json`.
4. Install dependencies:

   ```powershell
   npm ci
   ```

5. Set the TiDB values in the same PowerShell window. Copy the host and username from TiDB's Connect dialog:

   ```powershell
   $env:DB_HOST = "YOUR_TIDB_HOST"
   $env:DB_PORT = "4000"
   $env:DB_NAME = "raisul_marketing_lab_clean"
   $env:DB_USER = "YOUR_TIDB_USERNAME"
   $env:DB_DIALECT = "tidb"
   $env:DB_SSL = "true"
   $secure = Read-Host "Enter TiDB Password" -AsSecureString
   $credential = New-Object System.Net.NetworkCredential("", $secure)
   $env:DB_PASSWORD = $credential.Password
   ```

6. Run migrations from the local shell. Do not run schema migrations as part of the Vercel build:

   ```powershell
   npm run db:migrate
   ```

7. Verify in TiDB SQL Editor:

   ```sql
   USE raisul_marketing_lab_clean;
   SELECT version, name, applied_at FROM schema_migrations ORDER BY version;
   ```

   Expect versions 1 through 15 with non-NULL `applied_at`. If any migration fails, stop and inspect the schema before retrying. Never delete migration records or manually mark a migration as applied without verifying every statement.

## B. Create the first Admin account

Only after all 15 migrations are complete and the new database has no users:

```powershell
$env:ADMIN_EMAIL = "YOUR_ADMIN_EMAIL"
$env:ADMIN_NAME = "Site Administrator"
$secureAdmin = Read-Host "Enter a new admin password (14-128 characters)" -AsSecureString
$adminCredential = New-Object System.Net.NetworkCredential("", $secureAdmin)
$env:ADMIN_PASSWORD = $adminCredential.Password
npm run db:admin
Remove-Item Env:ADMIN_PASSWORD
Remove-Item Env:ADMIN_EMAIL
Remove-Item Env:ADMIN_NAME
```

Do not add `ADMIN_EMAIL` or `ADMIN_PASSWORD` to Vercel. The bootstrap is a one-time local operation. Enable 2FA after the first Admin login.

## C. Test before pushing

Run:

```powershell
npm run typecheck
npm test
npm run build
```

Fix any failure before continuing. The project root pushed to GitHub must contain `package.json`, `package-lock.json`, `next.config.ts`, `vercel.json`, `app/`, `pages/`, `server/`, `lib/`, and `public/`.

## D. Push the project to a new private GitHub repository

1. Create a new **Private** GitHub repository, for example `raisul-marketing-lab`.
2. Open PowerShell in the project root (the folder where `package.json` exists).
3. If this folder is not already a Git repository, run:

   ```powershell
   git init
   git add .
   git commit -m "Prepare Raisul Marketing Lab for Vercel"
   git branch -M main
   git remote add origin https://github.com/YOUR_GITHUB_USERNAME/raisul-marketing-lab.git
   git push -u origin main
   ```

   If `git remote add origin` says that `origin` already exists, inspect it with `git remote -v` and use the correct repository; do not overwrite an unrelated remote.

4. Never commit `.env`, `.env.local`, database dumps, passwords, SMTP credentials, API keys, or private keys. `.gitignore` excludes local environment files; keep it enabled.

## E. Import into Vercel

1. Open https://vercel.com/dashboard and choose **Add New → Project**.
2. Connect GitHub if prompted and import the new private `raisul-marketing-lab` repository.
3. Use these settings:

   | Setting | Value |
   | --- | --- |
   | Framework Preset | Next.js |
   | Root Directory | `./` (the repository root containing `package.json`) |
   | Install Command | `npm ci` |
   | Build Command | `npm run build` |
   | Output Directory | Default; leave blank |
   | Node.js Version | 24.x |
   | Function Region | Singapore (`sin1`), close to the TiDB Singapore region |

4. Do not set a custom output directory or add a second Express service. Frontend and `/api/*` are deployed together.
5. Add the environment variables in the next section before the first deployment if the import screen allows it; otherwise add them under **Project → Settings → Environment Variables** and redeploy.

## F. Configure Vercel Environment Variables

Add these to the **Production** environment. Do not add Preview variables pointing at the production database. Create a separate Preview database before enabling Preview deployments against a database.

| Variable | Value |
| --- | --- |
| `DB_HOST` | TiDB Connect host |
| `DB_PORT` | `4000` |
| `DB_NAME` | `raisul_marketing_lab_clean` |
| `DB_USER` | TiDB Connect username |
| `DB_PASSWORD` | TiDB password |
| `DB_DIALECT` | `tidb` |
| `DB_SSL` | `true` |
| `SITE_ORIGIN` | `https://YOUR_PROJECT.vercel.app` (replace with the actual assigned production domain) |
| `CRON_SECRET` | Random secret, at least 24 characters |
| `BOOKING_SMTP_KEY` | Random 32-byte Base64 key |
| `GMAIL_MAILBOX_KEY` | Random 32-byte Base64 key |
| `CONTACT_CONFIRMATION_SECRET` | Random 32-byte hexadecimal key |
| `SECURITY_TOTP_KEY` | Random 32-byte Base64 key; required when enabling authenticator 2FA |

Generate independent keys locally with:

```powershell
node -e "const c=require('node:crypto'); console.log('CRON_SECRET='+c.randomBytes(32).toString('hex')); console.log('BOOKING_SMTP_KEY='+c.randomBytes(32).toString('base64')); console.log('GMAIL_MAILBOX_KEY='+c.randomBytes(32).toString('base64')); console.log('CONTACT_CONFIRMATION_SECRET='+c.randomBytes(32).toString('hex')); console.log('SECURITY_TOTP_KEY='+c.randomBytes(32).toString('base64'))"
```

Copy the generated values directly into Vercel's encrypted Environment Variables. Do not paste secrets into chat or commit them to Git. Keep these keys stable across redeployments and backups; changing them can make saved encrypted email credentials or 2FA data unreadable.

Optional variables:

- `RESEND_API_KEY`, `RESEND_FROM`, and `RESEND_WEBHOOK_SECRET` only if using Resend.
- `DB_SSL_CA` only if TiDB's certificate chain requires a custom verified CA. TiDB mode enables TLS automatically.
- `SMTP_*` only for the optional legacy SMTP integration. Managed accounts can be entered through Admin → Email Settings after deployment.

Do not set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `RML_RUNTIME`, `INTERNAL_API_URL`, or `API_PORT` on Vercel. Vercel runtime detection is automatic.

## G. Deploy and verify

1. Click **Deploy**.
2. Wait for the build to complete. If it fails, open the Build Logs and fix the first actual error; do not change random settings.
3. Open the assigned production domain and check:
   - `/api/health` returns `{"ok":true}`
   - Home, About, all Service pages, Contact, Booking, Blog, and article routes load.
   - Direct URL refresh works on nested pages.
   - Admin login works over HTTPS; enable 2FA.
   - Content edits and publish persist after reload.
   - Booking and enquiry submissions persist in TiDB.
   - Media uploads and previously published media URLs load.
   - Email settings can save and test an approved sender account.
4. Once the final domain is assigned, set `SITE_ORIGIN` to that exact HTTPS origin (no path or trailing route) and redeploy.
5. The included `vercel.json` schedules `/api/tasks/maintenance` daily. Vercel sends `Authorization: Bearer <CRON_SECRET>` when the secret is configured. Short-interval email retries (around once per minute) need a scheduler that supports that frequency; the daily Vercel Cron is not a one-minute retry service on Hobby.

## H. Rollback

Use Vercel's Deployments page to redeploy the last known-good application build. A code rollback does not roll back TiDB data. Do not drop tables or revert migrations as part of an application rollback. Take a verified database snapshot before future schema changes.

## Status and limitations

This guide does not create a Vercel project, activate a paid plan, provision a TiDB cluster, or publish a public URL. Live TiDB authentication, migrations, cloud email delivery, and the final Vercel build must be verified by the project owner before production traffic is enabled.
