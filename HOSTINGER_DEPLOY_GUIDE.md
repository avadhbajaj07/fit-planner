# Hostinger Cloud Startup Deployment Guide (Zero Docker, Zero Supabase, Zero Vercel)

## 1. Create MySQL Database & Import Schema in phpMyAdmin
1. Open **Hostinger hPanel -> Databases -> Management**.
2. Create a new MySQL database and note down:
   - **Host** (usually `127.0.0.1` or `localhost`)
   - **Database Name**
   - **Username**
   - **Password**
3. Click **Enter phpMyAdmin** next to the database.
4. Go to the **Import** tab and upload `mysql/schema.sql` from this repository.
5. *(Optional — to migrate existing accounts & customer data)*: Import your private backup seed SQL file (`seed_hostinger_mysql.sql`) in phpMyAdmin right after `schema.sql`.

## 2. Deploy Next.js App from GitHub (hPanel Node.js Web App)
1. In **hPanel -> Websites -> Add Website -> Node.js Apps**.
2. Connect GitHub repository `avadhbajaj07/fit-planner` (branch: `main`).
3. Set:
   - **Node.js version:** `20.x` or `22.x`
   - **Build command:** `npm ci && npm run build`
   - **Start command:** `npm run start`
4. Open **Environment Variables** in the Node.js App settings and add all keys from `.env.example` (including `MYSQL_*`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `EUPAGO_*`, `RESEND_API_KEY`, and optionally `GOOGLE_CLIENT_*` / `FACEBOOK_APP_*`).
5. Click **Deploy / Restart**.

## 3. Configure Google & Facebook OAuth Redirect URIs (If Using Social Login)
- **Google Cloud Console -> Authorized redirect URIs:**
  `https://www.shaperadar.com/api/auth/callback/google`
- **Meta / Facebook Developers -> Valid OAuth Redirect URIs:**
  `https://www.shaperadar.com/api/auth/callback/facebook`

## 4. Set Up Daily Eupago Reconciliation Cron Job
In **hPanel -> Advanced -> Cron Jobs**, add a daily `Custom` cron job (`0 6 * * *`):
```bash
curl -s -X POST "https://www.shaperadar.com/api/billing/eupago/cron" -H "Authorization: Bearer YOUR_EUPAGO_CRON_SECRET" > /dev/null
```
