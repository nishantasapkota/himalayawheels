# Himalaya Wheels

<!-- deploy trigger -->


Production-grade, full-stack vehicle rental (always with driver), Nepal airport transfer, and multi-day Himalayan jeep tour booking platform built with **Next.js 16 (App Router)**, **TypeScript (strict)**, **Tailwind CSS v4**, **Drizzle ORM + PostgreSQL**, **Better Auth**, and **Stripe Checkout (AUD)**.

## Architecture

Single Next.js application separated cleanly by layer:

```text
src/
  app/
    (public)/          Public catalog, search, booking wizard, receipts, contact, flight inquiry, CMS, policies
    (auth)/            sign-in, sign-up, forgot-password
    account/           Customer bookings, receipts & self-cancellation
    admin/             Protected staff/admin dashboard (bookings, calendar, fleet, tours, pricing, inquiries, CMS, settings, audit log)
    api/
      auth/[...all]/   Better Auth handler (rate-limited on sign-in/sign-up/reset)
      webhooks/stripe/ Raw-body, signature-verified, idempotent Stripe webhook
      cron/expire-holds/ Secret-protected job releasing expired pending_payment holds
      admin/uploads/   Role-protected, magic-byte-validated image upload route
  server/
    db/                Drizzle client, Postgres schema, SQL migrations (incl. btree_gist exclusion constraint), seed scripts
    services/          All business logic (pricing, availability, booking, payment, customer, admin, audit, inquiry, catalog, cms, email)
    auth/              Better Auth config & server-side requireUser/requireRole helpers
    validators/        Shared Zod validation schemas
    integrations/      Swappable interfaces for stripe, email, storage, and ratelimit
  components/          ui/ (shadcn primitives), public/, admin/, forms/
  lib/                 Domain constants, AUD/Nepal-Time formatters, JSON-LD builders, auth permissions
  config/              Fail-fast Zod env validation (env.ts, public-env.ts)
```

### Key Design Guarantees
- **No double-booking**: enforced in both `availability.service.ts` and Postgres via a `btree_gist` exclusion constraint (`booking_no_vehicle_overlap`) over half-open `tstzrange(start_at, end_at, '[)')` per vehicle for `pending_payment` and `confirmed` bookings.
- **Server-authoritative AUD integer-cent pricing**: zero floats; the server always recalculates totals from Postgres before creating a Stripe Checkout Session.
- **Webhook-only confirmation**: `/booking/success` is display-only and re-reads status from Postgres; only `/api/webhooks/stripe` transitions bookings to `confirmed` with `stripe_webhook_event` idempotency.
- **Nepal operational time**: stored as UTC `timestamptz` and evaluated/displayed in `Asia/Kathmandu` (UTC+05:45).
- **Least-privilege RBAC**: `customer` | `staff` | `admin` checked on the server in every protected page, Server Action, and Route Handler via `requireRole()`.

---

## Local Setup

### 1. Prerequisites
- Node.js 22+ (or 26)
- `pnpm` (`corepack enable pnpm`)
- Docker Desktop (for local Postgres 17)

### 2. Install Dependencies & Configure Environment
```bash
pnpm install
cp .env.example .env
```
Edit `.env` and set a random 32+ character `BETTER_AUTH_SECRET`:
```bash
openssl rand -base64 32
```

### 3. Start PostgreSQL, Apply Migrations & Seed Data
```bash
docker compose up -d --wait
pnpm db:migrate
pnpm db:seed
```

### 4. Bootstrap an Admin User (Optional)
```bash
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='ChangeThisStrongPassword123!' pnpm db:seed-admin
```

### 5. Run the Development Server
```bash
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000). Admin dashboard is at [http://localhost:3000/admin](http://localhost:3000/admin).

---

## Testing Stripe Checkout & Webhooks Locally (Stripe CLI)

1. Add your **Stripe test mode** secret key (`sk_test_...`) to `.env` as `STRIPE_SECRET_KEY`.
2. Install and authenticate the [Stripe CLI](https://stripe.com/docs/stripe-cli):
   ```bash
   stripe login
   ```
3. Forward Stripe webhook events to your local server:
   ```bash
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```
4. Copy the webhook signing secret printed by the CLI (`whsec_...`) into `.env` as `STRIPE_WEBHOOK_SECRET`, then restart `pnpm dev`.
5. Complete a booking on `/book` using Stripe test card `4242 4242 4242 4242` (any future expiry & CVC). Watch the webhook confirm the booking and print the confirmation email (including the secure guest receipt link) in the terminal when `EMAIL_PROVIDER=console`.
6. To test hold expiration locally:
   ```bash
   curl -X POST http://localhost:3000/api/cron/expire-holds \
     -H "Authorization: Bearer $CRON_SECRET"
   ```

---

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start local Next.js dev server |
| `pnpm build` | Build production bundle |
| `pnpm lint` | Run ESLint |
| `pnpm typecheck` | Run strict TypeScript check |
| `pnpm test` | Run Vitest unit tests (pricing, availability, webhook idempotency, security) |
| `pnpm test:e2e` | Run Playwright end-to-end tests against `http://localhost:3000` |
| `pnpm db:generate` | Generate Drizzle SQL migrations from schema changes |
| `pnpm db:migrate` | Apply SQL migrations to `DATABASE_URL` |
| `pnpm db:seed` | Idempotently seed 10 vehicles, 3 tours, transfer zones/rates, FAQs, guides & settings |
| `pnpm db:seed-admin` | Create or promote an admin user using `ADMIN_EMAIL` & `ADMIN_PASSWORD` |

See [DEPLOYMENT.md](./DEPLOYMENT.md) for production deployment steps.
