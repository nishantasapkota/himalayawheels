"use client";

import {
  ArrowLeftRight,
  ArrowRight,
  Briefcase,
  CalendarDays,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  Lock,
  MessageSquareText,
  Plane,
  PlaneLanding,
  Plus,
  Route,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";
import * as SelectPrimitive from "@radix-ui/react-select";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import {
  createCheckoutBookingAction,
  previewPriceAction,
  submitCustomQuoteAction,
  submitTransferInquiryAction,
  submitVehicleRentalInquiryAction,
  type PricePreviewActionResult,
} from "@/app/(public)/book/actions";
import { submitFlightInquiryAction } from "@/app/(public)/contact/actions";
import type { PricePreviewInput } from "@/server/validators/booking";
import {
  FLIGHT_AIRPORT_PRESETS,
  LocationSelect,
  NEPAL_LOCATION_PRESETS,
} from "@/components/forms/location-select";
import { HotelStayFields, type WizardHotel } from "@/components/forms/hotel-stay-fields";
import { LiveInput } from "@/components/forms/live-input";
import {
  COUPON_NOT_APPLIED_MESSAGE,
  CouponField,
} from "@/components/public/coupon-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  CITY_TRANSFER_ROUTES,
  CUSTOM_ADDRESS_OPTION,
  defaultDriverOptionForVehicle,
  VEHICLE_CATEGORIES,
  VEHICLE_CATEGORY_LABELS,
  VEHICLE_DRIVER_MODE_LABELS,
  type DriverOption,
  type DrivingArea,
  type TransferDirection,
  type TransmissionPreference,
  type VehicleCategory,
  type VehicleDriverMode,
} from "@/lib/constants";
import {
  bookingFieldSchemas,
  matchingEmailSchema,
  passengersSchema,
  requiredLocationSchema,
  withFieldError,
} from "@/lib/form-schemas";
import { formatAud, formatDurationMinutes } from "@/lib/formatters";
import { type HotelStay, resolveHotelStay } from "@/lib/hotel-addons";
import { parseNepalDateTime, toNepalDateString } from "@/lib/nepal-time";
import { cn } from "@/lib/utils";
import { checkTransferCapacity, rentalCapacityMessage } from "@/lib/vehicle-capacity";

export type WizardVehicle = {
  slug: string;
  name: string;
  category: VehicleCategory;
  seatsMax: number;
  bags: number;
  dailyPriceCents: number;
  driverMode: VehicleDriverMode;
  imageUrl: string;
  imageAlt: string;
};

export type WizardTourAddon = {
  name: string;
  priceCents: number;
};

export type WizardTour = {
  slug: string;
  title: string;
  durationDays: number;
  maxPassengers: number;
  basePriceCents: number;
  requiresQuote: boolean;
  addons: readonly WizardTourAddon[];
  imageUrl: string;
};

export type WizardZone = {
  slug: string;
  name: string;
  airportCode: string | null;
};

export type WizardPrefill = {
  service?: string;
  vehicle?: string;
  tour?: string;
  direction?: string;
  airport?: string;
  destination?: string;
  route?: string;
  category?: string;
  date?: string;
  passengers?: string;
  driverOption?: string;
};

export type WizardUser = {
  name: string;
  email: string;
};

type WizardTab = "airport_transfer" | "city_transfer" | "tour" | "rental" | "flight" | "custom";
type CityTripType = "one_way" | "round_trip";

type SubmittedEnquiryState = {
  kind: "rental" | "flight" | "custom" | "transfer";
  title: string;
  description: string;
};

const DRAFT_STORAGE_KEY = "hw-pending-booking-draft";
/** Address on the transfer when the customer adds a hotel stay instead of giving their own. */
const HOTEL_STAY_ADDRESS = "Hotel booked by Himalaya Wheels";

type BookingDraft = {
  tab: WizardTab;
  direction: TransferDirection;
  airportSlug: string;
  customAirportName: string;
  destinationSlug: string;
  customDestinationName: string;
  transferCategory: VehicleCategory;
  hotelAddress: string;
  hotelStay: HotelStay | null;
  flightNumber: string;
  trackFlight: boolean;
  luggageCount: number;
  cityTripType: CityTripType;
  cityRouteSlug: string;
  cityTransferCategory: VehicleCategory;
  cityPickupLocation: string;
  cityDropoffLocation: string;
  cityReturnDate: string;
  cityReturnTime: string;
  tourSlug: string;
  tourPickup: string;
  selectedTourAddons: string[];
  startDate: string;
  startTime: string;
  passengers: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
  couponCode: string;
};

const SERVICE_OPTIONS: readonly {
  value: WizardTab;
  label: string;
  caption: string;
  icon: typeof PlaneLanding;
}[] = [
  {
    value: "airport_transfer",
    label: "Airport Transfer",
    caption: "Pickup · Drop-off",
    icon: PlaneLanding,
  },
  {
    value: "city_transfer",
    label: "City Transfer",
    caption: "One-Way · Round",
    icon: Route,
  },
  {
    value: "tour",
    label: "Tour Packages",
    caption: "Fixed Price",
    icon: Compass,
  },
  {
    value: "rental",
    label: "Vehicle Rental",
    caption: "Enquiry",
    icon: Car,
  },
  {
    value: "flight",
    label: "Airplane Ticket",
    caption: "Enquiry",
    icon: Plane,
  },
  {
    value: "custom",
    label: "Custom Trip",
    caption: "Enquiry",
    icon: Sparkles,
  },
];

function defaultFutureDate(daysAhead: number): string {
  return toNepalDateString(new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000));
}

const MAX_ADVANCE_DAYS = 365;
const MAX_RENTAL_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

function isFixedPriceTab(tab: WizardTab): boolean {
  return tab === "airport_transfer" || tab === "city_transfer" || tab === "tour";
}

function getRouteCategories(routeSlug: string): VehicleCategory[] {
  const route = CITY_TRANSFER_ROUTES.find((r) => r.slug === routeSlug);
  if (!route) return [...VEHICLE_CATEGORIES];
  return VEHICLE_CATEGORIES.filter((cat) => typeof route.pricesCents[cat] === "number");
}

function resolveInitialTab(prefill: WizardPrefill): WizardTab {
  if (prefill.service === "airport_transfer") return "airport_transfer";
  if (prefill.service === "city_transfer") return "city_transfer";
  if (prefill.service === "tour") return "tour";
  if (prefill.service === "rental" || prefill.service === "vehicle_rental") return "rental";
  if (prefill.service === "flight" || prefill.service === "flight_inquiry") return "flight";
  if (prefill.service === "custom") return "custom";
  if (prefill.vehicle) return "rental";
  if (prefill.tour) return "tour";
  return "airport_transfer";
}

function validateClientDates(params: {
  tab: WizardTab;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  cityTripType: CityTripType;
  cityReturnDate: string;
  flightReturnDate: string;
  flightTripType: "one_way" | "return" | "multi_city";
  todayNpt: string;
  maxDateNpt: string;
}): string | null {
  const {
    tab,
    startDate,
    startTime,
    endDate,
    endTime,
    cityTripType,
    cityReturnDate,
    flightReturnDate,
    flightTripType,
    todayNpt,
    maxDateNpt,
  } = params;
  if (!startDate) return "Please choose a travel date.";
  if (startDate < todayNpt) {
    return "Date cannot be in the past (Nepal Time).";
  }
  if (startDate > maxDateNpt) {
    return `Requests can be made up to ${MAX_ADVANCE_DAYS} days in advance.`;
  }

  if (tab === "flight") {
    if (flightTripType === "return" && flightReturnDate && flightReturnDate < startDate) {
      return "Return flight date cannot be before departure date.";
    }
    return null;
  }

  if (tab === "city_transfer" && cityTripType === "round_trip" && cityReturnDate) {
    if (cityReturnDate < startDate) {
      return "Return date cannot be before outbound travel date.";
    }
  }

  if (tab === "rental" || tab === "airport_transfer" || tab === "city_transfer") {
    try {
      const startAt = parseNepalDateTime(startDate, startTime || "09:00");
      if (startAt.getTime() <= Date.now()) {
        return "Pick-up date and time must be in the future (Nepal Time).";
      }
      if (tab === "rental") {
        if (!endDate) return "Please choose a return date.";
        if (endDate < startDate) {
          return "Return date cannot be before pick-up date.";
        }
        const endAt = parseNepalDateTime(endDate, endTime || "17:00");
        if (endAt.getTime() <= startAt.getTime()) {
          return "Return date and time must be after pick-up date and time.";
        }
        if (endAt.getTime() - startAt.getTime() > MAX_RENTAL_DAYS * DAY_MS) {
          return `Vehicle rental enquiries are limited to ${MAX_RENTAL_DAYS} days. Use Custom Trip for longer itineraries.`;
        }
      }
    } catch {
      return "Please enter a valid date and time.";
    }
  }

  return null;
}

function isValidAddress(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length >= 2 && trimmed !== CUSTOM_ADDRESS_OPTION;
}

function StyledSelect({
  id,
  value,
  onChange,
  children,
  ariaLabel,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  ariaLabel?: string;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex h-11 w-full appearance-none rounded-xl border border-input bg-card pl-3.5 pr-9 text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] duration-150 hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  );
}

function SegmentedControl<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (next: T) => void;
  options: readonly { value: T; label: string; hint?: string }[];
}) {
  return (
    <div className="space-y-2">
      <p className="text-[13px] font-medium text-foreground/90">{label}</p>
      <div
        role="radiogroup"
        aria-label={label}
        className={cn(
          "grid gap-1.5 rounded-2xl bg-muted/85 p-1.5 ring-1 ring-border/70",
          options.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3",
        )}
      >
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                "flex flex-col items-center justify-center rounded-xl px-3 py-2.5 text-center transition-[transform,background-color,color,box-shadow] duration-150 ease-[var(--ease-out)] active:scale-[0.98] motion-reduce:active:scale-100 motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-card text-foreground shadow-sm ring-1 ring-black/5"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="text-[13px] font-semibold leading-tight tracking-[-0.01em]">
                {opt.label}
              </span>
              {opt.hint ? (
                <span
                  className={cn(
                    "mt-0.5 text-[11px] leading-tight",
                    active ? "text-primary font-medium" : "text-muted-foreground/80",
                  )}
                >
                  {opt.hint}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

type BookingWizardProps = {
  vehicles: WizardVehicle[];
  tours: WizardTour[];
  airports: WizardZone[];
  areas: WizardZone[];
  hotels: WizardHotel[];
  holdMinutes: number;
  freeCancellationHours: number;
  prefill: WizardPrefill;
  currentUser: WizardUser | null;
};

// The saved draft never changes while this page is open (it is written just before
// leaving for sign-in), so there is nothing to subscribe to.
const subscribeToDraft = () => () => {};

function readDraftSnapshot(): string | null {
  try {
    return sessionStorage.getItem(DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseDraft(raw: string | null): Partial<BookingDraft> | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Partial<BookingDraft>) : null;
  } catch {
    return null; // Ignore malformed storage entries
  }
}

/**
 * Restores a fixed-price booking draft saved before sign-in / sign-up. The draft lives in
 * sessionStorage, which the server can't read, so the form first renders without it and
 * remounts with it once the browser snapshot is available.
 */
export function BookingWizard(props: BookingWizardProps) {
  const draftRaw = useSyncExternalStore(subscribeToDraft, readDraftSnapshot, () => null);
  const draft = useMemo(() => parseDraft(draftRaw), [draftRaw]);
  return <BookingWizardForm key={draft ? "restored" : "fresh"} {...props} draft={draft} />;
}

function BookingWizardForm({
  vehicles,
  tours,
  airports,
  areas,
  hotels,
  holdMinutes,
  freeCancellationHours,
  prefill,
  currentUser,
  draft,
}: BookingWizardProps & { draft: Partial<BookingDraft> | null }) {
  const router = useRouter();
  const d: Partial<BookingDraft> = draft ?? {};
  const [tab, setTab] = useState<WizardTab>(() =>
    d.tab && isFixedPriceTab(d.tab) ? d.tab : resolveInitialTab(prefill),
  );
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [submittedEnquiry, setSubmittedEnquiry] = useState<SubmittedEnquiryState | null>(null);

  // Airport transfer fields (fixed-price when preset rate exists; enquiry when custom or unpriced)
  const [direction, setDirection] = useState<TransferDirection>(
    d.direction ||
      (prefill.direction === "departure" || prefill.direction === "round_trip"
        ? prefill.direction
        : "arrival"),
  );
  const [airportSlug, setAirportSlug] = useState(() => {
    if (d.airportSlug) return d.airportSlug;
    if (prefill.airport && airports.some((a) => a.slug === prefill.airport)) {
      return prefill.airport;
    }
    return airports[0]?.slug ?? CUSTOM_ADDRESS_OPTION;
  });
  const [customAirportName, setCustomAirportName] = useState(d.customAirportName ?? "");

  const [destinationSlug, setDestinationSlug] = useState(() => {
    if (d.destinationSlug) return d.destinationSlug;
    if (prefill.destination === CUSTOM_ADDRESS_OPTION) return CUSTOM_ADDRESS_OPTION;
    if (prefill.destination && areas.some((a) => a.slug === prefill.destination)) {
      return prefill.destination;
    }
    return areas[0]?.slug ?? CUSTOM_ADDRESS_OPTION;
  });
  const [customDestinationName, setCustomDestinationName] = useState(
    d.customDestinationName ?? "",
  );

  const [transferCategory, setTransferCategory] = useState<VehicleCategory>(
    d.transferCategory ||
      (VEHICLE_CATEGORIES.includes(prefill.category as VehicleCategory)
        ? (prefill.category as VehicleCategory)
        : "sedan_suv"),
  );
  const [hotelAddress, setHotelAddress] = useState(d.hotelAddress ?? "");
  const [hotelChoice, setHotelChoice] = useState<HotelStay | null>(d.hotelStay ?? null);
  const [flightNumber, setFlightNumber] = useState(d.flightNumber ?? "");
  const [trackFlight, setTrackFlight] = useState(
    typeof d.trackFlight === "boolean" ? d.trackFlight : true,
  );
  const [luggageCount, setLuggageCount] = useState(
    typeof d.luggageCount === "number" ? d.luggageCount : 2,
  );

  // City transfer fields (One-Way fixed price on preset routes; Round-Trip or Custom route → Enquiry)
  const [cityTripType, setCityTripType] = useState<CityTripType>(d.cityTripType || "one_way");
  const initialCityRoute =
    CITY_TRANSFER_ROUTES.find((r) => r.slug === prefill.route) ?? CITY_TRANSFER_ROUTES[0];
  const [cityRouteSlug, setCityRouteSlug] = useState(
    d.cityRouteSlug || (initialCityRoute?.slug ?? CUSTOM_ADDRESS_OPTION),
  );
  const initialCityCategories = getRouteCategories(initialCityRoute?.slug ?? "");
  const [cityTransferCategory, setCityTransferCategory] = useState<VehicleCategory>(
    d.cityTransferCategory ||
      (VEHICLE_CATEGORIES.includes(prefill.category as VehicleCategory)
        ? (prefill.category as VehicleCategory)
        : (initialCityCategories[0] ?? "sedan_suv")),
  );
  const [cityPickupLocation, setCityPickupLocation] = useState(
    d.cityPickupLocation || (initialCityRoute?.from ?? "Thamel, Kathmandu"),
  );
  const [cityDropoffLocation, setCityDropoffLocation] = useState(
    d.cityDropoffLocation || (initialCityRoute?.to ?? "Pokhara Lakeside"),
  );
  const [cityReturnDate, setCityReturnDate] = useState(d.cityReturnDate ?? "");
  const [cityReturnTime, setCityReturnTime] = useState(d.cityReturnTime ?? "10:00");

  // Tour package fields (fixed-price direct payment + optional per-tour add-ons)
  const instantTours = useMemo(() => tours.filter((t) => !t.requiresQuote), [tours]);
  const [tourSlug, setTourSlug] = useState(
    d.tourSlug ||
      (instantTours.some((t) => t.slug === prefill.tour)
        ? prefill.tour!
        : (instantTours[0]?.slug ?? "")),
  );
  const [tourPickup, setTourPickup] = useState(d.tourPickup || "Thamel, Kathmandu");
  const [selectedTourAddons, setSelectedTourAddons] = useState<string[]>(
    Array.isArray(d.selectedTourAddons) ? d.selectedTourAddons : [],
  );

  const activeTour = useMemo(
    () => instantTours.find((t) => t.slug === tourSlug),
    [instantTours, tourSlug],
  );
  const selectedTourAddonSet = useMemo(() => new Set(selectedTourAddons), [selectedTourAddons]);
  const selectedTourAddonsKey = JSON.stringify(selectedTourAddons);

  function handleTourChange(nextSlug: string) {
    setTourSlug(nextSlug);
    setSelectedTourAddons([]);
  }

  function toggleTourAddon(addonName: string) {
    setSelectedTourAddons((prev) =>
      prev.includes(addonName) ? prev.filter((name) => name !== addonName) : [...prev, addonName],
    );
  }

  // Vehicle rental fields (ENQUIRY ONLY — no direct payment)
  const initialRentalSlug = vehicles.some((v) => v.slug === prefill.vehicle)
    ? prefill.vehicle!
    : (vehicles[0]?.slug ?? "");
  const [vehicleSlug, setVehicleSlug] = useState(initialRentalSlug);
  const selectedRentalVehicle = useMemo(
    () => vehicles.find((v) => v.slug === vehicleSlug),
    [vehicles, vehicleSlug],
  );
  const [driverOption, setDriverOption] = useState<DriverOption>(() => {
    const initialVehicle = vehicles.find((v) => v.slug === initialRentalSlug);
    if (!initialVehicle) return "with_driver";
    if (initialVehicle.driverMode === "both") {
      return prefill.driverOption === "self_drive" ? "self_drive" : "with_driver";
    }
    return defaultDriverOptionForVehicle(initialVehicle.driverMode);
  });
  const effectiveDriverOption: DriverOption = !selectedRentalVehicle
    ? "with_driver"
    : selectedRentalVehicle.driverMode === "both"
      ? driverOption
      : defaultDriverOptionForVehicle(selectedRentalVehicle.driverMode);
  const [pickupLocation, setPickupLocation] = useState("Thamel, Kathmandu");
  const [dropoffLocation, setDropoffLocation] = useState("Thamel, Kathmandu");
  const [startDate, setStartDate] = useState(d.startDate || prefill.date || defaultFutureDate(3));
  const [startTime, setStartTime] = useState(d.startTime || "09:00");
  const [endDate, setEndDate] = useState(defaultFutureDate(5));
  const [endTime, setEndTime] = useState("17:00");
  const [drivingArea, setDrivingArea] = useState<DrivingArea>("within_valley");
  const [transmissionPreference, setTransmissionPreference] =
    useState<TransmissionPreference>("any");

  // Airplane ticket fields (ENQUIRY ONLY — kept as-is)
  const [flightTripType, setFlightTripType] = useState<"one_way" | "return" | "multi_city">(
    "return",
  );
  const [flightCabinClass, setFlightCabinClass] = useState<
    "economy" | "premium_economy" | "business" | "first"
  >("economy");
  const [flightFrom, setFlightFrom] = useState("Sydney (SYD)");
  const [flightTo, setFlightTo] = useState("Kathmandu (KTM)");
  const [flightReturnDate, setFlightReturnDate] = useState("");
  const [flightAdults, setFlightAdults] = useState(Number(prefill.passengers) || 2);
  const [flightChildren, setFlightChildren] = useState(0);
  const [flightInfants, setFlightInfants] = useState(0);
  const [flightPreferredAirline, setFlightPreferredAirline] = useState("");

  // Custom trip fields (ENQUIRY ONLY — multiple destinations with custom address dropdowns)
  const [customStartLocation, setCustomStartLocation] = useState("Thamel, Kathmandu");
  const [customDropoffLocation, setCustomDropoffLocation] = useState("");
  const [customDestinations, setCustomDestinations] = useState<{ id: string; value: string }[]>([
    { id: "dest-1", value: "Pokhara Lakeside" },
  ]);
  const [customPlaces, setCustomPlaces] = useState(
    prefill.tour ? `Interested in tour: ${prefill.tour}` : "",
  );
  const [customDays, setCustomDays] = useState(7);

  function addCustomDestination() {
    setCustomDestinations((prev) =>
      prev.length >= 15
        ? prev
        : [...prev, { id: `dest-${Date.now()}-${prev.length + 1}`, value: "" }],
    );
  }

  function updateCustomDestination(id: string, value: string) {
    setCustomDestinations((prev) =>
      prev.map((item) => (item.id === id ? { ...item, value } : item)),
    );
  }

  function removeCustomDestination(id: string) {
    setCustomDestinations((prev) => (prev.length <= 1 ? prev : prev.filter((d) => d.id !== id)));
  }

  // Shared traveler fields
  const [passengers, setPassengers] = useState(
    typeof d.passengers === "number" ? d.passengers : Number(prefill.passengers) || 2,
  );
  const [customerName, setCustomerName] = useState(d.customerName || currentUser?.name || "");
  const [customerEmail, setCustomerEmail] = useState(d.customerEmail || currentUser?.email || "");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState(d.customerPhone || "+61 ");
  const [notes, setNotes] = useState(d.notes ?? "");
  const [website, setWebsite] = useState(""); // Honeypot
  // `couponInput` is the text in the box; `couponCode` is what the price is checked with.
  const [couponInput, setCouponInput] = useState(d.couponCode ?? "");
  const [couponCode, setCouponCode] = useState<string | null>(d.couponCode?.trim() || null);
  // Shown to a customer who just signed in and came back to their saved trip.
  const restoredNotice = Boolean(draft && currentUser);

  const isCustomAirport = airportSlug === CUSTOM_ADDRESS_OPTION || airports.length === 0;
  const isCustomDestination = destinationSlug === CUSTOM_ADDRESS_OPTION || areas.length === 0;
  const isCustomAirportRoute = isCustomAirport || isCustomDestination;

  // Hotel rooms are offered on arrivals and round trips to an area that has them. The choice
  // only counts while its rooms are on offer, so changing the route drops it from the price.
  const areaHotel =
    direction === "departure" || isCustomDestination
      ? undefined
      : hotels.find((h) => h.areaSlugs.includes(destinationSlug));
  const hotelStay = resolveHotelStay(areaHotel, hotelChoice, passengers);
  const hotelStayKey = hotelStay ? JSON.stringify(hotelStay) : null;
  // With a room added, our team books the hotel, so the customer has no address to give yet.
  const transferAddress = hotelStay ? HOTEL_STAY_ADDRESS : hotelAddress;

  const isCustomCityRoute = cityRouteSlug === CUSTOM_ADDRESS_OPTION;
  const activeCityRoute = useMemo(
    () =>
      isCustomCityRoute
        ? undefined
        : CITY_TRANSFER_ROUTES.find((r) => r.slug === cityRouteSlug),
    [cityRouteSlug, isCustomCityRoute],
  );
  const cityPickupPresets = useMemo(() => {
    const set = new Set<string>(NEPAL_LOCATION_PRESETS);
    if (activeCityRoute?.from) set.add(activeCityRoute.from);
    return Array.from(set);
  }, [activeCityRoute]);
  const cityDropoffPresets = useMemo(() => {
    const set = new Set<string>(NEPAL_LOCATION_PRESETS);
    if (activeCityRoute?.to) set.add(activeCityRoute.to);
    return Array.from(set);
  }, [activeCityRoute]);

  const cityHasPresetFixedRate = Boolean(
    cityTripType === "one_way" &&
      !isCustomCityRoute &&
      activeCityRoute &&
      typeof activeCityRoute.pricesCents[cityTransferCategory] === "number",
  );

  // Resolved human-readable airport/area names for summary & enquiry submission
  const resolvedAirportLabel = useMemo(() => {
    if (isCustomAirport) return customAirportName.trim() || "Custom airport";
    const found = airports.find((a) => a.slug === airportSlug);
    return found ? found.name : "Airport";
  }, [isCustomAirport, customAirportName, airports, airportSlug]);

  const resolvedAreaLabel = useMemo(() => {
    if (isCustomDestination) return customDestinationName.trim() || "Custom area";
    const found = areas.find((a) => a.slug === destinationSlug);
    return found ? found.name : "Destination area";
  }, [isCustomDestination, customDestinationName, areas, destinationSlug]);

  function saveDraftAndRedirectToAuth() {
    const draft: BookingDraft = {
      tab,
      direction,
      airportSlug,
      customAirportName,
      destinationSlug,
      customDestinationName,
      transferCategory,
      hotelAddress,
      hotelStay,
      flightNumber,
      trackFlight,
      luggageCount,
      cityTripType,
      cityRouteSlug,
      cityTransferCategory,
      cityPickupLocation,
      cityDropoffLocation,
      cityReturnDate,
      cityReturnTime,
      tourSlug,
      tourPickup,
      selectedTourAddons,
      startDate,
      startTime,
      passengers,
      customerName,
      customerEmail,
      customerPhone,
      notes,
      couponCode: couponCode ?? couponInput,
    };
    try {
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Private mode fallback: query params still preserve prefill
    }
    const returnTo = `${window.location.pathname}${window.location.search}`;
    router.push(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  }

  // Authoritative server-calculated price preview, remembered with the inputs it was
  // fetched for so a stale answer is never shown for changed inputs.
  const [fetchedPreview, setFetchedPreview] = useState<{
    key: string;
    result: PricePreviewActionResult;
  } | null>(null);

  const todayNpt = defaultFutureDate(0);
  const maxDateNpt = defaultFutureDate(MAX_ADVANCE_DAYS);
  const minEndDate = startDate && startDate >= todayNpt ? startDate : todayNpt;
  const dateError = validateClientDates({
    tab,
    startDate,
    startTime,
    endDate,
    endTime,
    cityTripType,
    cityReturnDate,
    flightReturnDate,
    flightTripType,
    todayNpt,
    maxDateNpt,
  });

  function handleStartDateChange(nextStart: string) {
    setStartDate(nextStart);
    if (nextStart && endDate && endDate < nextStart) {
      setEndDate(nextStart);
    }
    if (nextStart && flightReturnDate && flightReturnDate < nextStart) {
      setFlightReturnDate(nextStart);
    }
    if (nextStart && cityReturnDate && cityReturnDate < nextStart) {
      setCityReturnDate(nextStart);
    }
  }

  function handleCityRouteChange(nextSlug: string) {
    setCityRouteSlug(nextSlug);
    if (nextSlug === CUSTOM_ADDRESS_OPTION) {
      setCityPickupLocation("");
      setCityDropoffLocation("");
      return;
    }
    const nextRoute = CITY_TRANSFER_ROUTES.find((r) => r.slug === nextSlug);
    if (!nextRoute) return;
    setCityPickupLocation(nextRoute.from);
    setCityDropoffLocation(nextRoute.to);
  }

  // Does the group fit? A class that is too small is an error on the field; a group no single
  // vehicle can take becomes an enquiry.
  const isTransferTab = tab === "airport_transfer" || tab === "city_transfer";
  const capacityIssue = isTransferTab
    ? checkTransferCapacity(vehicles, {
        category: tab === "airport_transfer" ? transferCategory : cityTransferCategory,
        passengers,
        bags: luggageCount,
      })
    : null;
  const isOversizedGroup = capacityIssue?.kind === "oversized";
  const capacityErrorFor = (field: "passengers" | "bags") =>
    capacityIssue?.kind === "class" && capacityIssue.field === field
      ? capacityIssue.message
      : undefined;
  const bagsError = capacityErrorFor("bags");
  const passengersError =
    tab === "rental"
      ? (rentalCapacityMessage(vehicles, selectedRentalVehicle, passengers) ?? undefined)
      : capacityErrorFor("passengers");

  // Determine whether the current selection skips price preview because it's inherently an enquiry
  const skipPricePreview =
    isOversizedGroup ||
    tab === "custom" ||
    tab === "flight" ||
    (tab === "airport_transfer" && isCustomAirportRoute) ||
    (tab === "city_transfer" && !cityHasPresetFixedRate);

  const previewInput = useMemo((): PricePreviewInput | null => {
    if (skipPricePreview || dateError) return null;
    if (tab === "rental") {
      return {
        serviceType: "rental",
        vehicleSlug,
        startDate,
        startTime,
        endDate,
        endTime,
        drivingArea,
        driverOption: effectiveDriverOption,
      };
    }
    if (tab === "airport_transfer") {
      return {
        serviceType: "airport_transfer",
        transferDirection: direction,
        airportSlug,
        destinationSlug,
        vehicleCategory: transferCategory,
        startDate,
        startTime,
        hotelStay: hotelStayKey ? (JSON.parse(hotelStayKey) as HotelStay) : undefined,
      };
    }
    if (tab === "city_transfer") {
      return {
        serviceType: "city_transfer",
        routeSlug: cityRouteSlug,
        vehicleCategory: cityTransferCategory,
        startDate,
        startTime,
      };
    }
    return {
      serviceType: "tour",
      tourSlug,
      startDate,
      startTime,
      selectedAddons: JSON.parse(selectedTourAddonsKey) as string[],
    };
  }, [
    skipPricePreview,
    tab,
    vehicleSlug,
    startDate,
    startTime,
    endDate,
    endTime,
    drivingArea,
    effectiveDriverOption,
    direction,
    airportSlug,
    destinationSlug,
    transferCategory,
    cityRouteSlug,
    cityTransferCategory,
    tourSlug,
    selectedTourAddonsKey,
    hotelStayKey,
    dateError,
  ]);
  const previewCouponCode = tab === "rental" ? null : couponCode;
  const previewKey = previewInput ? JSON.stringify([previewInput, previewCouponCode]) : null;

  useEffect(() => {
    if (!previewInput || !previewKey) return;
    let cancelled = false;
    void previewPriceAction(previewInput, previewCouponCode ?? undefined).then((result) => {
      if (!cancelled) setFetchedPreview({ key: previewKey, result });
    });
    return () => {
      cancelled = true;
    };
  }, [previewInput, previewKey, previewCouponCode]);

  const preview: PricePreviewActionResult | null = skipPricePreview
    ? null
    : dateError
      ? { ok: false, error: dateError }
      : fetchedPreview && fetchedPreview.key === previewKey
        ? fetchedPreview.result
        : null;

  // Effective mode: does the current tab + selection go to Enquiry instead of Direct Pay?
  const serverRequiresEnquiry = Boolean(preview && !preview.ok && preview.requiresEnquiry);
  const airportIsEnquiry =
    tab === "airport_transfer" &&
    (isCustomAirportRoute || isOversizedGroup || serverRequiresEnquiry);
  const cityIsEnquiry =
    tab === "city_transfer" &&
    (!cityHasPresetFixedRate || isOversizedGroup || serverRequiresEnquiry);

  const isDirectPayMode =
    (tab === "airport_transfer" && !airportIsEnquiry) ||
    (tab === "city_transfer" && !cityIsEnquiry) ||
    tab === "tour";

  const appliedCoupon = (preview?.ok && preview.coupon) || null;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (isDirectPayMode && couponInput.trim() && !appliedCoupon) {
      setError(COUPON_NOT_APPLIED_MESSAGE);
      return;
    }

    if (dateError) {
      setError(dateError);
      return;
    }

    startTransition(async () => {
      // ENQUIRY: Airport Transfer (custom airport/area OR no fixed rate for route + vehicle class)
      if (tab === "airport_transfer" && airportIsEnquiry) {
        if (isCustomAirport && !isValidAddress(customAirportName)) {
          setError("Please enter the airport name.");
          return;
        }
        if (isCustomDestination && !isValidAddress(customDestinationName)) {
          setError("Please enter the destination area.");
          return;
        }
        if (!isValidAddress(transferAddress)) {
          setError("Please enter your hotel or street address.");
          return;
        }

        const fromLocation =
          direction === "departure" ? resolvedAreaLabel : resolvedAirportLabel;
        const toLocation =
          direction === "departure" ? resolvedAirportLabel : resolvedAreaLabel;

        const res = await submitTransferInquiryAction({
          transferKind: "airport_transfer",
          tripType: direction,
          fromLocation,
          toLocation,
          hotelAddress: transferAddress.trim(),
          hotelStay: hotelStay ?? undefined,
          vehicleCategory: transferCategory,
          startDate,
          startTime,
          passengers,
          luggageCount,
          flightNumber: flightNumber.trim() || undefined,
          trackFlight,
          reason: isCustomAirportRoute
            ? "Custom airport or destination area"
            : "Custom quote requested for selected route and vehicle class",
          customerName,
          customerEmail,
          customerPhone,
          notes: notes || undefined,
          website,
        });

        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSubmittedEnquiry({
          kind: "transfer",
          title: "Airport transfer enquiry submitted",
          description: `Thank you! Our Kathmandu team has received your airport transfer enquiry (${fromLocation} ${direction === "round_trip" ? "↔" : "→"} ${toLocation}) and will reply to ${customerEmail} or via phone/WhatsApp with a tailored AUD quote. No payment has been charged today.`,
        });
        return;
      }

      // ENQUIRY: City Transfer (Round-Trip, Custom Route, or No Fixed Rate for vehicle class)
      if (tab === "city_transfer" && cityIsEnquiry) {
        if (!isValidAddress(cityPickupLocation) || !isValidAddress(cityDropoffLocation)) {
          setError("Please select or enter both pick-up (From) and drop-off (To) locations.");
          return;
        }

        const reason =
          cityTripType === "round_trip"
            ? "Round-trip city transfer"
            : isCustomCityRoute
              ? "Custom city transfer route"
              : "Custom quote requested for selected vehicle class";

        const res = await submitTransferInquiryAction({
          transferKind: "city_transfer",
          tripType: cityTripType,
          fromLocation: cityPickupLocation.trim(),
          toLocation: cityDropoffLocation.trim(),
          vehicleCategory: cityTransferCategory,
          startDate,
          startTime,
          returnDate: cityTripType === "round_trip" && cityReturnDate ? cityReturnDate : undefined,
          returnTime:
            cityTripType === "round_trip" && cityReturnDate && cityReturnTime
              ? cityReturnTime
              : undefined,
          passengers,
          luggageCount,
          reason,
          customerName,
          customerEmail,
          customerPhone,
          notes: notes || undefined,
          website,
        });

        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSubmittedEnquiry({
          kind: "transfer",
          title: "City transfer enquiry submitted",
          description: `Thank you! Our team has received your ${cityTripType === "round_trip" ? "round-trip" : "custom"} city transfer enquiry (${cityPickupLocation.trim()} ${cityTripType === "round_trip" ? "↔" : "→"} ${cityDropoffLocation.trim()}) and will follow up at ${customerEmail} or via phone/WhatsApp with an AUD quote. No payment has been charged today.`,
        });
        return;
      }

      // ENQUIRY: Vehicle Rental (no direct Stripe checkout)
      if (tab === "rental") {
        if (!isValidAddress(pickupLocation) || !isValidAddress(dropoffLocation)) {
          setError("Please select or enter both pick-up and drop-off addresses.");
          return;
        }
        const selectedVehicle = vehicles.find((v) => v.slug === vehicleSlug);
        const res = await submitVehicleRentalInquiryAction({
          vehicleSlug,
          vehicleName: selectedVehicle?.name,
          pickupLocation: pickupLocation.trim(),
          dropoffLocation: dropoffLocation.trim(),
          startDate,
          startTime,
          endDate,
          endTime,
          passengers,
          drivingArea,
          driverOption: effectiveDriverOption,
          transmissionPreference,
          customerName,
          customerEmail,
          customerPhone,
          notes: notes || undefined,
          website,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSubmittedEnquiry({
          kind: "rental",
          title: "Vehicle rental enquiry submitted",
          description: `Thank you! Our dispatch team has received your enquiry for ${selectedVehicle?.name ?? "your selected vehicle"} (${startDate} to ${endDate}) and will follow up at ${customerEmail} or via phone/WhatsApp once availability is confirmed. No payment has been charged today.`,
        });
        return;
      }

      // ENQUIRY: Airplane Ticket (no direct Stripe checkout)
      if (tab === "flight") {
        if (!isValidAddress(flightFrom) || !isValidAddress(flightTo)) {
          setError("Please select or enter both departure and destination airports.");
          return;
        }
        const res = await submitFlightInquiryAction({
          tripType: flightTripType,
          from: flightFrom.trim(),
          to: flightTo.trim(),
          departureDate: startDate,
          returnDate:
            flightTripType === "return" && flightReturnDate ? flightReturnDate : undefined,
          adults: flightAdults,
          children: flightChildren,
          infants: flightInfants,
          cabinClass: flightCabinClass,
          preferredAirline: flightPreferredAirline || undefined,
          name: customerName,
          email: customerEmail,
          phone: customerPhone,
          notes: notes || undefined,
          website,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSubmittedEnquiry({
          kind: "flight",
          title: "Airplane ticket enquiry submitted",
          description: `Our team has received your flight enquiry (${flightFrom.trim()} → ${flightTo.trim()}) and will check fare availability and follow up at ${customerEmail} or via phone/WhatsApp. No payment has been charged today.`,
        });
        return;
      }

      // ENQUIRY: Custom Trip
      if (tab === "custom") {
        if (!isValidAddress(customStartLocation)) {
          setError("Please select or enter a starting address.");
          return;
        }
        if (customDropoffLocation === CUSTOM_ADDRESS_OPTION) {
          setError("Please enter a custom drop-off address or leave it as same as start.");
          return;
        }
        const cleanedDestinations = customDestinations
          .map((d) => d.value.trim())
          .filter((v) => v.length > 0);
        if (
          cleanedDestinations.length === 0 ||
          cleanedDestinations.some((d) => !isValidAddress(d))
        ) {
          setError("Please select or enter at least one valid destination.");
          return;
        }
        const res = await submitCustomQuoteAction({
          tourSlug: prefill.tour,
          startLocation: customStartLocation.trim(),
          dropoffLocation: customDropoffLocation.trim() || undefined,
          destinations: cleanedDestinations,
          startDate,
          placesToVisit: customPlaces.trim(),
          days: customDays,
          passengers,
          customerName,
          customerEmail,
          customerPhone,
          notes,
          website,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSubmittedEnquiry({
          kind: "custom",
          title: "Custom trip enquiry received",
          description: `We have emailed a confirmation to ${customerEmail}. Our Nepal team will review your ${customDays}-day itinerary (${customStartLocation.trim()} → ${cleanedDestinations.join(" → ")}) and follow up with a tailored AUD quotation. No payment has been charged today.`,
        });
        return;
      }

      // FIXED-PRICE SERVICES (Direct Stripe Checkout): airport_transfer, city_transfer (one-way), tour
      if (tab === "city_transfer") {
        if (!isValidAddress(cityPickupLocation) || !isValidAddress(cityDropoffLocation)) {
          setError("Please select or enter both pick-up and drop-off addresses.");
          return;
        }
      }
      if (tab === "tour" && !isValidAddress(tourPickup)) {
        setError("Please select or enter a pick-up address.");
        return;
      }

      if (
        !currentUser &&
        customerEmail.trim().toLowerCase() !== confirmEmail.trim().toLowerCase()
      ) {
        setError("The two email addresses don't match. Please check them and try again.");
        return;
      }

      const payload =
        tab === "airport_transfer"
          ? {
              serviceType: "airport_transfer" as const,
              transferDirection: direction,
              airportSlug,
              destinationSlug,
              vehicleCategory: transferCategory,
              hotelAddress: transferAddress,
              hotelStay: hotelStay ?? undefined,
              startDate,
              startTime,
              passengers,
              luggageCount,
              flightNumber,
              trackFlight,
              customerName,
              customerEmail,
              customerPhone,
              notes,
              website,
            }
          : tab === "city_transfer"
            ? {
                serviceType: "city_transfer" as const,
                routeSlug: cityRouteSlug,
                vehicleCategory: cityTransferCategory,
                pickupLocation: cityPickupLocation.trim(),
                dropoffLocation: cityDropoffLocation.trim(),
                startDate,
                startTime,
                passengers,
                luggageCount,
                customerName,
                customerEmail,
                customerPhone,
                notes,
                website,
              }
            : {
                serviceType: "tour" as const,
                tourSlug,
                startDate,
                startTime,
                pickupLocation: tourPickup.trim(),
                passengers,
                selectedAddons: selectedTourAddons,
                customerName,
                customerEmail,
                customerPhone,
                notes,
                website,
              };

      const res = await createCheckoutBookingAction({
        ...payload,
        couponCode: appliedCoupon?.code,
      });
      if (!res.ok) {
        if ("requiresEnquiry" in res && res.requiresEnquiry) {
          if (previewKey) {
            setFetchedPreview({
              key: previewKey,
              result: { ok: false, error: res.error, requiresEnquiry: true },
            });
          }
          setError(null);
          return;
        }
        // Show the price without the refused coupon. The code stays in the box, so the
        // customer has to clear it before paying full price.
        if ("couponRejected" in res && res.couponRejected) setCouponCode(null);
        setError(res.error);
        return;
      }
      try {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }
      window.location.assign(res.checkoutUrl);
    });
  }

  // Live route summary text for the sticky sidebar
  const routeSummary = useMemo(() => {
    if (tab === "airport_transfer") {
      const from = direction === "departure" ? resolvedAreaLabel : resolvedAirportLabel;
      const to = direction === "departure" ? resolvedAirportLabel : resolvedAreaLabel;
      return {
        from,
        to,
        roundTrip: direction === "round_trip",
        meta: VEHICLE_CATEGORY_LABELS[transferCategory],
      };
    }
    if (tab === "city_transfer") {
      return {
        from: cityPickupLocation.trim() || "Pick-up location",
        to: cityDropoffLocation.trim() || "Drop-off location",
        roundTrip: cityTripType === "round_trip",
        meta: VEHICLE_CATEGORY_LABELS[cityTransferCategory],
      };
    }
    return null;
  }, [
    tab,
    direction,
    resolvedAreaLabel,
    resolvedAirportLabel,
    transferCategory,
    cityPickupLocation,
    cityDropoffLocation,
    cityTripType,
    cityTransferCategory,
  ]);

  if (submittedEnquiry) {
    return (
      <Card className="mx-auto max-w-2xl rounded-2xl border-border/80 shadow-sm">
        <CardContent className="space-y-4 p-8 text-center sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
            {submittedEnquiry.title}
          </h2>
          <p className="mx-auto max-w-lg text-sm leading-relaxed text-muted-foreground">
            {submittedEnquiry.description}
          </p>
          <div className="pt-3">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => {
                setSubmittedEnquiry(null);
                setError(null);
              }}
            >
              Submit another request
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Airport transfer field blocks (re-ordered naturally for arrival vs departure)
  const airportSelectBlock = (
    <div className="space-y-1.5">
      <Label htmlFor="tr-airport" className="text-[13px] font-medium text-foreground/90">
        {direction === "departure" ? "Drop-off airport" : "Pick-up airport"}
      </Label>
      <StyledSelect
        id="tr-airport"
        value={isCustomAirport ? CUSTOM_ADDRESS_OPTION : airportSlug}
        onChange={(next) => setAirportSlug(next)}
      >
        {airports.map((a) => (
          <option key={a.slug} value={a.slug}>
            {a.name}
          </option>
        ))}
        <option value={CUSTOM_ADDRESS_OPTION}>Other — Enter custom airport</option>
      </StyledSelect>
      {isCustomAirport ? (
        <div className="space-y-1.5 pt-1">
          <Label htmlFor="tr-airport-custom" className="sr-only">
            Custom airport name
          </Label>
          <LiveInput
            id="tr-airport-custom"
            schema={requiredLocationSchema}
            type="text"
            required={tab === "airport_transfer"}
            minLength={2}
            maxLength={200}
            placeholder="e.g. Pokhara International Airport (PKR)"
            value={customAirportName}
            onChange={(e) => setCustomAirportName(e.target.value)}
            className="h-11 rounded-xl"
          />
        </div>
      ) : null}
    </div>
  );

  const areaSelectBlock = (
    <div className="space-y-1.5">
      <Label htmlFor="tr-destination" className="text-[13px] font-medium text-foreground/90">
        {direction === "departure"
          ? "Pick-up hotel area"
          : direction === "round_trip"
            ? "Hotel / destination area"
            : "Destination area"}
      </Label>
      <StyledSelect
        id="tr-destination"
        value={isCustomDestination ? CUSTOM_ADDRESS_OPTION : destinationSlug}
        onChange={(next) => setDestinationSlug(next)}
      >
        {areas.map((a) => (
          <option key={a.slug} value={a.slug}>
            {a.name}
          </option>
        ))}
        <option value={CUSTOM_ADDRESS_OPTION}>Other — Enter custom area</option>
      </StyledSelect>
      {isCustomDestination ? (
        <div className="space-y-1.5 pt-1">
          <Label htmlFor="tr-destination-custom" className="sr-only">
            Custom destination area
          </Label>
          <LiveInput
            id="tr-destination-custom"
            schema={requiredLocationSchema}
            type="text"
            required={tab === "airport_transfer"}
            minLength={2}
            maxLength={200}
            placeholder="e.g. Lakeside North, Pokhara or Dhulikhel"
            value={customDestinationName}
            onChange={(e) => setCustomDestinationName(e.target.value)}
            className="h-11 rounded-xl"
          />
        </div>
      ) : null}
    </div>
  );

  // Sits beside the bag count where there is one: the two decide which vehicle fits.
  const maxPassengers = tab === "tour" ? Math.min(activeTour?.maxPassengers ?? 40, 40) : 60;
  const passengersBlock = (
    <div className="space-y-1.5">
      <Label htmlFor="cust-passengers" className="text-[13px] font-medium text-foreground/90">
        Passengers
      </Label>
      <LiveInput
        id="cust-passengers"
        schema={withFieldError(passengersSchema(maxPassengers), passengersError)}
        error={passengersError}
        type="number"
        min={1}
        max={maxPassengers}
        required
        value={passengers}
        onChange={(e) => setPassengers(Number(e.target.value))}
        className="h-11 rounded-xl tabular-nums"
      />
    </div>
  );

  const oversizedNotice = isOversizedGroup ? (
    <p
      role="status"
      className="rounded-xl bg-secondary/70 px-3 py-2 text-xs text-foreground sm:col-span-2"
    >
      {capacityIssue.message}
    </p>
  ) : null;

  const submitButtonLabel = isPending
    ? "Processing..."
    : tab === "airport_transfer" && airportIsEnquiry
      ? "Enquire Now"
      : tab === "city_transfer" && cityIsEnquiry
        ? "Enquire Now"
        : tab === "rental"
          ? "Submit Vehicle Rental Enquiry"
          : tab === "flight"
            ? "Submit Airplane Ticket Enquiry"
            : tab === "custom"
              ? "Submit Custom Trip Enquiry"
              : currentUser
                ? "Proceed to Payment (Stripe Checkout)"
                : "Pay as guest";

  const showGuestOrAccountChoice = isDirectPayMode && !currentUser;

  const isPreviewLoading =
    !skipPricePreview && !dateError && preview === null && (isDirectPayMode || tab === "rental");

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-8">
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setError(null);
            setTab(v as WizardTab);
          }}
        >
          {/* Apple-style tactile service selector */}
          <div
            role="tablist"
            aria-label="Booking service type"
            className="grid grid-cols-2 gap-2 rounded-2xl bg-muted/80 p-2 ring-1 ring-border/70 sm:grid-cols-3 lg:grid-cols-6"
          >
            {SERVICE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = tab === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setError(null);
                    setTab(opt.value);
                  }}
                  className={cn(
                    "group flex flex-col items-start rounded-xl px-3 py-2.5 text-left transition-[transform,background-color,color,box-shadow] duration-150 ease-[var(--ease-out)] active:scale-[0.97] motion-reduce:active:scale-100 motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-card text-foreground shadow-sm ring-1 ring-black/5"
                      : "text-muted-foreground hover:bg-card/55 hover:text-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "mb-1.5 h-4 w-4 transition-colors",
                      active ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
                    )}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold leading-snug tracking-[-0.01em]">
                    {opt.label}
                  </span>
                  <span className="mt-0.5 text-[10px] font-medium text-muted-foreground/85">
                    {opt.caption}
                  </span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            {/* Hidden honeypot for automated bots */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="booking-website">Website</label>
              <input
                id="booking-website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            {/* 1. AIRPORT TRANSFER: Pickup (Airport → Hotel), Drop-off (Hotel → Airport), or Round-Trip */}
            <TabsContent value="airport_transfer" className="mt-0 space-y-5">
              <Card className="rounded-2xl border-border/80 shadow-xs">
                <CardContent className="space-y-5 p-6">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                      1
                    </span>
                    <div>
                      <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground">
                        Airport transfer details
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Choose direction, route, and vehicle class. Custom routes go straight to
                        enquiry.
                      </p>
                    </div>
                  </div>

                  <SegmentedControl<TransferDirection>
                    label="Transfer direction"
                    value={direction}
                    onChange={setDirection}
                    options={[
                      { value: "arrival", label: "Airport → Hotel", hint: "Airport pickup" },
                      { value: "departure", label: "Hotel → Airport", hint: "Airport drop-off" },
                      { value: "round_trip", label: "Round-Trip", hint: "Both ways" },
                    ]}
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    {direction === "departure" ? (
                      <>
                        {areaSelectBlock}
                        {airportSelectBlock}
                      </>
                    ) : (
                      <>
                        {airportSelectBlock}
                        {areaSelectBlock}
                      </>
                    )}

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label
                        htmlFor="tr-hotel"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        {direction === "departure"
                          ? "Pick-up hotel or exact street address"
                          : direction === "round_trip"
                            ? "Hotel or exact street address"
                            : "Drop-off hotel or exact street address"}
                      </Label>
                      {hotelStay ? (
                        <Input
                          id="tr-hotel"
                          readOnly
                          value={HOTEL_STAY_ADDRESS}
                          className="h-11 rounded-xl bg-secondary/50"
                        />
                      ) : (
                        <LiveInput
                          id="tr-hotel"
                          schema={requiredLocationSchema}
                          required={tab === "airport_transfer"}
                          placeholder="e.g. Hotel Yak & Yeti, Durbar Marg"
                          value={hotelAddress}
                          onChange={(e) => setHotelAddress(e.target.value)}
                          className="h-11 rounded-xl"
                        />
                      )}
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label
                        htmlFor="tr-category"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Vehicle class
                      </Label>
                      <StyledSelect
                        id="tr-category"
                        value={transferCategory}
                        onChange={(next) => setTransferCategory(next as VehicleCategory)}
                      >
                        {VEHICLE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {VEHICLE_CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </StyledSelect>
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="tr-date"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Travel date (Nepal Time)
                      </Label>
                      <Input
                        id="tr-date"
                        type="date"
                        required
                        min={todayNpt}
                        max={maxDateNpt}
                        aria-invalid={Boolean(dateError)}
                        value={startDate}
                        onChange={(e) => handleStartDateChange(e.target.value)}
                        className="h-11 rounded-xl tabular-nums"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="tr-time"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        {direction === "departure"
                          ? "Hotel pick-up time (NPT)"
                          : direction === "round_trip"
                            ? "First pick-up / landing time (NPT)"
                            : "Flight landing / pick-up time (NPT)"}
                      </Label>
                      <Input
                        id="tr-time"
                        type="time"
                        required
                        aria-invalid={Boolean(dateError)}
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="h-11 rounded-xl tabular-nums"
                      />
                    </div>

                    {dateError && tab === "airport_transfer" ? (
                      <p role="alert" className="text-xs font-medium text-destructive sm:col-span-2">
                        {dateError}
                      </p>
                    ) : null}

                    {passengersBlock}

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="tr-luggage"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Large bags
                      </Label>
                      <LiveInput
                        id="tr-luggage"
                        schema={withFieldError(bookingFieldSchemas.luggageCount, bagsError)}
                        error={bagsError}
                        type="number"
                        min={0}
                        max={40}
                        value={luggageCount}
                        onChange={(e) => setLuggageCount(Number(e.target.value))}
                        className="h-11 rounded-xl tabular-nums"
                      />
                    </div>

                    {oversizedNotice}

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label
                        htmlFor="tr-flight"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Flight number (optional)
                      </Label>
                      <Input
                        id="tr-flight"
                        placeholder="e.g. QR 652"
                        value={flightNumber}
                        onChange={(e) => setFlightNumber(e.target.value)}
                        className="h-11 rounded-xl"
                      />
                    </div>

                    <label className="flex items-center gap-2.5 rounded-xl bg-secondary/50 px-3.5 py-2.5 text-sm text-foreground sm:col-span-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={trackFlight}
                        onChange={(e) => setTrackFlight(e.target.checked)}
                        className="h-4 w-4 rounded border-input accent-primary"
                      />
                      <span>Monitor my flight for delays (60 minutes free waiting included)</span>
                    </label>
                  </div>
                </CardContent>
              </Card>
              {areaHotel ? (
                <HotelStayFields
                  hotel={areaHotel}
                  passengers={passengers}
                  value={hotelStay}
                  onChange={setHotelChoice}
                />
              ) : null}
            </TabsContent>

            {/* 2. CITY TRANSFER: One-Way (Fixed Price) or Round-Trip (Enquiry) + Custom From/To */}
            <TabsContent value="city_transfer" className="mt-0 space-y-5">
              <Card className="rounded-2xl border-border/80 shadow-xs">
                <CardContent className="space-y-5 p-6">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                      1
                    </span>
                    <div>
                      <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground">
                        City transfer details
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Fixed AUD pricing for standard one-way routes. Round-trips and custom routes
                        go straight to enquiry.
                      </p>
                    </div>
                  </div>

                  <SegmentedControl<CityTripType>
                    label="Trip type"
                    value={cityTripType}
                    onChange={setCityTripType}
                    options={[
                      { value: "one_way", label: "One-Way", hint: "Fixed price on standard routes" },
                      { value: "round_trip", label: "Round-Trip", hint: "Two-way · Enquiry" },
                    ]}
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label
                        htmlFor="city-route"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Route
                      </Label>
                      <StyledSelect
                        id="city-route"
                        value={cityRouteSlug}
                        onChange={handleCityRouteChange}
                      >
                        {CITY_TRANSFER_ROUTES.map((route) => (
                          <option key={route.slug} value={route.slug}>
                            {route.from} {cityTripType === "round_trip" ? "↔" : "→"} {route.to} (~
                            {formatDurationMinutes(route.estimatedDurationMinutes)})
                          </option>
                        ))}
                        <option value={CUSTOM_ADDRESS_OPTION}>
                          Other — Custom route (enter From &amp; To)
                        </option>
                      </StyledSelect>
                    </div>

                    <LocationSelect
                      id="city-pickup"
                      label={isCustomCityRoute ? "From (pick-up city or address)" : "Pick-up address (From)"}
                      options={isCustomCityRoute ? NEPAL_LOCATION_PRESETS : cityPickupPresets}
                      value={cityPickupLocation}
                      onChange={setCityPickupLocation}
                      required={tab === "city_transfer"}
                      placeholder="Enter exact city, hotel, street, or landmark"
                      customInputLabel="Custom pick-up location"
                    />

                    <LocationSelect
                      id="city-dropoff"
                      label={isCustomCityRoute ? "To (drop-off city or address)" : "Drop-off address (To)"}
                      options={isCustomCityRoute ? NEPAL_LOCATION_PRESETS : cityDropoffPresets}
                      value={cityDropoffLocation}
                      onChange={setCityDropoffLocation}
                      required={tab === "city_transfer"}
                      placeholder="Enter exact city, hotel, street, or landmark"
                      customInputLabel="Custom drop-off location"
                    />

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label
                        htmlFor="city-category"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Vehicle class
                      </Label>
                      <StyledSelect
                        id="city-category"
                        value={cityTransferCategory}
                        onChange={(next) => setCityTransferCategory(next as VehicleCategory)}
                      >
                        {VEHICLE_CATEGORIES.map((cat) => {
                          const priceCents =
                            cityTripType === "one_way" && activeCityRoute
                              ? activeCityRoute.pricesCents[cat]
                              : undefined;
                          return (
                            <option key={cat} value={cat}>
                              {VEHICLE_CATEGORY_LABELS[cat]}
                              {typeof priceCents === "number"
                                ? ` — ${formatAud(priceCents)} fixed`
                                : cityTripType === "one_way" && activeCityRoute
                                  ? " — Enquire"
                                  : ""}
                            </option>
                          );
                        })}
                      </StyledSelect>
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="city-date"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        {cityTripType === "round_trip"
                          ? "Outbound date (Nepal Time)"
                          : "Travel date (Nepal Time)"}
                      </Label>
                      <Input
                        id="city-date"
                        type="date"
                        required
                        min={todayNpt}
                        max={maxDateNpt}
                        aria-invalid={Boolean(dateError)}
                        value={startDate}
                        onChange={(e) => handleStartDateChange(e.target.value)}
                        className="h-11 rounded-xl tabular-nums"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="city-time"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Pick-up time (NPT)
                      </Label>
                      <Input
                        id="city-time"
                        type="time"
                        required
                        aria-invalid={Boolean(dateError)}
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="h-11 rounded-xl tabular-nums"
                      />
                    </div>

                    {cityTripType === "round_trip" ? (
                      <>
                        <div className="space-y-1.5">
                          <Label
                            htmlFor="city-return-date"
                            className="text-[13px] font-medium text-foreground/90"
                          >
                            Return date (optional)
                          </Label>
                          <Input
                            id="city-return-date"
                            type="date"
                            min={minEndDate}
                            max={maxDateNpt}
                            aria-invalid={Boolean(dateError)}
                            value={cityReturnDate}
                            onChange={(e) => setCityReturnDate(e.target.value)}
                            className="h-11 rounded-xl tabular-nums"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label
                            htmlFor="city-return-time"
                            className="text-[13px] font-medium text-foreground/90"
                          >
                            Return pick-up time (optional)
                          </Label>
                          <Input
                            id="city-return-time"
                            type="time"
                            value={cityReturnTime}
                            onChange={(e) => setCityReturnTime(e.target.value)}
                            className="h-11 rounded-xl tabular-nums"
                          />
                        </div>
                      </>
                    ) : null}

                    {dateError && tab === "city_transfer" ? (
                      <p role="alert" className="text-xs font-medium text-destructive sm:col-span-2">
                        {dateError}
                      </p>
                    ) : null}

                    {passengersBlock}

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="city-luggage"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Large bags
                      </Label>
                      <LiveInput
                        id="city-luggage"
                        schema={withFieldError(bookingFieldSchemas.luggageCount, bagsError)}
                        error={bagsError}
                        type="number"
                        min={0}
                        max={40}
                        value={luggageCount}
                        onChange={(e) => setLuggageCount(Number(e.target.value))}
                        className="h-11 rounded-xl tabular-nums"
                      />
                    </div>

                    {oversizedNotice}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 3. FIXED PRICE: Tour Packages (left as-is) */}
            <TabsContent value="tour" className="mt-0 space-y-5">
              <Card className="rounded-2xl border-border/80 shadow-xs">
                <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
                  <div className="flex items-center gap-2.5 sm:col-span-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                      1
                    </span>
                    <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground">
                      Tour package details
                    </h2>
                  </div>

                  <TourPicker tours={instantTours} value={tourSlug} onChange={handleTourChange} />

                  {activeTour && activeTour.addons.length > 0 ? (
                    <div className="space-y-2.5 sm:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-medium text-foreground/90">
                          Optional add-ons
                        </p>
                        <span className="text-xs text-muted-foreground">
                          {selectedTourAddons.length > 0
                            ? `${selectedTourAddons.length} selected`
                            : "Select any extras to include"}
                        </span>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {activeTour.addons.map((addon) => {
                          const checked = selectedTourAddonSet.has(addon.name);
                          return (
                            <label
                              key={addon.name}
                              className={cn(
                                "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-sm transition-[border-color,background-color,box-shadow] duration-150",
                                checked
                                  ? "border-primary bg-primary/[0.06] ring-1 ring-primary/30"
                                  : "border-input bg-card hover:border-foreground/30",
                              )}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleTourAddon(addon.name)}
                                  className="h-4 w-4 shrink-0 rounded border-input accent-primary"
                                />
                                <span className="truncate font-medium text-foreground">
                                  {addon.name}
                                </span>
                              </span>
                              <span className="shrink-0 font-semibold text-foreground tabular-nums">
                                +{formatAud(addon.priceCents)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="tour-date"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Start date (Nepal Time)
                    </Label>
                    <Input
                      id="tour-date"
                      type="date"
                      required
                      min={todayNpt}
                      max={maxDateNpt}
                      aria-invalid={Boolean(dateError)}
                      value={startDate}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      className="h-11 rounded-xl tabular-nums"
                    />
                    {dateError && tab === "tour" ? (
                      <p role="alert" className="text-xs font-medium text-destructive">
                        {dateError}
                      </p>
                    ) : null}
                  </div>

                  {passengersBlock}

                  <LocationSelect
                    id="tour-pickup"
                    label="Pick-up hotel / address"
                    options={NEPAL_LOCATION_PRESETS}
                    value={tourPickup}
                    onChange={setTourPickup}
                    required={tab === "tour"}
                    placeholder="e.g. Hotel Shanker, Lazimpat, Kathmandu"
                    customInputLabel="Custom tour pick-up address"
                    className="sm:col-span-2"
                  />
                </CardContent>
              </Card>
            </TabsContent>

            {/* 4. ENQUIRY ONLY: Vehicle Rental */}
            <TabsContent value="rental" className="mt-0 space-y-5">
              <Card className="rounded-2xl border-border/80 shadow-xs">
                <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
                  <div className="flex items-center gap-2.5 sm:col-span-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                      1
                    </span>
                    <div>
                      <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground">
                        Vehicle rental enquiry
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {selectedRentalVehicle?.driverMode === "both"
                          ? "Available with a licensed driver or self-drive. Confirmed by dispatch before any payment."
                          : selectedRentalVehicle?.driverMode === "self_drive"
                            ? "Self-drive rental (drive yourself). Confirmed by dispatch before any payment."
                            : "Includes a licensed local driver. Confirmed by dispatch before any payment."}
                      </p>
                    </div>
                  </div>

                  <VehiclePicker
                    vehicles={vehicles}
                    value={vehicleSlug}
                    onChange={setVehicleSlug}
                  />

                  <div className="sm:col-span-2">
                    {selectedRentalVehicle?.driverMode === "both" ? (
                      <SegmentedControl<DriverOption>
                        label="Driving option"
                        value={effectiveDriverOption}
                        onChange={setDriverOption}
                        options={[
                          {
                            value: "with_driver",
                            label: "With driver",
                            hint: "Licensed local driver included",
                          },
                          {
                            value: "self_drive",
                            label: "Self-drive",
                            hint: "Drive yourself",
                          },
                        ]}
                      />
                    ) : selectedRentalVehicle?.driverMode === "self_drive" ? (
                      <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
                        <strong className="font-medium">Driving option:</strong> Self-drive only
                        (drive yourself — a driver is not included with this vehicle).
                      </div>
                    ) : (
                      <div className="rounded-xl border border-border/70 bg-secondary/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                        <strong className="font-medium text-foreground">Driving option:</strong>{" "}
                        Licensed local driver included (self-drive is not available for this vehicle).
                      </div>
                    )}
                  </div>

                  <LocationSelect
                    id="rental-pickup"
                    label="Pick-up location"
                    options={NEPAL_LOCATION_PRESETS}
                    value={pickupLocation}
                    onChange={setPickupLocation}
                    required={tab === "rental"}
                    placeholder="Enter exact hotel, street address, or landmark"
                    customInputLabel="Custom rental pick-up address"
                  />

                  <LocationSelect
                    id="rental-dropoff"
                    label="Drop-off location"
                    options={NEPAL_LOCATION_PRESETS}
                    value={dropoffLocation}
                    onChange={setDropoffLocation}
                    required={tab === "rental"}
                    placeholder="Enter exact hotel, street address, or landmark"
                    customInputLabel="Custom rental drop-off address"
                  />

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="rental-start-date"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Pick-up date (Nepal Time)
                    </Label>
                    <Input
                      id="rental-start-date"
                      type="date"
                      required
                      min={todayNpt}
                      max={maxDateNpt}
                      aria-invalid={Boolean(dateError)}
                      value={startDate}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      className="h-11 rounded-xl tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="rental-start-time"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Pick-up time (NPT)
                    </Label>
                    <Input
                      id="rental-start-time"
                      type="time"
                      required
                      aria-invalid={Boolean(dateError)}
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="h-11 rounded-xl tabular-nums"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="rental-end-date"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Return date (Nepal Time)
                    </Label>
                    <Input
                      id="rental-end-date"
                      type="date"
                      required
                      min={minEndDate}
                      max={maxDateNpt}
                      aria-invalid={Boolean(dateError)}
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="h-11 rounded-xl tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="rental-end-time"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Return time (NPT)
                    </Label>
                    <Input
                      id="rental-end-time"
                      type="time"
                      required
                      aria-invalid={Boolean(dateError)}
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="h-11 rounded-xl tabular-nums"
                    />
                  </div>
                  {dateError && tab === "rental" ? (
                    <p role="alert" className="text-xs font-medium text-destructive sm:col-span-2">
                      {dateError}
                    </p>
                  ) : null}

                  {passengersBlock}

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="rental-area"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Driving area
                    </Label>
                    <StyledSelect
                      id="rental-area"
                      value={drivingArea}
                      onChange={(v) => setDrivingArea(v as DrivingArea)}
                    >
                      <option value="within_valley">Within Kathmandu Valley</option>
                      <option value="outside_valley">
                        Outside Valley (Pokhara, Chitwan, Highlands)
                      </option>
                    </StyledSelect>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label
                      htmlFor="rental-transmission"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Transmission preference
                    </Label>
                    <StyledSelect
                      id="rental-transmission"
                      value={transmissionPreference}
                      onChange={(v) => setTransmissionPreference(v as TransmissionPreference)}
                    >
                      <option value="any">Any</option>
                      <option value="automatic">Automatic</option>
                      <option value="manual">Manual</option>
                    </StyledSelect>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 5. ENQUIRY ONLY: Airplane Ticket (left as-is) */}
            <TabsContent value="flight" className="mt-0 space-y-5">
              <Card className="rounded-2xl border-border/80 shadow-xs">
                <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
                  <div className="flex items-center gap-2.5 sm:col-span-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                      1
                    </span>
                    <div>
                      <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground">
                        Airplane ticket enquiry
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        International flights to Kathmandu and Nepal domestic hops quoted with zero
                        upfront payment.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="wiz-fl-type"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Trip type
                    </Label>
                    <StyledSelect
                      id="wiz-fl-type"
                      value={flightTripType}
                      onChange={(v) =>
                        setFlightTripType(v as "one_way" | "return" | "multi_city")
                      }
                    >
                      <option value="return">Return</option>
                      <option value="one_way">One-way</option>
                      <option value="multi_city">Multi-city (e.g. KTM + Pokhara / Lukla)</option>
                    </StyledSelect>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="wiz-fl-cabin"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Cabin class
                    </Label>
                    <StyledSelect
                      id="wiz-fl-cabin"
                      value={flightCabinClass}
                      onChange={(v) =>
                        setFlightCabinClass(
                          v as "economy" | "premium_economy" | "business" | "first",
                        )
                      }
                    >
                      <option value="economy">Economy</option>
                      <option value="premium_economy">Premium Economy</option>
                      <option value="business">Business</option>
                      <option value="first">First</option>
                    </StyledSelect>
                  </div>

                  <LocationSelect
                    id="wiz-fl-from"
                    label="From airport / city"
                    options={FLIGHT_AIRPORT_PRESETS}
                    value={flightFrom}
                    onChange={setFlightFrom}
                    required={tab === "flight"}
                    placeholder="e.g. Auckland (AKL) or London (LHR)"
                    customOptionLabel="Other — Enter custom airport / city"
                    customInputLabel="Custom departure airport or city"
                  />

                  <LocationSelect
                    id="wiz-fl-to"
                    label="To airport / city"
                    options={FLIGHT_AIRPORT_PRESETS}
                    value={flightTo}
                    onChange={setFlightTo}
                    required={tab === "flight"}
                    placeholder="e.g. Tumlingtar (TMI) or Jomsom (JMO)"
                    customOptionLabel="Other — Enter custom airport / city"
                    customInputLabel="Custom destination airport or city"
                  />

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="wiz-fl-dep"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Departure date
                    </Label>
                    <Input
                      id="wiz-fl-dep"
                      type="date"
                      required
                      min={todayNpt}
                      max={maxDateNpt}
                      value={startDate}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      className="h-11 rounded-xl tabular-nums"
                    />
                  </div>

                  {flightTripType === "return" ? (
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="wiz-fl-ret"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Return date (optional)
                      </Label>
                      <Input
                        id="wiz-fl-ret"
                        type="date"
                        min={minEndDate}
                        max={maxDateNpt}
                        value={flightReturnDate}
                        onChange={(e) => setFlightReturnDate(e.target.value)}
                        className="h-11 rounded-xl tabular-nums"
                      />
                    </div>
                  ) : null}

                  {dateError && tab === "flight" ? (
                    <p role="alert" className="text-xs font-medium text-destructive sm:col-span-2">
                      {dateError}
                    </p>
                  ) : null}

                  <div className="grid grid-cols-3 gap-3 sm:col-span-2">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="wiz-fl-adults"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Adults
                      </Label>
                      <LiveInput
                        id="wiz-fl-adults"
                        schema={bookingFieldSchemas.adults}
                        type="number"
                        min={1}
                        max={20}
                        value={flightAdults}
                        onChange={(e) => setFlightAdults(Number(e.target.value))}
                        className="h-11 rounded-xl tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="wiz-fl-children"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Children (2–11)
                      </Label>
                      <LiveInput
                        id="wiz-fl-children"
                        schema={bookingFieldSchemas.children}
                        type="number"
                        min={0}
                        max={20}
                        value={flightChildren}
                        onChange={(e) => setFlightChildren(Number(e.target.value))}
                        className="h-11 rounded-xl tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="wiz-fl-infants"
                        className="text-[13px] font-medium text-foreground/90"
                      >
                        Infants (&lt;2)
                      </Label>
                      <LiveInput
                        id="wiz-fl-infants"
                        schema={bookingFieldSchemas.infants}
                        type="number"
                        min={0}
                        max={10}
                        value={flightInfants}
                        onChange={(e) => setFlightInfants(Number(e.target.value))}
                        className="h-11 rounded-xl tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label
                      htmlFor="wiz-fl-airline"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Preferred airline (optional)
                    </Label>
                    <Input
                      id="wiz-fl-airline"
                      placeholder="e.g. Qatar Airways, Singapore Airlines, Buddha Air"
                      value={flightPreferredAirline}
                      onChange={(e) => setFlightPreferredAirline(e.target.value)}
                      className="h-11 rounded-xl"
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 6. ENQUIRY ONLY: Custom Trip Builder */}
            <TabsContent value="custom" className="mt-0 space-y-5">
              <Card className="rounded-2xl border-border/80 shadow-xs">
                <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
                  <div className="flex items-center gap-2.5 sm:col-span-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                      1
                    </span>
                    <div>
                      <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground">
                        Custom trip builder
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Tailored multi-day overland routes and permit regions quoted individually.
                      </p>
                    </div>
                  </div>

                  <LocationSelect
                    id="custom-start"
                    label="Starting location"
                    options={NEPAL_LOCATION_PRESETS}
                    value={customStartLocation}
                    onChange={setCustomStartLocation}
                    required={tab === "custom"}
                    placeholder="Enter custom starting hotel, village, or street address"
                    customInputLabel="Custom starting address"
                  />

                  <LocationSelect
                    id="custom-dropoff"
                    label="Ending / drop-off location"
                    options={NEPAL_LOCATION_PRESETS}
                    value={customDropoffLocation}
                    onChange={setCustomDropoffLocation}
                    allowEmptyLabel="Same as starting location"
                    placeholder="Enter custom drop-off hotel, village, or street address"
                    customInputLabel="Custom drop-off address"
                  />

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="custom-days"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Approximate days
                    </Label>
                    <LiveInput
                      id="custom-days"
                      schema={bookingFieldSchemas.tripDays}
                      type="number"
                      min={1}
                      max={60}
                      required={tab === "custom"}
                      value={customDays}
                      onChange={(e) => setCustomDays(Number(e.target.value))}
                      className="h-11 rounded-xl tabular-nums"
                    />
                  </div>

                  {passengersBlock}

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label
                      htmlFor="custom-date"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Preferred start date (NPT)
                    </Label>
                    <Input
                      id="custom-date"
                      type="date"
                      required
                      min={todayNpt}
                      max={maxDateNpt}
                      aria-invalid={Boolean(dateError)}
                      value={startDate}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      className="h-11 rounded-xl tabular-nums"
                    />
                    {dateError && tab === "custom" ? (
                      <p role="alert" className="text-xs font-medium text-destructive">
                        {dateError}
                      </p>
                    ) : null}
                  </div>
                  {/* Multi-destination stops */}
                  <div className="space-y-3 rounded-xl border border-border/80 bg-secondary/25 p-4 sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-semibold text-foreground">
                          Destinations / Stops ({customDestinations.length})
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Add as many stops as you want in order. Pick a preset or enter any custom
                          place.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={customDestinations.length >= 15}
                        onClick={addCustomDestination}
                        className="h-8 gap-1 rounded-lg bg-card text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add destination
                      </Button>
                    </div>

                    <div className="space-y-3">
                      {customDestinations.map((dest, idx) => (
                        <div
                          key={dest.id}
                          className="flex items-start gap-2 rounded-xl border border-border/70 bg-card p-3"
                        >
                          <span className="mt-7 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <LocationSelect
                              id={`custom-dest-${dest.id}`}
                              label={`Destination ${idx + 1}`}
                              options={NEPAL_LOCATION_PRESETS}
                              value={dest.value}
                              onChange={(val) => updateCustomDestination(dest.id, val)}
                              required={tab === "custom"}
                              placeholder="e.g. Upper Mustang, Muktinath, Chitwan Safari Lodge..."
                              customInputLabel={`Custom destination ${idx + 1}`}
                            />
                          </div>
                          {customDestinations.length > 1 ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeCustomDestination(dest.id)}
                              aria-label={`Remove destination ${idx + 1}`}
                              className="mt-6 h-9 w-9 shrink-0 p-0 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label
                      htmlFor="custom-places"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Extra itinerary notes / activities (optional)
                    </Label>
                    <Input
                      id="custom-places"
                      placeholder="e.g. Sunrise at Sarangkot, permit needed for Upper Mustang, 2 nights in Chitwan..."
                      value={customPlaces}
                      onChange={(e) => setCustomPlaces(e.target.value)}
                      className="h-11 rounded-xl"
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Step 2: Shared traveler contact details */}
            <Card className="rounded-2xl border-border/80 shadow-xs">
              <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
                <div className="flex items-center gap-2.5 sm:col-span-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                    2
                  </span>
                  <div>
                    <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground">
                      Traveller &amp; contact details
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {isDirectPayMode
                        ? "Confirmation and AUD Stripe receipt will be emailed after checkout."
                        : "No account or card required — our team will review your enquiry and follow up."}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cust-name" className="text-[13px] font-medium text-foreground/90">
                    Full name
                  </Label>
                  <LiveInput
                    id="cust-name"
                    schema={bookingFieldSchemas.customerName}
                    required
                    placeholder="Alex Sharma"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="h-11 rounded-xl"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="cust-email"
                    className="text-[13px] font-medium text-foreground/90"
                  >
                    Email address
                  </Label>
                  <LiveInput
                    id="cust-email"
                    schema={bookingFieldSchemas.customerEmail}
                    type="email"
                    required
                    placeholder="alex@example.com"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="h-11 rounded-xl"
                  />
                </div>

                {showGuestOrAccountChoice ? (
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="cust-email-confirm"
                      className="text-[13px] font-medium text-foreground/90"
                    >
                      Confirm email address
                    </Label>
                    <LiveInput
                      id="cust-email-confirm"
                      schema={matchingEmailSchema(customerEmail)}
                      type="email"
                      required
                      autoComplete="off"
                      placeholder="Type your email again"
                      value={confirmEmail}
                      onChange={(e) => setConfirmEmail(e.target.value)}
                      className="h-11 rounded-xl"
                    />
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <Label
                    htmlFor="cust-phone"
                    className="text-[13px] font-medium text-foreground/90"
                  >
                    Phone / WhatsApp
                  </Label>
                  <LiveInput
                    id="cust-phone"
                    schema={bookingFieldSchemas.customerPhone}
                    type="tel"
                    required
                    placeholder="+61 400 000 000"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="h-11 rounded-xl tabular-nums"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label
                    htmlFor="cust-notes"
                    className="text-[13px] font-medium text-foreground/90"
                  >
                    Trip notes (optional)
                  </Label>
                  <Input
                    id="cust-notes"
                    placeholder="Child seat, booking for family in Nepal, pickup gate details..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="h-11 rounded-xl"
                  />
                </div>
              </CardContent>
            </Card>

            {restoredNotice && currentUser && isDirectPayMode ? (
              <div
                role="status"
                className="rounded-xl border border-primary/30 bg-primary/8 px-4 py-3 text-sm text-foreground"
              >
                Welcome back, <strong>{currentUser.name || currentUser.email}</strong>! Your trip
                details have been restored — click below to proceed to Stripe Checkout.
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              >
                {error}
              </div>
            ) : null}

            {showGuestOrAccountChoice ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h3 className="text-[15px] font-semibold text-foreground">Continue as guest</h3>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Pay now, no account needed. We&apos;ll email your booking link to{" "}
                    <strong className="break-all font-medium text-foreground">
                      {customerEmail.trim() || "the email above"}
                    </strong>
                    .
                  </p>
                  <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                    <li className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      Quickest way to book
                    </li>
                    <li className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      View or cancel from the emailed link
                    </li>
                  </ul>
                  <div className="mt-auto pt-5">
                    <Button
                      type="submit"
                      size="lg"
                      className="h-12 w-full rounded-xl text-[15px] font-semibold shadow-sm"
                      disabled={isPending || Boolean(dateError) || isPreviewLoading}
                    >
                      <Lock className="h-4 w-4" aria-hidden="true" />
                      {submitButtonLabel}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm">
                  <div className="flex items-center gap-2">
                    <UserRound className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h3 className="text-[15px] font-semibold text-foreground">
                      Sign in or create account
                    </h3>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Your trip details are saved and you&apos;ll come straight back here.
                  </p>
                  <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                    <li className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      All your bookings in one place
                    </li>
                    <li className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      Faster checkout next time
                    </li>
                    <li className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      Manage or cancel without searching your email
                    </li>
                  </ul>
                  <p className="mt-3 text-xs text-muted-foreground">
                    New accounts confirm their email first.
                  </p>
                  <div className="mt-auto pt-5">
                    <Button
                      type="button"
                      size="lg"
                      onClick={saveDraftAndRedirectToAuth}
                      className="h-12 w-full rounded-xl text-[15px] font-semibold shadow-sm"
                      disabled={isPending}
                    >
                      <UserRound className="h-4 w-4" aria-hidden="true" />
                      Sign in or create account
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
            <Button
              type="submit"
              size="lg"
              className="h-12 w-full rounded-xl text-[15px] font-semibold shadow-sm"
              disabled={isPending || Boolean(dateError) || (isDirectPayMode && isPreviewLoading)}
            >
              {isDirectPayMode ? (
                <Lock className="h-4 w-4" aria-hidden="true" />
              ) : tab === "flight" ? (
                <Plane className="h-4 w-4" aria-hidden="true" />
              ) : (
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
              )}
              {submitButtonLabel}
            </Button>
            )}

            {!isDirectPayMode ? (
              <p className="text-center text-xs text-muted-foreground">
                Free enquiry — no card required. Our team will review your route and follow up
                directly.
              </p>
            ) : null}
          </form>
        </Tabs>
      </div>

      {/* Translucent sticky summary sidebar */}
      <aside className="min-w-0 lg:col-span-4">
        <Card className="sticky top-24 rounded-2xl border-border/80 bg-card/90 shadow-sm backdrop-blur-xl">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground">
                {isDirectPayMode ? "Price Summary" : "Enquiry Summary"}
              </h2>
              <Badge variant={isDirectPayMode ? "outline" : "secondary"}>
                {isDirectPayMode ? "AUD · Direct Pay" : "Enquiry Only"}
              </Badge>
            </div>

            {routeSummary ? (
              <div className="rounded-xl bg-secondary/60 p-3.5 text-xs">
                <div className="flex items-center gap-2 font-medium text-foreground">
                  <span className="truncate">{routeSummary.from}</span>
                  {routeSummary.roundTrip ? (
                    <ArrowLeftRight
                      className="h-3.5 w-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  ) : (
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{routeSummary.to}</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {routeSummary.meta} · {routeSummary.roundTrip ? "Round-Trip" : "One-Way"} ·{" "}
                  <span className="tabular-nums">{passengers}</span>{" "}
                  {passengers === 1 ? "passenger" : "passengers"}
                </p>
              </div>
            ) : null}

            <Separator />

            {/* Enquiry-mode summary (never shows price or "No fixed transfer rate" errors) */}
            {!isDirectPayMode && tab !== "rental" ? (
              <div className="space-y-2 text-sm text-muted-foreground">
                {tab === "flight" ? (
                  <p>
                    Airplane tickets are booked through our travel desk. Submit your route and dates
                    and our team will follow up with available fares.
                  </p>
                ) : tab === "custom" ? (
                  <p>
                    Custom trips and permit-restricted routes are quoted individually in AUD after
                    we review your itinerary and custom addresses.
                  </p>
                ) : isOversizedGroup ? (
                  <p>{capacityIssue.message}</p>
                ) : tab === "city_transfer" && cityTripType === "round_trip" ? (
                  <p>
                    Round-trip city transfers are quoted individually based on your return schedule
                    and waiting time. Submit an enquiry and we&apos;ll send a clear AUD quote.
                  </p>
                ) : (
                  <p>
                    This route and vehicle selection is quoted directly by our Kathmandu dispatch
                    team. Submit an enquiry and we&apos;ll reply promptly with your AUD quote.
                  </p>
                )}
                <p className="font-medium text-foreground">No online payment is charged today.</p>
              </div>
            ) : preview?.ok ? (
              <div className="space-y-3 text-sm">
                {tab === "rental" ? (
                  <p className="rounded-xl bg-secondary/70 px-3 py-2 text-xs text-muted-foreground">
                    {effectiveDriverOption === "self_drive"
                      ? "Indicative estimate only — not charged today. Our team confirms self-drive eligibility & vehicle availability and follows up with your final quote."
                      : "Indicative estimate only — not charged today. Our team confirms vehicle & driver availability and follows up with your final quote."}
                  </p>
                ) : null}

                {preview.snapshot.lines.map((line, i) => (
                  <div key={i} className="flex justify-between gap-3">
                    <span className="text-muted-foreground">
                      {line.label}
                      {line.quantity > 1 ? ` × ${line.quantity}` : ""}
                    </span>
                    <span className="shrink-0 font-medium text-foreground tabular-nums">
                      {formatAud(line.totalCents)}
                    </span>
                  </div>
                ))}

                {preview.snapshot.adjustments.map((adj, i) => (
                  <div key={i} className="flex justify-between gap-3 text-xs">
                    <span className="text-muted-foreground">{adj.label}</span>
                    <span className="font-medium text-foreground tabular-nums">
                      {adj.amountCents >= 0 ? "+" : ""}
                      {formatAud(adj.amountCents)}
                    </span>
                  </div>
                ))}

                <Separator />

                <div className="flex items-baseline justify-between">
                  <span className="font-semibold text-foreground">
                    {tab === "rental" ? "Estimated Total" : "Fixed Total"}
                  </span>
                  <span className="text-xl font-bold tracking-[-0.02em] text-foreground tabular-nums">
                    {formatAud(preview.snapshot.totalCents)}
                  </span>
                </div>

                {isDirectPayMode && preview.paymentMode === "deposit" ? (
                  <div className="rounded-xl bg-secondary/70 p-3 text-xs">
                    <div className="flex justify-between font-semibold text-foreground">
                      <span>Deposit due now</span>
                      <span className="tabular-nums">{formatAud(preview.amountDueNowCents)}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      Remaining balance payable later via secure link.
                    </p>
                  </div>
                ) : null}
              </div>
            ) : preview && !preview.ok && !preview.requiresEnquiry ? (
              <p className="text-sm text-destructive">{preview.error}</p>
            ) : (
              <div className="space-y-2 py-1" aria-live="polite">
                <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
                <p className="pt-1 text-xs text-muted-foreground">Checking AUD rate...</p>
              </div>
            )}

            {isDirectPayMode ? (
              <CouponField
                value={couponInput}
                onValueChange={(value) => {
                  setCouponInput(value);
                  // Editing the text drops the last checked code, and its error with it.
                  setCouponCode(null);
                }}
                applied={appliedCoupon}
                error={(preview?.ok && preview.couponError) || null}
                isChecking={Boolean(couponCode) && isPreviewLoading}
                disabled={isPending}
                onApply={() => {
                  setError(null);
                  setCouponCode(couponInput.trim());
                }}
                onRemove={() => {
                  setCouponInput("");
                  setCouponCode(null);
                }}
              />
            ) : null}

            <Separator />

            {isDirectPayMode ? (
              <ul className="space-y-2 text-xs text-muted-foreground">
                <li className="flex items-start gap-2">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>Your secure Stripe checkout stays open for {holdMinutes} minutes.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    Free cancellation up to {freeCancellationHours} hours before pickup (NPT).
                  </span>
                </li>
              </ul>
            ) : (
              <ul className="space-y-2 text-xs text-muted-foreground">
                <li className="flex items-start gap-2">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>No card or upfront payment required to submit your enquiry.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>Our Kathmandu team reviews availability and follows up directly.</span>
                </li>
              </ul>
            )}
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}

type PhotoSelectOption = {
  value: string;
  title: string;
  imageUrl: string;
  meta: ReactNode;
  price: string;
  priceNote: string;
};

function PhotoThumb({ src, className }: { src: string; className?: string }) {
  return (
    <span className={cn("relative shrink-0 overflow-hidden rounded-lg bg-muted", className)}>
      <Image
        src={src}
        alt=""
        fill
        unoptimized={src.endsWith(".svg")}
        sizes="96px"
        className="object-cover"
      />
    </span>
  );
}

/** `title` lets Radix wrap the name in Select.Value / Select.ItemText. */
function PhotoOptionBody({ option, title }: { option: PhotoSelectOption; title: ReactNode }) {
  return (
    <span className="min-w-0 flex-1 space-y-0.5">
      <span className="block text-sm font-semibold leading-snug text-foreground">{title}</span>
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
        {option.meta}
      </span>
    </span>
  );
}

function PhotoOptionPrice({ option }: { option: PhotoSelectOption }) {
  return (
    <span className="shrink-0 text-right text-sm font-semibold text-foreground tabular-nums">
      <span className="block text-[11px] font-normal text-muted-foreground">Starting from</span>
      {option.price}
      <span className="block text-[11px] font-normal text-muted-foreground">
        {option.priceNote}
      </span>
    </span>
  );
}

/** Popover select whose trigger and options show a photo, details and price for each choice. */
function PhotoSelect({
  id,
  label,
  options,
  value,
  onChange,
  emptyLabel,
}: {
  id: string;
  label: string;
  options: PhotoSelectOption[];
  value: string;
  onChange: (value: string) => void;
  emptyLabel: string;
}) {
  const selected = options.find((o) => o.value === value) ?? options[0];

  return (
    <div className="space-y-1.5 sm:col-span-2">
      <Label htmlFor={id} className="text-[13px] font-medium text-foreground/90">
        {label}
      </Label>
      <SelectPrimitive.Root value={selected?.value} onValueChange={onChange}>
        <SelectPrimitive.Trigger
          id={id}
          disabled={!selected}
          className="flex w-full items-center gap-2.5 rounded-xl border border-input bg-background p-2 pr-3.5 text-left transition-colors hover:border-foreground/25 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60 data-[state=open]:border-primary sm:gap-3"
        >
          {selected ? (
            <>
              <PhotoThumb src={selected.imageUrl} className="h-11 w-16 sm:h-12 sm:w-[72px]" />
              <PhotoOptionBody
                option={selected}
                title={<SelectPrimitive.Value>{selected.title}</SelectPrimitive.Value>}
              />
              <PhotoOptionPrice option={selected} />
            </>
          ) : (
            <span className="flex-1 px-1.5 py-3 text-sm text-muted-foreground">{emptyLabel}</span>
          )}
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            collisionPadding={12}
            className="z-50 max-h-[min(440px,var(--radix-select-content-available-height))] w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-[0_18px_48px_rgb(11,21,38,0.16)]"
          >
            <SelectPrimitive.ScrollUpButton className="flex h-6 items-center justify-center text-muted-foreground">
              <ChevronDown className="h-4 w-4 rotate-180" aria-hidden="true" />
            </SelectPrimitive.ScrollUpButton>
            <SelectPrimitive.Viewport className="p-1.5">
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  textValue={option.title}
                  className="relative flex cursor-pointer select-none items-center gap-2.5 rounded-lg p-2 pr-8 outline-none transition-colors data-[highlighted]:bg-muted data-[state=checked]:bg-primary/[0.07] sm:gap-3 sm:pr-9"
                >
                  <PhotoThumb src={option.imageUrl} className="h-12 w-[68px] sm:h-14 sm:w-[88px]" />
                  <PhotoOptionBody
                    option={option}
                    title={<SelectPrimitive.ItemText>{option.title}</SelectPrimitive.ItemText>}
                  />
                  <PhotoOptionPrice option={option} />
                  <SelectPrimitive.ItemIndicator className="absolute right-2.5 top-1/2 -translate-y-1/2 text-primary">
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
            <SelectPrimitive.ScrollDownButton className="flex h-6 items-center justify-center text-muted-foreground">
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </SelectPrimitive.ScrollDownButton>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </div>
  );
}

function VehiclePicker({
  vehicles,
  value,
  onChange,
}: {
  vehicles: WizardVehicle[];
  value: string;
  onChange: (slug: string) => void;
}) {
  const options = vehicles.map(
    (v): PhotoSelectOption => ({
      value: v.slug,
      title: v.name,
      imageUrl: v.imageUrl,
      meta: (
        <>
          <span className="w-full sm:w-auto">{VEHICLE_CATEGORY_LABELS[v.category]}</span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3 w-3" aria-hidden="true" />
            Up to {v.seatsMax}
          </span>
          <span className="inline-flex items-center gap-1">
            <Briefcase className="h-3 w-3" aria-hidden="true" />
            {v.bags} bags
          </span>
          <span
            className={cn(
              "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
              v.driverMode === "with_driver"
                ? "border-sky-200 bg-sky-50 text-sky-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800",
            )}
          >
            {VEHICLE_DRIVER_MODE_LABELS[v.driverMode]}
          </span>
        </>
      ),
      price: formatAud(v.dailyPriceCents),
      priceNote: "per day",
    }),
  );

  return (
    <PhotoSelect
      id="rental-vehicle"
      label="Vehicle"
      options={options}
      value={value}
      onChange={onChange}
      emptyLabel="No vehicles available"
    />
  );
}

function TourPicker({
  tours,
  value,
  onChange,
}: {
  tours: WizardTour[];
  value: string;
  onChange: (slug: string) => void;
}) {
  const options = tours.map(
    (t): PhotoSelectOption => ({
      value: t.slug,
      title: t.title,
      imageUrl: t.imageUrl,
      meta: (
        <>
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3 w-3" aria-hidden="true" />
            {t.durationDays} days
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3 w-3" aria-hidden="true" />
            Up to {t.maxPassengers} guests
          </span>
        </>
      ),
      price: formatAud(t.basePriceCents),
      priceNote: "per group",
    }),
  );

  return (
    <PhotoSelect
      id="tour-select"
      label="Multi-day tour package"
      options={options}
      value={value}
      onChange={onChange}
      emptyLabel="No tour packages available"
    />
  );
}
