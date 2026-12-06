# Native Eupago Payment Gateway Integration

ShapeRadar integrates natively with the **Eupago REST API** (zero WordPress, WooCommerce, or Stripe dependency) supporting both **API-key-only operation** (`EUPAGO_API_KEY` + `EUPAGO_BASE_URL`) and optional future upgrades (**OAuth Management API** and **Webhook 2.0 HMAC/AES-256-CBC**).

## 1. Live Channel Verification Summary (2026-12-06)

Tested safely against `https://clientes.eupago.pt` without initiating real charges:

- `EUPAGO_API_KEY` (`POST /clientes/rest_api/multibanco/info`): **VALID** (`HTTP 200`, API key recognized)
- **Multibanco** & **MB WAY**: **Active / Supported**
- **One-Time Credit Card** (`POST /api/v1.02/creditcard/create`): **Rejected (`400 BAD_REQUEST`)** — requires channel method activation in Eupago backoffice
- **Recurring Credit Card Subscriptions** (`POST /api/v1.02/creditcard/subscription`): **Rejected (`400 INVALID_SERVICE`)** — recurring billing is **not currently enabled** on this Eupago channel

## 2. Database Migrations

Apply in order to Supabase:
1. `supabase/migrations/20261206050056_eupago_one_time_purchases.sql`
2. `supabase/migrations/20261206130000_eupago_complete_integration.sql`
3. `supabase/migrations/20261206160000_coupons_and_admin_launch.sql`

## 3. Environment Variables (Server-Side Secrets Strictly Private)

### Required for API-Key-Only Mode
```env
NEXT_PUBLIC_PAYMENT_PROVIDER=eupago
EUPAGO_API_KEY=<server-only-key>
EUPAGO_BASE_URL=https://clientes.eupago.pt
EUPAGO_LIVE_ENABLED=true
```

### Optional Future Credentials & Channel Gating (Non-Blocking When Absent)
```env
EUPAGO_OAUTH_CLIENT_ID=
EUPAGO_OAUTH_CLIENT_SECRET=
EUPAGO_WEBHOOK_KEY=
EUPAGO_ALLOW_WEBHOOK_V1_TRIGGER=false
EUPAGO_CRON_SECRET=
# Keep false/unset until Credit Card & Recurring billing are activated and live-verified with Eupago:
EUPAGO_CARD_ENABLED=false
NEXT_PUBLIC_EUPAGO_CARD_ENABLED=false
EUPAGO_RECURRING_ENABLED=false
NEXT_PUBLIC_EUPAGO_RECURRING_ENABLED=false
```

## 4. Exact Eupago Backoffice Configuration Steps

1. Log in to **Eupago Backoffice** -> **Channels (Canais)** -> select the **ShapeRadar** channel.
2. Under **Notifications / Callbacks**, enable **Webhook 2.0 (POST)** with **Encrypt = Yes** and set the URL to:
   - `https://www.shaperadar.com/api/billing/eupago/notify`
3. Copy the generated **Webhook Encryption/Signing Key** into `EUPAGO_WEBHOOK_KEY`.
4. *(For instant OAuth TRID verification & subscription revocation)*: Generate an OAuth Client in Eupago Backoffice and set `EUPAGO_OAUTH_CLIENT_ID` & `EUPAGO_OAUTH_CLIENT_SECRET`.
5. *(To enable Credit Card & Recurring Monthly/Yearly Subscriptions)*: Request **Credit Card (Visa/Mastercard)** and **Recurring Card Payments (Subscrições)** activation for the ShapeRadar channel with Eupago Support (`comercial@eupago.pt` / `suporte@eupago.pt`). Once verified, set `EUPAGO_CARD_ENABLED=true`, `NEXT_PUBLIC_EUPAGO_CARD_ENABLED=true`, `EUPAGO_RECURRING_ENABLED=true`, and `NEXT_PUBLIC_EUPAGO_RECURRING_ENABLED=true`.
6. *(Automated Renewals & Expiry Sweep)*: Configure a scheduled HTTP `POST` job to `https://www.shaperadar.com/api/billing/eupago/cron` with header `Authorization: Bearer <EUPAGO_CRON_SECRET>`.

## 5. Private Live Payment Testing Coupon (Admin Runbook)

1. Migration `20261206160000_coupons_and_admin_launch.sql` seeds a disabled, email-allowlisted 99% live-testing coupon in `billing_coupons` (never hardcoded in frontend client bundles).
2. In `/app/admin/payments` -> **Testing Coupons**, an administrator activates it temporarily, enters the authorized test email(s) in the allowlist, sets an expiration window + usage limit (single-use per user), and saves.
3. Because Eupago Multibanco & MB WAY enforce a strict **€1.00 minimum**, discounted amounts work for **6-Month Plan (€119 → €1.19)** and **12-Month Pass (€199 → €1.99)**, and are cleanly rejected with `BELOW_MINIMUM` on **1-Month (€0.29)** and **3-Month (€0.69)**.
4. Upon verified payment reconciliation/webhook application, `apply_eupago_payment` marks the redemption `redeemed`, flags the test coupon inactive automatically, and preserves full transaction & subscription records marked `is_test_transaction = true`.
