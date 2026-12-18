# Cloudflare Production Deployment Checklist

Concise step-by-step guide for launching a new client academy on **Cloudflare Workers + D1 + R2 + Pages**.

> **Windows PowerShell note:** Always use `npm.cmd` and `npx.cmd` instead of bare `npm` or `npx`.

---

## 1. Prerequisites & Authentication

1. Install dependencies from the repository root:
   ```powershell
   npm.cmd install
   ```
2. Authenticate Wrangler with your Cloudflare account:
   ```powershell
   npx.cmd wrangler login
   ```
3. Customize `config/platform.config.ts`, `config/theme.config.ts`, `config/features.config.ts`, and `config/taxonomy.config.ts` for the client academy.

---

## 2. Create the D1 Database & Apply Remote Migrations

1. Create a new D1 database for the client:
   ```powershell
   npx.cmd wrangler d1 create <client-academy-db>
   ```
2. Copy the returned `database_id` and `database_name` into `apps/api/wrangler.toml` under `[[d1_databases]]`.
3. Apply all Drizzle migrations to the remote D1 database:
   ```powershell
   npx.cmd --prefix apps/api wrangler d1 migrations apply <client-academy-db> --remote
   ```

---

## 3. Create the R2 Bucket & Configure CORS

1. Create the private R2 bucket for lectures, receipts, attachments, and backups:
   ```powershell
   npx.cmd wrangler r2 bucket create <client-academy-media>
   ```
2. Update `bucket_name` and `R2_BUCKET_NAME` in `apps/api/wrangler.toml`.
3. In the **Cloudflare Dashboard → R2 → `<client-academy-media>` → Settings → CORS Policy**, add a CORS rule allowing direct browser `PUT` (uploads) and `GET` (downloads/media) from your frontend origin(s):
   ```json
   [
     {
       "AllowedOrigins": [
         "https://your-academy.com",
         "https://www.your-academy.com"
       ],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["Content-Type"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
4. In **Cloudflare Dashboard → R2 → Manage R2 API Tokens**, create an API token with **Object Read & Write** permission scoped to `<client-academy-media>`. Note the **Account ID**, **Access Key ID**, and **Secret Access Key**.

---

## 4. Configure Production Variables & Secrets (`apps/api`)

1. In `apps/api/wrangler.toml` under `[vars]`, set the non-secret production values:
   - `ENVIRONMENT = "production"`
   - `PUBLIC_API_URL = "https://api.your-academy.com"`
   - `ALLOWED_ORIGINS = "https://your-academy.com,https://www.your-academy.com"`
   - `R2_ACCOUNT_ID = "<your-cloudflare-account-id>"`
   - `R2_BUCKET_NAME = "<client-academy-media>"`
   - `MAIL_FROM = "Academy Name <noreply@your-academy.com>"`
2. Set all sensitive secrets via Wrangler (never commit these to git):
   ```powershell
   npx.cmd --prefix apps/api wrangler secret put JWT_SECRET
   npx.cmd --prefix apps/api wrangler secret put R2_ACCESS_KEY_ID
   npx.cmd --prefix apps/api wrangler secret put R2_SECRET_ACCESS_KEY
   npx.cmd --prefix apps/api wrangler secret put RESEND_API_KEY
   ```
   > Generate a strong `JWT_SECRET` (at least 32 random bytes) and never reuse the dev fallback secret.

---

## 5. Deploy the API Worker

From `apps/api`:
```powershell
npx.cmd --prefix apps/api wrangler deploy
```
Verify the deployed API responds at `https://api.your-academy.com/api/health` (or your `workers.dev` URL) and confirm custom domain routing in **Workers & Pages → Triggers**.

---

## 6. Build & Deploy the Web App (Cloudflare Pages)

1. Build the frontend with the production API base URL:
   ```powershell
   $env:VITE_API_BASE_URL = "https://api.your-academy.com"
   npm.cmd run build:web
   ```
   `apps/web/public/_redirects` (`/* /index.html 200`) is automatically copied into `apps/web/dist/_redirects` so client-side React Router routes never 404 on refresh.
2. Deploy `apps/web/dist` to Cloudflare Pages:
   ```powershell
   npx.cmd wrangler pages deploy apps/web/dist --project-name <client-academy-web>
   ```
   (Or connect the GitHub repo in Cloudflare Pages with build command `npm run build:web`, output directory `apps/web/dist`, and environment variable `VITE_API_BASE_URL=https://api.your-academy.com`.)

---

## 7. Post-Deploy Verification

- [ ] `GET /api/health` returns `{ "status": "ok", "environment": "production" }`.
- [ ] `GET /api/player/dev-stream/test` returns `404` (disabled when R2 is configured).
- [ ] Login, R2 receipt/content presigned upload, and LNK Player `/api/player/launch` + `/api/player/handshake` work end-to-end.
- [ ] Seed or create the initial Admin user in the remote D1 database and verify operational settings.
