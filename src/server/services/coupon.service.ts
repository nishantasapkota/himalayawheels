import "server-only";
import { and, desc, eq, ilike, inArray, not, or, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";
import type { PaymentMode } from "@/lib/constants";
import {
  checkCoupon,
  couponDiscountCents,
  formatCouponDiscount,
  INVALID_COUPON_MESSAGE,
  MIN_ONLINE_PAYMENT_CENTS,
  normalizeCouponCode,
  type CouponRules,
  type CouponTarget,
} from "@/lib/coupons";
import { toNepalDateString } from "@/lib/nepal-time";
import { db, schema } from "@/server/db";
import type { PricingSnapshot } from "@/server/db/schema";
import { recordAuditLog } from "@/server/services/audit.service";
import { computeDepositCents } from "@/server/services/pricing.service";
import type { adminCouponInputSchema } from "@/server/validators/admin";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type PaymentTerms = { paymentMode: PaymentMode; depositPercent: number };

/**
 * A booking uses its coupon while it is confirmed or its unpaid checkout is still open, and
 * for good once money was taken. Expired or unpaid cancelled bookings give the use back, so
 * the code that expires bookings doesn't need to know about coupons.
 */
const countsAsUse = sql`(${schema.booking.amountPaidCents} > 0
  OR ${schema.booking.status} IN ('confirmed', 'completed')
  OR (${schema.booking.status} = 'pending_payment' AND ${schema.booking.expiresAt} > now()))`;

/** Takes the coupon off a price that already includes every other adjustment. */
export function applyCouponToSnapshot(
  snapshot: PricingSnapshot,
  coupon: Pick<CouponRules, "code" | "discountType" | "discountValue">,
  terms: PaymentTerms,
):
  | { ok: true; snapshot: PricingSnapshot; discountCents: number; amountDueNowCents: number }
  | { ok: false; error: string } {
  const discountCents = couponDiscountCents(coupon, snapshot.totalCents);
  const totalCents = snapshot.totalCents - discountCents;
  const depositCents = computeDepositCents(totalCents, terms.paymentMode, terms.depositPercent);
  const amountDueNowCents = terms.paymentMode === "deposit" ? depositCents : totalCents;
  if (totalCents < MIN_ONLINE_PAYMENT_CENTS || amountDueNowCents < MIN_ONLINE_PAYMENT_CENTS) {
    return {
      ok: false,
      error: "This coupon code is worth too much to use on this booking.",
    };
  }
  const suffix =
    coupon.discountType === "percent" ? ` (-${formatCouponDiscount(coupon)})` : "";
  return {
    ok: true,
    discountCents,
    amountDueNowCents,
    snapshot: {
      ...snapshot,
      adjustments: [
        ...snapshot.adjustments,
        { ruleId: null, label: `Coupon ${coupon.code}${suffix}`, amountCents: -discountCents },
      ],
      totalCents,
      depositCents,
    },
  };
}

export type AppliedCoupon = { code: string; discountCents: number };

type CouponRequest = PaymentTerms & {
  code: string;
  target: CouponTarget;
  snapshot: PricingSnapshot;
};

/**
 * Checks a code for the price summary without reserving it. The customer's own unfinished
 * checkouts are ignored because starting a new checkout releases them.
 */
export async function previewCoupon(
  params: CouponRequest & {
    /** Only pass an email the visitor has proved is theirs; guests are checked at checkout. */
    email: string | null;
    userId: string | null;
    browserHoldIds: readonly string[];
  },
): Promise<
  | { ok: true; snapshot: PricingSnapshot; amountDueNowCents: number; coupon: AppliedCoupon }
  | { ok: false; error: string }
> {
  const [coupon] = await db
    .select()
    .from(schema.coupon)
    .where(eq(schema.coupon.code, normalizeCouponCode(params.code)))
    .limit(1);
  if (!coupon) return { ok: false, error: INVALID_COUPON_MESSAGE };

  const invalid = checkCoupon(coupon, {
    target: params.target,
    subtotalCents: params.snapshot.totalCents,
    todayNepal: toNepalDateString(new Date()),
  });
  if (invalid) return { ok: false, error: invalid };

  const own: SQL[] = [];
  if (params.userId) own.push(eq(schema.booking.userId, params.userId));
  if (params.browserHoldIds.length > 0) {
    own.push(inArray(schema.booking.id, [...params.browserHoldIds]));
  }
  const ownUnpaid =
    own.length > 0
      ? and(
          eq(schema.booking.status, "pending_payment"),
          eq(schema.booking.amountPaidCents, 0),
          // user_id is null for guests; NOT(NULL) would drop their bookings from the count.
          sql`coalesce(${or(...own)}, false)`,
        )
      : undefined;
  const limited = await checkUseLimits(db, coupon, params.email, ownUnpaid && not(ownUnpaid));
  if (limited) return { ok: false, error: limited };

  const applied = applyCouponToSnapshot(params.snapshot, coupon, params);
  if (!applied.ok) return applied;
  return {
    ok: true,
    snapshot: applied.snapshot,
    amountDueNowCents: applied.amountDueNowCents,
    coupon: { code: coupon.code, discountCents: applied.discountCents },
  };
}

/**
 * Validates a code and holds it for a booking inserted later in the same transaction. The row
 * lock makes simultaneous checkouts queue, so the last use can't be taken twice.
 */
export async function reserveCoupon(
  tx: Tx,
  params: CouponRequest & { email: string },
): Promise<
  | {
      ok: true;
      snapshot: PricingSnapshot;
      amountDueNowCents: number;
      booking: { couponId: string; couponCode: string; discountCents: number };
    }
  | { ok: false; error: string }
> {
  const [coupon] = await tx
    .select()
    .from(schema.coupon)
    .where(eq(schema.coupon.code, normalizeCouponCode(params.code)))
    .limit(1)
    .for("update");
  if (!coupon) return { ok: false, error: INVALID_COUPON_MESSAGE };

  const invalid = checkCoupon(coupon, {
    target: params.target,
    subtotalCents: params.snapshot.totalCents,
    todayNepal: toNepalDateString(new Date()),
  });
  if (invalid) return { ok: false, error: invalid };

  const limited = await checkUseLimits(tx, coupon, params.email);
  if (limited) return { ok: false, error: limited };

  const applied = applyCouponToSnapshot(params.snapshot, coupon, params);
  if (!applied.ok) return applied;
  return {
    ok: true,
    snapshot: applied.snapshot,
    amountDueNowCents: applied.amountDueNowCents,
    booking: {
      couponId: coupon.id,
      couponCode: coupon.code,
      discountCents: applied.discountCents,
    },
  };
}

async function checkUseLimits(
  conn: Tx | typeof db,
  coupon: { id: string; maxUses: number | null },
  email: string | null,
  extra?: SQL,
): Promise<string | null> {
  const sameEmail = sql`lower(${schema.booking.customerEmail}) = ${(email ?? "").trim().toLowerCase()}`;
  const [row] = await conn
    .select({
      total: sql<number>`count(*)::int`,
      byEmail: sql<number>`(count(*) filter (where ${sameEmail}))::int`,
      byEmailUnpaid: sql<number>`(count(*) filter (where ${sameEmail} and ${schema.booking.status} = 'pending_payment'))::int`,
    })
    .from(schema.booking)
    .where(and(eq(schema.booking.couponId, coupon.id), countsAsUse, extra));

  if (row.byEmail > 0) {
    return row.byEmail === row.byEmailUnpaid
      ? "This coupon code is in use on another unfinished checkout for this email. Finish that payment, or try again once it expires."
      : "This coupon code has already been used with this email address.";
  }
  if (coupon.maxUses !== null && row.total >= coupon.maxUses) {
    return "This coupon code has been fully used.";
  }
  return null;
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function listAdminCouponsPaginated(
  filters: { q?: string; page?: number; pageSize?: number } = {},
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 10), 50);
  const where = filters.q
    ? or(
        ilike(schema.coupon.code, `%${filters.q}%`),
        ilike(schema.coupon.description, `%${filters.q}%`),
      )
    : undefined;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.coupon)
    .where(where);
  const totalCount = countRow?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(filters.page ?? 1, 1), totalPages);

  const coupons = await db
    .select()
    .from(schema.coupon)
    .where(where)
    .orderBy(desc(schema.coupon.createdAt), desc(schema.coupon.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  const uses =
    coupons.length > 0
      ? await db
          .select({
            couponId: schema.booking.couponId,
            count: sql<number>`count(*)::int`,
          })
          .from(schema.booking)
          .where(
            and(
              inArray(
                schema.booking.couponId,
                coupons.map((c) => c.id),
              ),
              countsAsUse,
            ),
          )
          .groupBy(schema.booking.couponId)
      : [];
  const usesById = new Map(uses.map((u) => [u.couponId, u.count]));

  return {
    items: coupons.map((c) => ({ ...c, useCount: usesById.get(c.id) ?? 0 })),
    totalCount,
    page,
    pageSize,
    totalPages,
  };
}

function isUniqueViolation(err: unknown): boolean {
  const record = err as { code?: unknown; cause?: { code?: unknown } } | null;
  return record?.code === "23505" || record?.cause?.code === "23505";
}

export async function adminUpsertCoupon(
  actorUserId: string,
  input: z.infer<typeof adminCouponInputSchema>,
): Promise<void> {
  const { id, ...values } = input;
  let entityId: string | undefined;
  try {
    const [row] = id
      ? await db
          .update(schema.coupon)
          .set(values)
          .where(eq(schema.coupon.id, id))
          .returning({ id: schema.coupon.id })
      : await db.insert(schema.coupon).values(values).returning({ id: schema.coupon.id });
    entityId = row?.id;
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new Error(`A coupon with the code ${values.code} already exists.`);
    }
    throw err;
  }
  if (!entityId) throw new Error("Coupon not found.");

  await recordAuditLog({
    actorUserId,
    action: id ? "coupon.update" : "coupon.create",
    entity: "coupon",
    entityId,
    metadata: {
      code: values.code,
      discountType: values.discountType,
      discountValue: values.discountValue,
      maxUses: values.maxUses,
    },
  });
}

export async function adminSetCouponActive(
  actorUserId: string,
  couponId: string,
  isActive: boolean,
): Promise<void> {
  const [row] = await db
    .update(schema.coupon)
    .set({ isActive })
    .where(eq(schema.coupon.id, couponId))
    .returning({ code: schema.coupon.code });
  if (!row) throw new Error("Coupon not found.");

  await recordAuditLog({
    actorUserId,
    action: isActive ? "coupon.activate" : "coupon.deactivate",
    entity: "coupon",
    entityId: couponId,
    metadata: { code: row.code },
  });
}
