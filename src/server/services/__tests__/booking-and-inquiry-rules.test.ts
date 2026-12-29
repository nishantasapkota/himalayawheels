import { describe, expect, it } from "vitest";
import {
  NEPAL_LOCATION_PRESETS,
  resolveLocationSelectState,
} from "@/components/forms/location-select";
import {
  CUSTOM_ADDRESS_OPTION,
  defaultDriverOptionForVehicle,
  isDriverOptionAllowedForVehicle,
  vehicleAllowsDriver,
  vehicleAllowsSelfDrive,
} from "@/lib/constants";
import { toNepalDateString } from "@/lib/nepal-time";
import {
  adminInquiryFilterSchema,
  adminInquiryNotesSchema,
  adminInquiryStatusSchema,
  adminVehicleInputSchema,
} from "@/server/validators/admin";
import { vehicleFilterSchema } from "@/server/validators/catalog";
import {
  checkoutBookingInputSchema,
  customTripQuoteInputSchema,
  pricePreviewInputSchema,
} from "@/server/validators/booking";
import {
  flightInquirySchema,
  transferInquirySchema,
  vehicleRentalInquirySchema,
} from "@/server/validators/inquiry";
import { NoFixedRateError } from "@/server/services/pricing.service";

function futureDate(daysAhead: number): string {
  return toNepalDateString(new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000));
}

const baseContact = {
  customerName: "Aarav Sharma",
  customerEmail: "aarav@example.com",
  customerPhone: "+61 412 345 678",
};

describe("booking & inquiry rules", () => {
  it("rejects vehicle rentals from direct Stripe checkout schema", () => {
    const res = checkoutBookingInputSchema.safeParse({
      serviceType: "rental",
      vehicleSlug: "mountain-4wd-utility",
      pickupLocation: "Thamel, Kathmandu",
      dropoffLocation: "Pokhara Lakeside",
      startDate: futureDate(5),
      startTime: "09:00",
      endDate: futureDate(8),
      endTime: "17:00",
      passengers: 3,
      drivingArea: "outside_valley",
      transmissionPreference: "any",
      ...baseContact,
    });

    expect(res.success).toBe(false);
  });

  it("accepts all 5 fixed-price direct-checkout services", () => {
    const startDate = futureDate(5);

    for (const transferDirection of ["arrival", "departure", "round_trip"] as const) {
      const airportRes = checkoutBookingInputSchema.safeParse({
        serviceType: "airport_transfer",
        transferDirection,
        airportSlug: "ktm-airport",
        destinationSlug: "thamel-kathmandu",
        vehicleCategory: "sedan_suv",
        hotelAddress: "Hotel Yak & Yeti, Durbar Marg, Kathmandu",
        startDate,
        startTime: "10:00",
        passengers: 2,
        luggageCount: 2,
        ...baseContact,
      });
      expect(airportRes.success).toBe(true);
    }

    const cityRes = checkoutBookingInputSchema.safeParse({
      serviceType: "city_transfer",
      routeSlug: "kathmandu-pokhara",
      vehicleCategory: "jeep_4wd",
      pickupLocation: "House 14, Lazimpat Ward 2, Kathmandu",
      dropoffLocation: "Custom Villa near Fewa Lake, Pokhara",
      startDate,
      startTime: "08:00",
      passengers: 4,
      luggageCount: 4,
      ...baseContact,
    });
    expect(cityRes.success).toBe(true);

    const tourRes = checkoutBookingInputSchema.safeParse({
      serviceType: "tour",
      tourSlug: "pokhara-annapurna-foothills-5-day",
      startDate,
      startTime: "08:00",
      pickupLocation: "Custom Homestay, Patan Durbar Square",
      passengers: 3,
      ...baseContact,
    });
    expect(tourRes.success).toBe(true);
  });

  it("accepts city_transfer in price preview schema", () => {
    const res = pricePreviewInputSchema.safeParse({
      serviceType: "city_transfer",
      routeSlug: "kathmandu-valley-point-to-point",
      vehicleCategory: "sedan_suv",
      startDate: futureDate(4),
      startTime: "10:00",
    });
    expect(res.success).toBe(true);
  });

  it("validates vehicle rental enquiries with custom addresses and rejects the custom sentinel", () => {
    const valid = vehicleRentalInquirySchema.safeParse({
      vehicleSlug: "mountain-4wd-utility",
      pickupLocation: "House 22, Jhamsikhel Road, Lalitpur",
      dropoffLocation: "Lakeside Street 17, Pokhara",
      startDate: futureDate(6),
      startTime: "09:00",
      endDate: futureDate(10),
      endTime: "17:00",
      passengers: 4,
      drivingArea: "outside_valley",
      transmissionPreference: "manual",
      ...baseContact,
      notes: "Need roof rack for trekking bags",
    });
    expect(valid.success).toBe(true);

    const sentinelRejected = vehicleRentalInquirySchema.safeParse({
      vehicleSlug: "mountain-4wd-utility",
      pickupLocation: CUSTOM_ADDRESS_OPTION,
      dropoffLocation: "Pokhara",
      startDate: futureDate(6),
      startTime: "09:00",
      endDate: futureDate(10),
      endTime: "17:00",
      passengers: 2,
      ...baseContact,
    });
    expect(sentinelRejected.success).toBe(false);

    const badDates = vehicleRentalInquirySchema.safeParse({
      vehicleSlug: "mountain-4wd-utility",
      pickupLocation: "Thamel",
      dropoffLocation: "Pokhara",
      startDate: futureDate(10),
      startTime: "09:00",
      endDate: futureDate(8),
      endTime: "17:00",
      passengers: 2,
      ...baseContact,
    });
    expect(badDates.success).toBe(false);
  });

  it("accepts custom start & dropoff addresses in custom trip builder and rejects sentinel", () => {
    const valid = customTripQuoteInputSchema.safeParse({
      startLocation: "Private Residence, Budhanilkantha Ward 4, Kathmandu",
      dropoffLocation: "Custom Resort, Sauraha Riverbank, Chitwan",
      startDate: futureDate(14),
      placesToVisit: "Bandipur, Pokhara, Ghandruk, Chitwan",
      days: 7,
      passengers: 5,
      ...baseContact,
    });
    expect(valid.success).toBe(true);

    const sentinelRejected = customTripQuoteInputSchema.safeParse({
      startLocation: CUSTOM_ADDRESS_OPTION,
      startDate: futureDate(14),
      placesToVisit: "Pokhara and Mustang",
      days: 6,
      passengers: 2,
      ...baseContact,
    });
    expect(sentinelRejected.success).toBe(false);
  });

  it("accepts custom airports/cities in flight inquiry and rejects sentinel", () => {
    const valid = flightInquirySchema.safeParse({
      tripType: "return",
      from: "Perth (PER)",
      to: "Pokhara (PKR)",
      departureDate: futureDate(20),
      returnDate: futureDate(34),
      adults: 2,
      children: 1,
      infants: 0,
      cabinClass: "economy",
      name: "Aarav Sharma",
      email: "aarav@example.com",
      phone: "+61 412 345 678",
    });
    expect(valid.success).toBe(true);

    const sentinelRejected = flightInquirySchema.safeParse({
      tripType: "one_way",
      from: CUSTOM_ADDRESS_OPTION,
      to: "Kathmandu (KTM)",
      departureDate: futureDate(20),
      adults: 1,
      name: "Aarav Sharma",
      email: "aarav@example.com",
      phone: "+61 412 345 678",
    });
    expect(sentinelRejected.success).toBe(false);
  });

  it("validates admin inquiry filters, status updates with notes, and standalone notes", () => {
    expect(
      adminInquiryFilterSchema.safeParse({
        status: "new",
        type: "vehicle_rental",
        q: "4WD",
      }).success,
    ).toBe(true);

    expect(
      adminInquiryStatusSchema.safeParse({
        inquiryId: "11111111-1111-4111-8111-111111111111",
        status: "in_progress",
        adminNotes: "Called customer on WhatsApp; checking Scorpio availability.",
      }).success,
    ).toBe(true);

    expect(
      adminInquiryNotesSchema.safeParse({
        inquiryId: "11111111-1111-4111-8111-111111111111",
        adminNotes: "Sent AUD 1,250 quote by email.",
      }).success,
    ).toBe(true);
  });

  it("validates airport transfer & round-trip/custom city transfer enquiries and rejects sentinel or invalid dates", () => {
    const airportArrival = transferInquirySchema.safeParse({
      transferKind: "airport_transfer",
      tripType: "arrival",
      fromLocation: "Pokhara International Airport (PKR)",
      toLocation: "Custom Lakeside Villa",
      hotelAddress: "Villa Fewa, Street 18, Pokhara",
      vehicleCategory: "bus",
      startDate: futureDate(6),
      startTime: "14:30",
      passengers: 12,
      luggageCount: 14,
      flightNumber: "YT 671",
      trackFlight: true,
      reason: "Custom airport or destination area",
      ...baseContact,
    });
    expect(airportArrival.success).toBe(true);

    const airportDeparture = transferInquirySchema.safeParse({
      transferKind: "airport_transfer",
      tripType: "departure",
      fromLocation: "Dhulikhel",
      toLocation: "Tribhuvan International Airport (KTM)",
      hotelAddress: "Dwarika's Resort, Dhulikhel",
      vehicleCategory: "luxury",
      startDate: futureDate(7),
      startTime: "07:00",
      passengers: 2,
      luggageCount: 3,
      ...baseContact,
    });
    expect(airportDeparture.success).toBe(true);

    const cityRoundTrip = transferInquirySchema.safeParse({
      transferKind: "city_transfer",
      tripType: "round_trip",
      fromLocation: "Thamel, Kathmandu",
      toLocation: "Pokhara Lakeside",
      vehicleCategory: "jeep_4wd",
      startDate: futureDate(8),
      startTime: "08:00",
      returnDate: futureDate(11),
      returnTime: "10:00",
      passengers: 4,
      luggageCount: 4,
      reason: "Round-trip city transfer",
      ...baseContact,
    });
    expect(cityRoundTrip.success).toBe(true);

    const sentinelRejected = transferInquirySchema.safeParse({
      transferKind: "city_transfer",
      tripType: "one_way",
      fromLocation: CUSTOM_ADDRESS_OPTION,
      toLocation: "Bandipur",
      vehicleCategory: "sedan_suv",
      startDate: futureDate(8),
      startTime: "08:00",
      passengers: 2,
      ...baseContact,
    });
    expect(sentinelRejected.success).toBe(false);

    const badReturnDate = transferInquirySchema.safeParse({
      transferKind: "city_transfer",
      tripType: "round_trip",
      fromLocation: "Kathmandu",
      toLocation: "Pokhara",
      vehicleCategory: "sedan_suv",
      startDate: futureDate(10),
      startTime: "08:00",
      returnDate: futureDate(8),
      passengers: 2,
      ...baseContact,
    });
    expect(badReturnDate.success).toBe(false);

    const err = new NoFixedRateError();
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe("NoFixedRateError");

    const sameDayBadReturnTime = transferInquirySchema.safeParse({
      transferKind: "city_transfer",
      tripType: "round_trip",
      fromLocation: "Kathmandu",
      toLocation: "Nagarkot",
      vehicleCategory: "sedan_suv",
      startDate: futureDate(10),
      startTime: "14:00",
      returnDate: futureDate(10),
      returnTime: "10:00",
      passengers: 2,
      ...baseContact,
    });
    expect(sameDayBadReturnTime.success).toBe(false);
  });

  it("activates custom text entry in LocationSelect when parent clears value to empty (custom city route) or options are empty", () => {
    // Switching City Transfer from a preset route to "Other — Custom route" clears value to ""
    // while explicitCustom is still false: custom input MUST open and match selectValue === "__custom__".
    const clearedToCustom = resolveLocationSelectState({
      options: NEPAL_LOCATION_PRESETS,
      value: "",
      explicitCustom: false,
    });
    expect(clearedToCustom.isCustomActive).toBe(true);
    expect(clearedToCustom.selectValue).toBe(CUSTOM_ADDRESS_OPTION);

    // When allowEmptyLabel is set (e.g. "Same as starting location"), empty value stays in empty preset mode.
    const optionalEmpty = resolveLocationSelectState({
      options: NEPAL_LOCATION_PRESETS,
      value: "",
      allowEmptyLabel: "Same as starting location",
      explicitCustom: false,
    });
    expect(optionalEmpty.isCustomActive).toBe(false);
    expect(optionalEmpty.selectValue).toBe("");

    // When options list is empty, custom entry activates automatically.
    const noOptions = resolveLocationSelectState({
      options: [],
      value: "",
      explicitCustom: false,
    });
    expect(noOptions.isCustomActive).toBe(true);
    expect(noOptions.selectValue).toBe(CUSTOM_ADDRESS_OPTION);

    // Selecting a known preset exits custom mode even if explicitCustom was previously true.
    const backToPreset = resolveLocationSelectState({
      options: NEPAL_LOCATION_PRESETS,
      value: "Thamel, Kathmandu",
      explicitCustom: true,
    });
    expect(backToPreset.isCustomActive).toBe(false);
    expect(backToPreset.selectValue).toBe("Thamel, Kathmandu");
  });

  it("supports driverMode (with_driver, self_drive, both) on admin vehicles, catalog filters, and rental inquiries", () => {
    const baseVehicle = {
      slug: "self-drive-jimny",
      name: "Suzuki Jimny 4WD",
      category: "jeep_4wd" as const,
      seatsMin: 1,
      seatsMax: 4,
      bags: 3,
      transmission: "automatic" as const,
      fuelType: "petrol" as const,
      dailyPriceAud: 110,
    };
    const defaultVeh = adminVehicleInputSchema.parse(baseVehicle);
    expect(defaultVeh.driverMode).toBe("with_driver");

    const selfDriveOnlyVeh = adminVehicleInputSchema.parse({
      ...baseVehicle,
      driverMode: "self_drive",
    });
    expect(selfDriveOnlyVeh.driverMode).toBe("self_drive");

    const bothVeh = adminVehicleInputSchema.parse({
      ...baseVehicle,
      driverMode: "both",
    });
    expect(bothVeh.driverMode).toBe("both");

    expect(
      adminVehicleInputSchema.safeParse({
        ...baseVehicle,
        driverMode: "chauffeur",
      }).success,
    ).toBe(false);

    // Helper rules across all 3 vehicle driver modes
    expect(vehicleAllowsDriver("with_driver")).toBe(true);
    expect(vehicleAllowsSelfDrive("with_driver")).toBe(false);
    expect(isDriverOptionAllowedForVehicle("with_driver", "with_driver")).toBe(true);
    expect(isDriverOptionAllowedForVehicle("with_driver", "self_drive")).toBe(false);
    expect(defaultDriverOptionForVehicle("with_driver")).toBe("with_driver");

    expect(vehicleAllowsDriver("self_drive")).toBe(false);
    expect(vehicleAllowsSelfDrive("self_drive")).toBe(true);
    expect(isDriverOptionAllowedForVehicle("self_drive", "with_driver")).toBe(false);
    expect(isDriverOptionAllowedForVehicle("self_drive", "self_drive")).toBe(true);
    expect(defaultDriverOptionForVehicle("self_drive")).toBe("self_drive");

    expect(vehicleAllowsDriver("both")).toBe(true);
    expect(vehicleAllowsSelfDrive("both")).toBe(true);
    expect(isDriverOptionAllowedForVehicle("both", "with_driver")).toBe(true);
    expect(isDriverOptionAllowedForVehicle("both", "self_drive")).toBe(true);
    expect(defaultDriverOptionForVehicle("both")).toBe("with_driver");

    // Catalog filter accepts driverMode and legacy selfDrive flag
    expect(vehicleFilterSchema.parse({ driverMode: "self_drive" }).driverMode).toBe("self_drive");
    expect(vehicleFilterSchema.parse({ driverMode: "with_driver" }).driverMode).toBe("with_driver");
    expect(vehicleFilterSchema.parse({ driverMode: "both" }).driverMode).toBe("both");
    expect(vehicleFilterSchema.parse({ driverMode: "" }).driverMode).toBeUndefined();
    expect(vehicleFilterSchema.parse({ selfDrive: "true" }).selfDrive).toBe(true);
    expect(vehicleFilterSchema.parse({ selfDrive: "" }).selfDrive).toBeUndefined();

    const rentalDefault = vehicleRentalInquirySchema.parse({
      vehicleSlug: "self-drive-jimny",
      pickupLocation: "Thamel, Kathmandu",
      dropoffLocation: "Thamel, Kathmandu",
      startDate: futureDate(6),
      startTime: "09:00",
      endDate: futureDate(8),
      endTime: "17:00",
      passengers: 2,
      drivingArea: "within_valley",
      transmissionPreference: "automatic",
      ...baseContact,
    });
    expect(rentalDefault.driverOption).toBe("with_driver");

    const rentalSelfDrive = vehicleRentalInquirySchema.parse({
      vehicleSlug: "self-drive-jimny",
      pickupLocation: "Thamel, Kathmandu",
      dropoffLocation: "Thamel, Kathmandu",
      startDate: futureDate(6),
      startTime: "09:00",
      endDate: futureDate(8),
      endTime: "17:00",
      passengers: 2,
      drivingArea: "within_valley",
      driverOption: "self_drive",
      transmissionPreference: "automatic",
      ...baseContact,
    });
    expect(rentalSelfDrive.driverOption).toBe("self_drive");

    const invalidDriverOpt = vehicleRentalInquirySchema.safeParse({
      vehicleSlug: "self-drive-jimny",
      pickupLocation: "Thamel, Kathmandu",
      dropoffLocation: "Thamel, Kathmandu",
      startDate: futureDate(6),
      startTime: "09:00",
      endDate: futureDate(8),
      endTime: "17:00",
      passengers: 2,
      driverOption: "chauffeur",
      ...baseContact,
    });
    expect(invalidDriverOpt.success).toBe(false);
  });
});
