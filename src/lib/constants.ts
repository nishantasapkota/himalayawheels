/**
 * Domain constants shared by the database schema, Zod validators and UI.
 * Client-safe: contains no secrets and imports nothing from server/.
 */

export const CURRENCY = "AUD" as const;

/** All operational times (pickups, "today", cancellation cut-offs) are evaluated in Nepal time. */
export const BUSINESS_TIME_ZONE = "Asia/Kathmandu" as const;

export const USER_ROLES = ["customer", "staff", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const VEHICLE_CATEGORIES = ["sedan_suv", "jeep_4wd", "van", "bus", "luxury", "ev"] as const;
export type VehicleCategory = (typeof VEHICLE_CATEGORIES)[number];

export const VEHICLE_CATEGORY_LABELS: Record<VehicleCategory, string> = {
  sedan_suv: "Sedan / SUV",
  jeep_4wd: "Jeep / 4WD",
  van: "Van",
  bus: "Bus",
  luxury: "Luxury",
  ev: "Electric",
};

export const TRANSMISSIONS = ["manual", "automatic", "both"] as const;
export type Transmission = (typeof TRANSMISSIONS)[number];

/** What a customer can ask for. "any" means no preference. */
export const TRANSMISSION_PREFERENCES = ["any", "manual", "automatic"] as const;
export type TransmissionPreference = (typeof TRANSMISSION_PREFERENCES)[number];

export const FUEL_TYPES = ["petrol", "diesel", "electric", "hybrid"] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const SERVICE_TYPES = ["rental", "airport_transfer", "city_transfer", "tour", "custom"] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  rental: "Vehicle Rental",
  airport_transfer: "Airport Transfer",
  city_transfer: "One-Way / City Transfer",
  tour: "Tour Package",
  custom: "Custom Trip",
};

/** Sentinel value used in location `<select>` dropdowns when choosing a custom address. */
export const CUSTOM_ADDRESS_OPTION = "__custom__" as const;

export type CityTransferRoute = {
  slug: string;
  from: string;
  to: string;
  estimatedDurationMinutes: number;
  /** Fixed one-way AUD cents by vehicle category. */
  pricesCents: Partial<Record<VehicleCategory, number>>;
};

export const CITY_TRANSFER_ROUTES: readonly CityTransferRoute[] = [
  {
    slug: "kathmandu-valley-point-to-point",
    from: "Kathmandu Valley (City Pickup)",
    to: "Kathmandu Valley (City Drop-off)",
    estimatedDurationMinutes: 45,
    pricesCents: {
      sedan_suv: 3500,
      ev: 4000,
      jeep_4wd: 5500,
      van: 6500,
      luxury: 8500,
    },
  },
  {
    slug: "kathmandu-nagarkot",
    from: "Kathmandu",
    to: "Nagarkot",
    estimatedDurationMinutes: 90,
    pricesCents: {
      sedan_suv: 7500,
      ev: 8000,
      jeep_4wd: 9500,
      van: 12000,
      luxury: 15000,
    },
  },
  {
    slug: "kathmandu-pokhara",
    from: "Kathmandu",
    to: "Pokhara",
    estimatedDurationMinutes: 390,
    pricesCents: {
      sedan_suv: 21000,
      jeep_4wd: 26000,
      van: 32000,
      luxury: 42000,
    },
  },
  {
    slug: "kathmandu-chitwan",
    from: "Kathmandu",
    to: "Chitwan (Sauraha)",
    estimatedDurationMinutes: 330,
    pricesCents: {
      sedan_suv: 19000,
      jeep_4wd: 24000,
      van: 29000,
      luxury: 38000,
    },
  },
  {
    slug: "pokhara-chitwan",
    from: "Pokhara",
    to: "Chitwan (Sauraha)",
    estimatedDurationMinutes: 300,
    pricesCents: {
      sedan_suv: 18000,
      jeep_4wd: 22500,
      van: 28000,
    },
  },
  {
    slug: "pokhara-lumbini",
    from: "Pokhara",
    to: "Lumbini",
    estimatedDurationMinutes: 390,
    pricesCents: {
      sedan_suv: 23000,
      jeep_4wd: 28000,
      van: 34000,
    },
  },
  {
    slug: "kathmandu-lumbini",
    from: "Kathmandu",
    to: "Lumbini",
    estimatedDurationMinutes: 480,
    pricesCents: {
      sedan_suv: 29000,
      jeep_4wd: 35000,
      van: 42000,
    },
  },
] as const;

export function getCityTransferRoute(slug: string): CityTransferRoute | undefined {
  return CITY_TRANSFER_ROUTES.find((r) => r.slug === slug);
}

export const BOOKING_STATUSES = [
  "pending_payment",
  "confirmed",
  "completed",
  "cancelled",
  "refunded",
  "expired",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];


export const PAYMENT_MODES = ["full", "deposit"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const PAYMENT_TYPES = ["deposit", "balance", "full", "refund"] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

export const PAYMENT_STATUSES = ["pending", "succeeded", "failed"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Admin-generated, single-use Checkout Sessions (balance payments and agreed quotes). */
export const PAYMENT_REQUEST_TYPES = ["balance", "quote"] as const;
export type PaymentRequestType = (typeof PAYMENT_REQUEST_TYPES)[number];

export const PAYMENT_REQUEST_STATUSES = ["open", "paid", "expired", "cancelled"] as const;
export type PaymentRequestStatus = (typeof PAYMENT_REQUEST_STATUSES)[number];

export const DRIVING_AREAS = ["within_valley", "outside_valley"] as const;
export type DrivingArea = (typeof DRIVING_AREAS)[number];

export const DRIVER_OPTIONS = ["with_driver", "self_drive"] as const;
export type DriverOption = (typeof DRIVER_OPTIONS)[number];

export const DRIVER_OPTION_LABELS: Record<DriverOption, string> = {
  with_driver: "With driver",
  self_drive: "Self-drive",
};

/** Whether a vehicle is hired with a driver, self-drive only, or lets the customer choose. */
export const VEHICLE_DRIVER_MODES = ["with_driver", "self_drive", "both"] as const;
export type VehicleDriverMode = (typeof VEHICLE_DRIVER_MODES)[number];

export const VEHICLE_DRIVER_MODE_LABELS: Record<VehicleDriverMode, string> = {
  with_driver: "Driver included",
  self_drive: "Self-drive only",
  both: "Driver or self-drive",
};

export const VEHICLE_DRIVER_MODE_ADMIN_LABELS: Record<VehicleDriverMode, string> = {
  with_driver: "Driver included",
  self_drive: "Self-drive only",
  both: "Both (driver included or self-drive)",
};

export const VEHICLE_DRIVER_MODE_DETAILS: Record<VehicleDriverMode, string> = {
  with_driver: "Licensed local driver included",
  self_drive: "Self-drive only (drive yourself)",
  both: "With driver or self-drive",
};

export function vehicleAllowsDriver(mode: VehicleDriverMode): boolean {
  return mode === "with_driver" || mode === "both";
}

export function vehicleAllowsSelfDrive(mode: VehicleDriverMode): boolean {
  return mode === "self_drive" || mode === "both";
}

export function defaultDriverOptionForVehicle(mode: VehicleDriverMode): DriverOption {
  return mode === "self_drive" ? "self_drive" : "with_driver";
}

export function isDriverOptionAllowedForVehicle(
  mode: VehicleDriverMode,
  option: DriverOption,
): boolean {
  return option === "self_drive" ? vehicleAllowsSelfDrive(mode) : vehicleAllowsDriver(mode);
}

export const TRANSFER_DIRECTIONS = ["arrival", "departure", "round_trip"] as const;
export type TransferDirection = (typeof TRANSFER_DIRECTIONS)[number];

export const TRANSFER_ZONE_KINDS = ["airport", "area"] as const;
export type TransferZoneKind = (typeof TRANSFER_ZONE_KINDS)[number];

export const INQUIRY_TYPES = ["contact", "flight_inquiry", "vehicle_rental", "custom_trip", "quote"] as const;
export type InquiryType = (typeof INQUIRY_TYPES)[number];

export const INQUIRY_TYPE_LABELS: Record<InquiryType, string> = {
  vehicle_rental: "Vehicle Rental",
  flight_inquiry: "Airplane Ticket",
  custom_trip: "Custom Trip",
  quote: "Quote Request",
  contact: "General Contact",
};

export const INQUIRY_STATUSES = ["new", "in_progress", "quoted", "converted", "closed", "spam"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  new: "New",
  in_progress: "In Progress",
  quoted: "Quoted",
  converted: "Converted",
  closed: "Closed",
  spam: "Spam",
};

/**
 * Seasonal pricing rules are a planned feature. While this is false, quotes ignore any
 * stored rules, the admin Pricing Rules screen is hidden, and new rules cannot be created.
 * Flip to true to turn the feature back on; no data or schema changes are needed.
 */
export const PRICING_RULES_ENABLED = false;

export const PRICING_RULE_SCOPES =["all", "service_type", "vehicle_category", "vehicle", "tour"] as const;
export type PricingRuleScope = (typeof PRICING_RULE_SCOPES)[number];

export const PRICING_ADJUSTMENT_TYPES = ["percent", "fixed"] as const;
export type PricingAdjustmentType = (typeof PRICING_ADJUSTMENT_TYPES)[number];

export const CANCELLED_BY = ["customer", "staff", "system"] as const;
export type CancelledBy = (typeof CANCELLED_BY)[number];

export const GUIDE_POST_STATUSES = ["draft", "published"] as const;
export type GuidePostStatus = (typeof GUIDE_POST_STATUSES)[number];

/** Folders the admin image upload endpoint may write to. */
export const UPLOAD_FOLDERS = ["vehicles", "tours", "guides", "carousel", "content"] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];
