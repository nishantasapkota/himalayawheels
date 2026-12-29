import "server-only";
import { and, eq, gte, inArray, lte, type SQL } from "drizzle-orm";
import {
  getCityTransferRoute,
  isDriverOptionAllowedForVehicle,
  PRICING_RULES_ENABLED,
  type DriverOption,
  type DrivingArea,
  type PaymentMode,
  type PricingRuleScope,
  type ServiceType,
  type TransferDirection,
  type VehicleCategory,
} from "@/lib/constants";
import { findHoliday, holidayPriceLabel, type HolidayPeriod } from "@/lib/holidays";
import { parseNepalDateTime, toNepalDateString } from "@/lib/nepal-time";
import { db, schema } from "@/server/db";
import type { PricingSnapshot, TourAddon } from "@/server/db/schema";
import { getSiteSettings, type SiteSettingsPublic } from "@/server/services/cms.service";
import { listActiveHolidaysBetween } from "@/server/services/holiday.service";
import { quoteHotelStay } from "@/server/services/hotel-addon.service";
import type { PricePreviewInput } from "@/server/validators/booking";

export class NoFixedRateError extends Error {
  constructor(message = "No fixed transfer rate exists for this route and vehicle class.") {
    super(message);
    this.name = "NoFixedRateError";
  }
}

export type PricingRuleCandidate = {
  id: string;
  name: string;
  scope: PricingRuleScope;
  serviceType: ServiceType | null;
  vehicleCategory: VehicleCategory | null;
  vehicleId: string | null;
  tourId: string | null;
  startsOn: string;
  endsOn: string;
  adjustmentType: "percent" | "fixed";
  /** Basis points for percent (1500 = +15%, -1000 = -10%), AUD cents for fixed. */
  adjustmentValue: number;
  priority: number;
  isActive: boolean;
};

export type PricingMatchContext = {
  serviceType: ServiceType;
  vehicleCategory?: VehicleCategory;
  vehicleId?: string;
  tourId?: string;
  startDateNepal: string;
  endDateNepal: string;
};

const SCOPE_SPECIFICITY: Record<PricingRuleScope, number> = {
  vehicle: 4,
  tour: 4,
  vehicle_category: 3,
  service_type: 2,
  all: 1,
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Rental days are billed in 24-hour blocks rounded up, minimum 1 day.
 */
export function computeRentalDays(startAt: Date, endAt: Date): number {
  const diffMs = endAt.getTime() - startAt.getTime();
  if (diffMs <= 0) {
    throw new Error("Return date and time must be after pick-up date and time.");
  }
  return Math.max(1, Math.ceil(diffMs / MS_PER_DAY));
}

function ruleMatchesScope(rule: PricingRuleCandidate, ctx: PricingMatchContext): boolean {
  switch (rule.scope) {
    case "all":
      return true;
    case "service_type":
      return rule.serviceType === ctx.serviceType;
    case "vehicle_category":
      return Boolean(ctx.vehicleCategory && rule.vehicleCategory === ctx.vehicleCategory);
    case "vehicle":
      return Boolean(ctx.vehicleId && rule.vehicleId === ctx.vehicleId);
    case "tour":
      return Boolean(ctx.tourId && rule.tourId === ctx.tourId);
  }
}

/**
 * Selects the single highest-priority active rule overlapping the Nepal booking
 * dates. Ties on priority are broken by most specific scope
 * (vehicle/tour > vehicle_category > service_type > all), then rule id.
 */
export function selectBestPricingRule(
  rules: readonly PricingRuleCandidate[],
  ctx: PricingMatchContext,
): PricingRuleCandidate | null {
  const matching = rules.filter((rule) => {
    if (!rule.isActive) return false;
    // Inclusive Nepal calendar date overlap: rule.startsOn <= endDate && rule.endsOn >= startDate
    if (rule.startsOn > ctx.endDateNepal || rule.endsOn < ctx.startDateNepal) return false;
    return ruleMatchesScope(rule, ctx);
  });

  if (matching.length === 0) return null;

  matching.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const specDiff = SCOPE_SPECIFICITY[b.scope] - SCOPE_SPECIFICITY[a.scope];
    if (specDiff !== 0) return specDiff;
    return a.id.localeCompare(b.id);
  });

  return matching[0];
}

function computeRuleAdjustmentCents(subtotalCents: number, rule: PricingRuleCandidate): number {
  if (rule.adjustmentType === "percent") {
    return Math.round((subtotalCents * rule.adjustmentValue) / 10000);
  }
  return rule.adjustmentValue;
}

export function computeDepositCents(
  totalCents: number,
  paymentMode: PaymentMode,
  depositPercent: number,
): number {
  if (paymentMode !== "deposit") return 0;
  return Math.max(1, Math.round((totalCents * depositPercent) / 100));
}

type HolidayPricing = {
  /** Price on holiday dates. Null or missing means the normal price always applies. */
  holidayPriceCents?: number | null;
  holidays?: readonly HolidayPeriod[];
};

/** The price for one Nepal date, and what to add to its label when it is a holiday price. */
function priceForDate(
  normalCents: number,
  { holidayPriceCents, holidays = [] }: HolidayPricing,
  dateNepal: string,
): { unitCents: number; labelSuffix: string } {
  const holiday = holidayPriceCents == null ? null : findHoliday(holidays, dateNepal);
  if (holidayPriceCents == null || !holiday) return { unitCents: normalCents, labelSuffix: "" };
  return { unitCents: holidayPriceCents, labelSuffix: `, ${holidayPriceLabel(holiday)}` };
}

export function calculateRentalPrice(params: HolidayPricing & {
  vehicleName: string;
  vehicleId: string;
  vehicleCategory: VehicleCategory;
  dailyPriceCents: number;
  startAt: Date;
  endAt: Date;
  drivingArea: DrivingArea;
  driverOption?: DriverOption;
  outsideValleySurchargePercent: number;
  paymentMode: PaymentMode;
  depositPercent: number;
  rules: readonly PricingRuleCandidate[];
  now?: Date;
}): PricingSnapshot {
  const days = computeRentalDays(params.startAt, params.endAt);
  const driverSuffix = params.driverOption === "self_drive" ? "self-drive" : "driver included";

  // Each 24-hour block is priced by the Nepal date it starts on. Equal days share a line.
  const linesByLabel = new Map<string, PricingSnapshot["lines"][number]>();
  for (let day = 0; day < days; day++) {
    const dateNepal = toNepalDateString(new Date(params.startAt.getTime() + day * MS_PER_DAY));
    const { unitCents, labelSuffix } = priceForDate(params.dailyPriceCents, params, dateNepal);
    const label = `${params.vehicleName} (${driverSuffix})${labelSuffix}`;
    const line = linesByLabel.get(label) ?? { label, quantity: 0, unitCents, totalCents: 0 };
    line.quantity += 1;
    line.totalCents += unitCents;
    linesByLabel.set(label, line);
  }
  const lines = [...linesByLabel.values()];
  const baseTotal = lines.reduce((sum, line) => sum + line.totalCents, 0);

  const adjustments: PricingSnapshot["adjustments"] = [];
  let runningTotal = baseTotal;

  if (params.drivingArea === "outside_valley" && params.outsideValleySurchargePercent > 0) {
    const surcharge = Math.round((baseTotal * params.outsideValleySurchargePercent) / 100);
    adjustments.push({
      ruleId: null,
      label: `Outside-valley highway allowance (+${params.outsideValleySurchargePercent}%)`,
      amountCents: surcharge,
    });
    runningTotal += surcharge;
  }

  const rule = selectBestPricingRule(params.rules, {
    serviceType: "rental",
    vehicleCategory: params.vehicleCategory,
    vehicleId: params.vehicleId,
    startDateNepal: toNepalDateString(params.startAt),
    endDateNepal: toNepalDateString(params.endAt),
  });

  if (rule) {
    const adj = computeRuleAdjustmentCents(runningTotal, rule);
    adjustments.push({ ruleId: rule.id, label: rule.name, amountCents: adj });
    runningTotal = Math.max(0, runningTotal + adj);
  }

  const depositCents = computeDepositCents(runningTotal, params.paymentMode, params.depositPercent);

  return {
    version: 1,
    currency: "AUD",
    lines,
    adjustments,
    totalCents: runningTotal,
    depositCents,
    computedAt: (params.now ?? new Date()).toISOString(),
  };
}

export function calculateTransferPrice(params: HolidayPricing & {
  routeLabel: string;
  vehicleCategory: VehicleCategory;
  oneWayPriceCents: number;
  direction: TransferDirection;
  roundTripDiscountPercent: number;
  /** Priced hotel stay. Added after the transfer's own discounts and pricing rules. */
  hotelLines?: PricingSnapshot["lines"];
  startAt: Date;
  paymentMode: PaymentMode;
  depositPercent: number;
  rules: readonly PricingRuleCandidate[];
  now?: Date;
}): PricingSnapshot {
  const legs = params.direction === "round_trip" ? 2 : 1;
  const dateNepal = toNepalDateString(params.startAt);
  // Only the outbound date is known, so it prices both legs of a round trip.
  const { unitCents, labelSuffix } = priceForDate(params.oneWayPriceCents, params, dateNepal);
  const baseTotal = unitCents * legs;

  const lines: PricingSnapshot["lines"] = [
    {
      label: `${params.routeLabel}${labelSuffix}`,
      quantity: legs,
      unitCents,
      totalCents: baseTotal,
    },
  ];

  const adjustments: PricingSnapshot["adjustments"] = [];
  let runningTotal = baseTotal;

  if (params.direction === "round_trip" && params.roundTripDiscountPercent > 0) {
    const discount = -Math.round((baseTotal * params.roundTripDiscountPercent) / 100);
    adjustments.push({
      ruleId: null,
      label: `Round-trip discount (-${params.roundTripDiscountPercent}%)`,
      amountCents: discount,
    });
    runningTotal = Math.max(0, runningTotal + discount);
  }

  const rule = selectBestPricingRule(params.rules, {
    serviceType: "airport_transfer",
    vehicleCategory: params.vehicleCategory,
    startDateNepal: dateNepal,
    endDateNepal: dateNepal,
  });

  if (rule) {
    const adj = computeRuleAdjustmentCents(runningTotal, rule);
    adjustments.push({ ruleId: rule.id, label: rule.name, amountCents: adj });
    runningTotal = Math.max(0, runningTotal + adj);
  }

  for (const line of params.hotelLines ?? []) {
    lines.push(line);
    runningTotal += line.totalCents;
  }

  const depositCents = computeDepositCents(runningTotal, params.paymentMode, params.depositPercent);

  return {
    version: 1,
    currency: "AUD",
    lines,
    adjustments,
    totalCents: runningTotal,
    depositCents,
    computedAt: (params.now ?? new Date()).toISOString(),
  };
}

export function calculateCityTransferPrice(params: {
  routeLabel: string;
  vehicleCategory: VehicleCategory;
  priceCents: number;
  startAt: Date;
  paymentMode: PaymentMode;
  depositPercent: number;
  rules: readonly PricingRuleCandidate[];
  now?: Date;
}): PricingSnapshot {
  const lines: PricingSnapshot["lines"] = [
    {
      label: params.routeLabel,
      quantity: 1,
      unitCents: params.priceCents,
      totalCents: params.priceCents,
    },
  ];

  const adjustments: PricingSnapshot["adjustments"] = [];
  let runningTotal = params.priceCents;

  const dateNepal = toNepalDateString(params.startAt);
  const rule = selectBestPricingRule(params.rules, {
    serviceType: "city_transfer",
    vehicleCategory: params.vehicleCategory,
    startDateNepal: dateNepal,
    endDateNepal: dateNepal,
  });

  if (rule) {
    const adj = computeRuleAdjustmentCents(runningTotal, rule);
    adjustments.push({ ruleId: rule.id, label: rule.name, amountCents: adj });
    runningTotal = Math.max(0, runningTotal + adj);
  }

  const depositCents = computeDepositCents(runningTotal, params.paymentMode, params.depositPercent);

  return {
    version: 1,
    currency: "AUD",
    lines,
    adjustments,
    totalCents: runningTotal,
    depositCents,
    computedAt: (params.now ?? new Date()).toISOString(),
  };
}

/**
 * When a tour ends. The start date is day 1, so a 5-day tour from 30 December ends on 3 January,
 * at 17:00 Nepal time like quotations. A one-day tour starting later than that runs to midnight.
 */
export function getTourEndAt(startAt: Date, durationDays: number): Date {
  const lastDay = toNepalDateString(new Date(startAt.getTime() + (durationDays - 1) * MS_PER_DAY));
  const endAt = parseNepalDateTime(lastDay, "17:00");
  if (endAt.getTime() > startAt.getTime()) return endAt;
  return new Date(parseNepalDateTime(lastDay, "23:59").getTime() + 59_000);
}

export function calculateTourPrice(params: HolidayPricing & {
  tourId: string;
  tourTitle: string;
  vehicleCategory: VehicleCategory;
  durationDays: number;
  basePriceCents: number;
  selectedAddons?: readonly TourAddon[];
  startAt: Date;
  paymentMode: PaymentMode;
  depositPercent: number;
  rules: readonly PricingRuleCandidate[];
  now?: Date;
}): PricingSnapshot {
  const endAt = getTourEndAt(params.startAt, params.durationDays);
  const startDateNepal = toNepalDateString(params.startAt);
  const { unitCents, labelSuffix } = priceForDate(params.basePriceCents, params, startDateNepal);
  const lines: PricingSnapshot["lines"] = [
    {
      label: `${params.tourTitle} (${params.durationDays} days, private group)${labelSuffix}`,
      quantity: 1,
      unitCents,
      totalCents: unitCents,
    },
  ];

  let addonsTotalCents = 0;
  for (const addon of params.selectedAddons ?? []) {
    lines.push({
      label: `Add-on: ${addon.name}`,
      quantity: 1,
      unitCents: addon.priceCents,
      totalCents: addon.priceCents,
    });
    addonsTotalCents += addon.priceCents;
  }

  const adjustments: PricingSnapshot["adjustments"] = [];
  let runningTotal = unitCents;

  const rule = selectBestPricingRule(params.rules, {
    serviceType: "tour",
    vehicleCategory: params.vehicleCategory,
    tourId: params.tourId,
    startDateNepal,
    endDateNepal: toNepalDateString(endAt),
  });

  if (rule) {
    const adj = computeRuleAdjustmentCents(runningTotal, rule);
    adjustments.push({ ruleId: rule.id, label: rule.name, amountCents: adj });
    runningTotal = Math.max(0, runningTotal + adj);
  }

  runningTotal += addonsTotalCents;

  const depositCents = computeDepositCents(runningTotal, params.paymentMode, params.depositPercent);

  return {
    version: 1,
    currency: "AUD",
    lines,
    adjustments,
    totalCents: runningTotal,
    depositCents,
    computedAt: (params.now ?? new Date()).toISOString(),
  };
}

export type QuotedBookingResult = {
  snapshot: PricingSnapshot;
  amountDueNowCents: number;
  paymentMode: PaymentMode;
  settings: SiteSettingsPublic;
  startAt: Date;
  endAt: Date;
  lineItemName: string;
  lineItemDescription: string;
  resolvedVehicleId: string | null;
  resolvedTourId: string | null;
  resolvedAirportCode: string | null;
  /** Null for transfers: their limit depends on the active vehicles, checked when booking. */
  maxPassengers: number | null;
};

function nepalDateOrNull(date: Date): string | null {
  return Number.isNaN(date.getTime()) ? null : toNepalDateString(date);
}

/**
 * Active pricing rules that can overlap the given Nepal dates (inclusive), filtered in
 * SQL via pricing_rule_active_dates_idx. A null bound is left open. The in-memory
 * `selectBestPricingRule` still applies the exact overlap and scope checks.
 * Returns no rules while PRICING_RULES_ENABLED is false, so every quote uses base rates.
 */
async function loadActivePricingRules(
  fromDateNepal: string | null,
  toDateNepal: string | null,
): Promise<(typeof schema.pricingRule.$inferSelect)[]> {
  if (!PRICING_RULES_ENABLED) return [];
  const conditions: SQL[] = [eq(schema.pricingRule.isActive, true)];
  if (fromDateNepal) conditions.push(gte(schema.pricingRule.endsOn, fromDateNepal));
  if (toDateNepal) conditions.push(lte(schema.pricingRule.startsOn, toDateNepal));
  return db
    .select()
    .from(schema.pricingRule)
    .where(and(...conditions));
}

/**
 * Authoritative server-side price recalculation from Postgres.
 * Never trusts any price or total supplied by the browser.
 */
export async function quoteBookingFromDb(input: PricePreviewInput): Promise<QuotedBookingResult> {
  if (input.serviceType === "rental") {
    const startAt = parseNepalDateTime(input.startDate, input.startTime);
    const endAt = parseNepalDateTime(input.endDate, input.endTime);

    const [settings, rules, holidays, [vehicle]] = await Promise.all([
      getSiteSettings(),
      loadActivePricingRules(nepalDateOrNull(startAt), nepalDateOrNull(endAt)),
      listActiveHolidaysBetween(toNepalDateString(startAt), toNepalDateString(endAt)),
      db
        .select()
        .from(schema.vehicle)
        .where(and(eq(schema.vehicle.slug, input.vehicleSlug), eq(schema.vehicle.isActive, true)))
        .limit(1),
    ]);

    if (!vehicle) {
      throw new Error("Selected vehicle is not available.");
    }
    if (!isDriverOptionAllowedForVehicle(vehicle.driverMode, input.driverOption)) {
      throw new Error(
        input.driverOption === "self_drive"
          ? `Self-drive is not available for ${vehicle.name}.`
          : `${vehicle.name} is available for self-drive only.`,
      );
    }

    const snapshot = calculateRentalPrice({
      vehicleName: vehicle.name,
      vehicleId: vehicle.id,
      vehicleCategory: vehicle.category,
      dailyPriceCents: vehicle.dailyPriceCents,
      holidayPriceCents: vehicle.holidayPriceCents,
      holidays,
      startAt,
      endAt,
      drivingArea: input.drivingArea,
      driverOption: input.driverOption,
      outsideValleySurchargePercent: settings.outsideValleySurchargePercent,
      paymentMode: settings.paymentMode,
      depositPercent: settings.depositPercent,
      rules,
    });

    const amountDueNowCents =
      settings.paymentMode === "deposit" ? snapshot.depositCents : snapshot.totalCents;

    return {
      snapshot,
      amountDueNowCents,
      paymentMode: settings.paymentMode,
      settings,
      startAt,
      endAt,
      lineItemName: `${vehicle.name} — Nepal Vehicle Hire`,
      lineItemDescription: `${computeRentalDays(startAt, endAt)} day(s) ${
        input.driverOption === "self_drive" ? "self-drive" : "with driver"
      } (${input.drivingArea.replace("_", " ")})`,
      resolvedVehicleId: vehicle.id,
      resolvedTourId: null,
      resolvedAirportCode: null,
      maxPassengers: vehicle.seatsMax,
    };
  }

  if (input.serviceType === "airport_transfer") {
    const startAt = parseNepalDateTime(input.startDate, input.startTime);
    const transferDateNepal = nepalDateOrNull(startAt);

    // Airport and destination zones are fetched together; the rate is only looked up once
    // both are known to be active, so error precedence matches the earlier sequential code.
    const [settings, rules, holidays, zones] = await Promise.all([
      getSiteSettings(),
      loadActivePricingRules(transferDateNepal, transferDateNepal),
      listActiveHolidaysBetween(toNepalDateString(startAt), toNepalDateString(startAt)),
      db
        .select()
        .from(schema.transferZone)
        .where(
          and(
            inArray(schema.transferZone.slug, [input.airportSlug, input.destinationSlug]),
            eq(schema.transferZone.isActive, true),
          ),
        ),
    ]);

    const airport = zones.find((z) => z.slug === input.airportSlug && z.kind === "airport");
    const destination = zones.find((z) => z.slug === input.destinationSlug && z.kind === "area");

    if (!airport || !destination || !airport.airportCode) {
      throw new NoFixedRateError("Selected airport transfer route is not available as a fixed rate.");
    }

    const [rate] = await db
      .select()
      .from(schema.transferRate)
      .where(
        and(
          eq(schema.transferRate.airportZoneId, airport.id),
          eq(schema.transferRate.destinationZoneId, destination.id),
          eq(schema.transferRate.vehicleCategory, input.vehicleCategory),
          eq(schema.transferRate.isActive, true),
        ),
      )
      .limit(1);

    if (!rate) {
      throw new NoFixedRateError(
        "No fixed transfer rate exists for that route and vehicle class yet.",
      );
    }

    const hotel = input.hotelStay ? await quoteHotelStay(input.hotelStay, destination.id) : null;

    // Block the vehicle for the configured transfer window (default 3 hours).
    const endAt = new Date(startAt.getTime() + 180 * 60 * 1000);

    const routeArrow =
      input.transferDirection === "departure"
        ? `${destination.name} → ${airport.airportCode}`
        : input.transferDirection === "round_trip"
          ? `${airport.airportCode} ↔ ${destination.name}`
          : `${airport.airportCode} → ${destination.name}`;
    const directionTag =
      input.transferDirection === "arrival"
        ? "airport pickup"
        : input.transferDirection === "departure"
          ? "airport drop-off"
          : "round-trip";
    const routeLabel = `${routeArrow} (${directionTag})`;
    const snapshot = calculateTransferPrice({
      routeLabel,
      vehicleCategory: input.vehicleCategory,
      oneWayPriceCents: rate.priceCents,
      holidayPriceCents: rate.holidayPriceCents,
      holidays,
      direction: input.transferDirection,
      roundTripDiscountPercent: settings.roundTripDiscountPercent,
      hotelLines: hotel?.lines,
      startAt,
      paymentMode: settings.paymentMode,
      depositPercent: settings.depositPercent,
      rules,
    });

    const amountDueNowCents =
      settings.paymentMode === "deposit" ? snapshot.depositCents : snapshot.totalCents;

    return {
      snapshot,
      amountDueNowCents,
      paymentMode: settings.paymentMode,
      settings,
      startAt,
      endAt,
      lineItemName: `Airport Transfer: ${routeArrow}`,
      lineItemDescription: `Private ${input.vehicleCategory.replace("_", " ")} transfer with driver${
        hotel ? ` · Hotel stay: ${hotel.summary}` : ""
      }`,
      resolvedVehicleId: null,
      resolvedTourId: null,
      resolvedAirportCode: airport.airportCode,
      maxPassengers: null,
    };
  }

  if (input.serviceType === "city_transfer") {
    const startAt = parseNepalDateTime(input.startDate, input.startTime);
    const transferDateNepal = nepalDateOrNull(startAt);
    const [settings, rules] = await Promise.all([
      getSiteSettings(),
      loadActivePricingRules(transferDateNepal, transferDateNepal),
    ]);

    const route = getCityTransferRoute(input.routeSlug);
    if (!route) {
      throw new NoFixedRateError("Selected city transfer route is not available as a fixed rate.");
    }

    const fixedPriceCents = route.pricesCents[input.vehicleCategory];
    if (fixedPriceCents === undefined) {
      throw new NoFixedRateError(
        "No fixed transfer rate exists for that route and vehicle class yet.",
      );
    }

    const blockMinutes = Math.max(180, route.estimatedDurationMinutes + 60);
    const endAt = new Date(startAt.getTime() + blockMinutes * 60 * 1000);

    const routeLabel = `${route.from} → ${route.to} (one-way transfer)`;
    const snapshot = calculateCityTransferPrice({
      routeLabel,
      vehicleCategory: input.vehicleCategory,
      priceCents: fixedPriceCents,
      startAt,
      paymentMode: settings.paymentMode,
      depositPercent: settings.depositPercent,
      rules,
    });

    const amountDueNowCents =
      settings.paymentMode === "deposit" ? snapshot.depositCents : snapshot.totalCents;

    return {
      snapshot,
      amountDueNowCents,
      paymentMode: settings.paymentMode,
      settings,
      startAt,
      endAt,
      lineItemName: `City Transfer: ${route.from} → ${route.to}`,
      lineItemDescription: `Private ${input.vehicleCategory.replace("_", " ")} one-way transfer with driver`,
      resolvedVehicleId: null,
      resolvedTourId: null,
      resolvedAirportCode: null,
      maxPassengers: null,
    };
  }

  // Tour. The end date depends on the tour's duration, so rules are bounded below only.
  const startAt = parseNepalDateTime(input.startDate, input.startTime);
  const [settings, rules, holidays, [tour]] = await Promise.all([
    getSiteSettings(),
    loadActivePricingRules(nepalDateOrNull(startAt), null),
    listActiveHolidaysBetween(toNepalDateString(startAt), toNepalDateString(startAt)),
    db
      .select()
      .from(schema.tour)
      .where(and(eq(schema.tour.slug, input.tourSlug), eq(schema.tour.isActive, true)))
      .limit(1),
  ]);

  if (!tour) {
    throw new Error("Selected tour package is not available.");
  }
  if (tour.requiresQuote) {
    throw new Error("This tour requires permit verification—please use the Custom Quote tab.");
  }

  const endAt = getTourEndAt(startAt, tour.durationDays);

  // Authoritatively resolve selected add-ons from the database catalog using O(1) Map lookup.
  const catalogAddons = tour.addons ?? [];
  const addonsByName = new Map<string, TourAddon>();
  for (const addon of catalogAddons) {
    addonsByName.set(addon.name.toLowerCase(), addon);
  }
  const seenAddonKeys = new Set<string>();
  const resolvedAddons: TourAddon[] = [];
  for (const rawName of input.selectedAddons ?? []) {
    const key = rawName.trim().toLowerCase();
    if (seenAddonKeys.has(key)) continue;
    const match = addonsByName.get(key);
    if (match) {
      seenAddonKeys.add(key);
      resolvedAddons.push(match);
    }
  }

  const snapshot = calculateTourPrice({
    tourId: tour.id,
    tourTitle: tour.title,
    vehicleCategory: tour.vehicleType,
    durationDays: tour.durationDays,
    basePriceCents: tour.basePriceCents,
    holidayPriceCents: tour.holidayPriceCents,
    holidays,
    selectedAddons: resolvedAddons,
    startAt,
    paymentMode: settings.paymentMode,
    depositPercent: settings.depositPercent,
    rules,
  });

  const amountDueNowCents =
    settings.paymentMode === "deposit" ? snapshot.depositCents : snapshot.totalCents;

  const addonSummary =
    resolvedAddons.length > 0
      ? ` · Add-ons: ${resolvedAddons.map((a) => a.name).join(", ")}`
      : "";

  return {
    snapshot,
    amountDueNowCents,
    paymentMode: settings.paymentMode,
    settings,
    startAt,
    endAt,
    lineItemName: tour.title,
    lineItemDescription: `${tour.durationDays}-day private overland tour with driver${addonSummary}`,
    resolvedVehicleId: null,
    resolvedTourId: tour.id,
    resolvedAirportCode: null,
    maxPassengers: tour.maxPassengers,
  };
}
