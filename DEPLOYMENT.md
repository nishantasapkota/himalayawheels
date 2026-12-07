# Deployment Guide — Himalaya Wheels

This application is a single Next.js 16 App Router deployment backed by PostgreSQL, Better Auth, Stripe Checkout, Resend (or swappable email provider), and Upstash Redis (for distributed rate limiting).

## 1. Prerequisites

- **PostgreSQL 16+** with the `btree_gist` extension available (included by default on Neon, Supabase, RDS, Render, and Railway).
- **Stripe account** (test mode `sk_test_...` while validating; note `src/config/env.ts` intentionally rejects `sk_live_...` until you explicitly lift that guard for production go-live).
- **Resend account** with a verified sending domain for transactional booking/auth emails.
- **Upstash Redis** (free tier works well) for cross-instance rate limiting in production.

## 2. Environment Variables

Configure all required variables from `.env.example` in your hosting provider (Vercel, Render, Fly.io, or Docker):

| Variable | Required in Prod | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection URI (`postgres://...`) |
| `BETTER_AUTH_SECRET` | Yes | Random string ≥ 32 chars (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | Yes | Canonical origin (e.g. `https://himalayawheels.example.com`) |
| `NEXT_PUBLIC_APP_URL` | Yes | Same canonical origin (exposed to client) |
| `EMAIL_PROVIDER` | Yes | Must be `resend` in production (`console` is rejected) |
| `EMAIL_FROM` | Yes | Verified sender, e.g. `Himalaya Wheels <bookings@yourdomain.com>` |
| `ADMIN_NOTIFICATION_EMAIL` | Yes | Staff inbox for new bookings, cancellations, and inquiries |
| `RESEND_API_KEY` | Yes | Resend API key (`re_...`) |
| `STRIPE_SECRET_KEY` | Yes | Stripe secret key (`sk_test_...` in staging/test mode) |
| `STRIPE_WEBHOOK_SECRET` | Yes | Stripe endpoint signing secret (`whsec_...`) |
| `CRON_SECRET` | Yes | Random string ≥ 32 chars protecting `/api/cron/expire-holds` |
| `UPSTASH_REDIS_REST_URL` | Yes | Upstash Redis REST endpoint (`https://...`) |
| `UPSTASH_REDIS_REST_TOKEN` | Yes | Upstash Redis REST token |

## 3. Database Migrations, Seed & Admin Bootstrap

Run migrations once against the target database before serving traffic:

```bash
pnpm db:migrate
```

Optionally seed initial transfer zones, default `site_setting`, and sample catalog data:

```bash
pnpm db:seed
```

Create your first `admin` account without hardcoding credentials:

```bash
ADMIN_EMAIL=admin@yourdomain.com ADMIN_PASSWORD='your-strong-12+-char-password' pnpm db:seed-admin
```

## 4. Stripe Webhook Endpoint

In the Stripe Dashboard (**Developers → Webhooks → Add endpoint**):

- **Endpoint URL**: `https://<your-domain>/api/webhooks/stripe`
- **Events to listen for**:
  - `checkout.session.completed`
  - `checkout.session.async_payment_succeeded`
  - `checkout.session.async_payment_failed`
  - `checkout.session.expired`
  - `payment_intent.payment_failed`
  - `charge.refunded`
- Copy the resulting signing secret (`whsec_...`) into `STRIPE_WEBHOOK_SECRET`.

## 5. Scheduled Hold-Expiry Cron Job

Pending bookings hold a vehicle for 30 minutes (configurable in `/admin/settings`). Schedule an HTTP `POST` request every 5–10 minutes to release expired holds:

```bash
curl -X POST "https://<your-domain>/api/cron/expire-holds" \
  -H "Authorization: Bearer $CRON_SECRET"
```

- **Vercel**: configure a Cron Job or external scheduler (GitHub Actions, Cloudflare Cron Triggers, Upstash QStash) sending the `Authorization: Bearer <CRON_SECRET>` header.

## 6. Image Storage in Serverless Deployments

The default `LocalDiskStorageProvider` writes validated uploads to `public/uploads/` at zero cost (ideal for local dev and persistent-disk VPS/Docker hosts). For ephemeral serverless deployments (like Vercel), implement `StorageProvider` (`src/server/integrations/storage/types.ts`) against Cloudflare R2 (10 GB free tier) or S3 and swap it in `src/server/integrations/storage/index.ts`.
