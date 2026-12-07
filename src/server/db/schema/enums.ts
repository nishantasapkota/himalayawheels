import { pgEnum } from "drizzle-orm/pg-core";
import {
  BOOKING_STATUSES,
  CANCELLED_BY,
  DRIVING_AREAS,
  FUEL_TYPES,
  GUIDE_POST_STATUSES,
  INQUIRY_STATUSES,
  INQUIRY_TYPES,
  PAYMENT_MODES,
  PAYMENT_REQUEST_STATUSES,
  PAYMENT_REQUEST_TYPES,
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
  PRICING_ADJUSTMENT_TYPES,
  PRICING_RULE_SCOPES,
  SERVICE_TYPES,
  TRANSFER_DIRECTIONS,
  TRANSFER_ZONE_KINDS,
  TRANSMISSION_PREFERENCES,
  TRANSMISSIONS,
  USER_ROLES,
  VEHICLE_CATEGORIES,
} from "../../../lib/constants";

// Postgres enums are generated from the shared constant tuples so the DB,
// the Zod validators and the UI can never drift apart.

export const userRoleEnum = pgEnum("user_role", USER_ROLES);
export const vehicleCategoryEnum = pgEnum("vehicle_category", VEHICLE_CATEGORIES);
export const transmissionEnum = pgEnum("transmission", TRANSMISSIONS);
export const transmissionPreferenceEnum = pgEnum("transmission_preference", TRANSMISSION_PREFERENCES);
export const fuelTypeEnum = pgEnum("fuel_type", FUEL_TYPES);
export const serviceTypeEnum = pgEnum("service_type", SERVICE_TYPES);
export const bookingStatusEnum = pgEnum("booking_status", BOOKING_STATUSES);
export const paymentModeEnum = pgEnum("payment_mode", PAYMENT_MODES);
export const paymentTypeEnum = pgEnum("payment_type", PAYMENT_TYPES);
export const paymentStatusEnum = pgEnum("payment_status", PAYMENT_STATUSES);
export const paymentRequestTypeEnum = pgEnum("payment_request_type", PAYMENT_REQUEST_TYPES);
export const paymentRequestStatusEnum = pgEnum("payment_request_status", PAYMENT_REQUEST_STATUSES);
export const drivingAreaEnum = pgEnum("driving_area", DRIVING_AREAS);
export const transferDirectionEnum = pgEnum("transfer_direction", TRANSFER_DIRECTIONS);
export const transferZoneKindEnum = pgEnum("transfer_zone_kind", TRANSFER_ZONE_KINDS);
export const inquiryTypeEnum = pgEnum("inquiry_type", INQUIRY_TYPES);
export const inquiryStatusEnum = pgEnum("inquiry_status", INQUIRY_STATUSES);
export const pricingRuleScopeEnum = pgEnum("pricing_rule_scope", PRICING_RULE_SCOPES);
export const pricingAdjustmentTypeEnum = pgEnum("pricing_adjustment_type", PRICING_ADJUSTMENT_TYPES);
export const cancelledByEnum = pgEnum("cancelled_by", CANCELLED_BY);
export const guidePostStatusEnum = pgEnum("guide_post_status", GUIDE_POST_STATUSES);
