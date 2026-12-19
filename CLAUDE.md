@AGENTS.md

## Production readiness checklist

When I ask you to "optimize for prod", "prepare for production", "go live", or deploy to
production, **first ask me about every open item below** (use AskUserQuestion, batched) and
do not assume answers. Skip only items I have already confirmed in this conversation. After I
answer, apply the code/config changes and tell me which items still need manual action.

### Infrastructure and secrets
1. **Proxy chain / `TRUSTED_PROXY_COUNT`.** What sits in front of the app (Vercel only,
   Cloudflare → Vercel, nginx/Docker, etc.)? How many proxies append to `X-Forwarded-For`?
   The default of 1 is only correct when one trusted proxy overwrites or appends the header. A
   wrong value breaks per-IP rate limits or lets clients spoof their IP.
2. **Required production env vars** are set: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
   `CRON_SECRET` (≥32 chars), `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`,
   `EMAIL_PROVIDER=resend` + `RESEND_API_KEY`, `BETTER_AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`
   (the real https origin). The in-memory rate limiter must never be used in production.
   Guest booking and quotation links are derived from `BETTER_AUTH_SECRET`, so rotating it
   breaks every guest link already emailed. Set it once and keep it stable.
3. **Stripe live mode.** `env.ts` and `StripeSdkGateway` currently **reject live keys**
   (`sk_live_` / `rk_live_`). Ask whether to switch to live mode. If yes, relax those two
   checks. Recommend a restricted key (`rk_live_`) scoped to Checkout Sessions, Refunds and
   reading PaymentIntents. Use separate Stripe sandboxes for dev/CI.

### Stripe
4. **Webhook endpoint events** in the Stripe Dashboard include all of:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `checkout.session.expired`,
   `payment_intent.payment_failed`, `charge.refunded`, `refund.failed` (alerts staff when a
   refund doesn't reach the customer). Is the endpoint pointed at the prod URL
   with its own `whsec_`?
5. **Delayed payment methods.** Which payment methods are enabled in the Dashboard? If any are
   async (bank debits etc.), confirm the hold window (`holdMinutes`) versus how long they take
   to settle.
6. **"Refund required" notifications** (`payment_needs_review`). Who on the team handles them,
   and should refunds stay manual or be automated?

### Database
7. **Migration `0007_payment_and_inquiry_uniqueness`** has been applied (`pnpm db:migrate`).
   Before applying, check for duplicate succeeded payment rows per
   `(booking_id, stripe_object_id)`, because the unique index fails if any exist.
8. **Backups / PITR** are enabled on the production Postgres, and connection pool size
   (`max` in `src/server/db/index.ts`) fits the host's connection limit.

### Scheduled jobs
9. **Hold-expiry cron** (`POST /api/cron/expire-holds` with `Authorization: Bearer
   $CRON_SECRET`). Which scheduler (Vercel Schedules, GitHub Actions, etc.) and how often?
   Every 5 minutes is recommended.

### Business rules to confirm
10. **Max unpaid holds per email.** `MAX_ACTIVE_HOLDS_PER_EMAIL` is 2 in
    `booking.service.ts`, counted per email for each browser (the `hw_checkout_holds` cookie)
    or signed-in account. A third checkout releases that browser's or account's oldest unpaid
    booking and its Stripe session; holds started elsewhere are never released, so nobody can
    cancel a customer's checkout by typing their email. Is that right?
11. **Quotation validity.** `QUOTATION_VALID_DAYS` is 30 in `customer.service.ts`.
12. **Guest link lifetime.** `GUEST_TOKEN_VALID_AFTER_END_MS` is 90 days after trip end.
13. **Email rate limits.** 6 public enquiries per IP per 10 minutes, and 3 acknowledgement emails
    per recipient per hour (`enforcePublicInquiryEmailLimits`). "Find my booking" allows 5
    requests per IP per 10 minutes and 3 link emails per recipient per hour. Is that OK for
    real traffic?

### Security clean-up
14. **Maintainer HTML under `public/assets/`** (125 design-kit `.html` files, for example
    `_print-core/make-fallbacks.html`). They are CSP-sandboxed via `next.config.ts`, but should
    they be deleted from `public/` before launch? Keep `/credits.html`, which the home page
    links to.
15. **Uploads storage.** `LocalDiskStorageProvider` does not persist on serverless (Vercel).
    Is an R2/S3 provider needed?
16. **Email domain.** Is the `EMAIL_FROM` domain verified in Resend (SPF/DKIM/DMARC)?

### Verification before launch
17. Run `pnpm typecheck`, `pnpm test`, `pnpm build` and the e2e suite. Do one live end-to-end
    test booking plus a refund in Stripe test mode on the production deployment before
    switching keys. Note: `pnpm lint` has pre-existing errors in UI components. Ask whether to
    fix them.
