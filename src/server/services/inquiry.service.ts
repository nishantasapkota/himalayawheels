import "server-only";
import { and, eq } from "drizzle-orm";
import {
  DRIVER_OPTION_LABELS,
  isDriverOptionAllowedForVehicle,
  VEHICLE_CATEGORY_LABELS,
} from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import { env } from "@/config/env";
import { db, schema } from "@/server/db";
import { getEmailProvider } from "@/server/integrations/email";
import { escapeHtml, singleLine } from "@/server/integrations/email/escape";
import {
  sendTransferInquiryNotifications,
  sendVehicleRentalInquiryNotifications,
} from "@/server/services/email.service";
import { quoteHotelStay } from "@/server/services/hotel-addon.service";
import { createAdminNotification } from "@/server/services/notification.service";
import {
  contactInquirySchema,
  flightInquirySchema,
  transferInquirySchema,
  vehicleRentalInquirySchema,
  type ContactInquiryInput,
  type FlightInquiryInput,
  type TransferInquiryInput,
  type VehicleRentalInquiryInput,
} from "@/server/validators/inquiry";

export async function createContactInquiry(
  rawInput: ContactInquiryInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = contactInquirySchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid message." };
  }
  const input = parsed.data;
  if (input.website && input.website.length > 0) {
    return { ok: false, error: "Unable to send message." };
  }

  await db.insert(schema.inquiry).values({
    type: "contact",
    name: input.name,
    email: input.email.toLowerCase(),
    phone: input.phone || null,
    message: input.message,
  });

  await Promise.all([
    getEmailProvider().send({
      to: env.ADMIN_NOTIFICATION_EMAIL,
      subject: `[Admin] Contact Message from ${singleLine(input.name)}`,
      text: `From: ${input.name} (${input.email}${input.phone ? `, ${input.phone}` : ""})\n\n${input.message}`,
      html: `<p><strong>From:</strong> ${escapeHtml(input.name)} (${escapeHtml(input.email)}${input.phone ? `, ${escapeHtml(input.phone)}` : ""})</p><p style="white-space:pre-wrap">${escapeHtml(input.message)}</p>`,
      replyTo: input.email,
    }),
    createAdminNotification({
      type: "inquiry_created",
      title: `New Contact Message — ${input.name}`,
      body: input.message.slice(0, 120),
      href: "/admin/inquiries?type=contact",
    }),
  ]);

  return { ok: true };
}

export async function createFlightInquiry(
  rawInput: FlightInquiryInput,
): Promise<{ ok: true; inquiryId: string } | { ok: false; error: string }> {
  const parsed = flightInquirySchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid flight inquiry." };
  }
  const input = parsed.data;
  if (input.website && input.website.length > 0) {
    return { ok: false, error: "Unable to submit inquiry." };
  }

  const summary = [
    `${input.tripType.replace("_", " ").toUpperCase()}: ${input.from} → ${input.to}`,
    `Departure: ${input.departureDate}${input.returnDate ? `, Return: ${input.returnDate}` : ""}`,
    `Passengers: ${input.adults} adults, ${input.children} children, ${input.infants} infants (${input.cabinClass})`,
    input.preferredAirline ? `Preferred airline: ${input.preferredAirline}` : null,
    input.notes ? `Notes: ${input.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const [created] = await db
    .insert(schema.inquiry)
    .values({
      type: "flight_inquiry",
      name: input.name,
      email: input.email.toLowerCase(),
      phone: input.phone,
      message: summary,
      metadata: {
        kind: "flight_inquiry",
        tripType: input.tripType,
        from: input.from,
        to: input.to,
        departureDate: input.departureDate,
        ...(input.returnDate ? { returnDate: input.returnDate } : {}),
        adults: input.adults,
        children: input.children,
        infants: input.infants,
        cabinClass: input.cabinClass,
        ...(input.preferredAirline ? { preferredAirline: input.preferredAirline } : {}),
      },
    })
    .returning({ id: schema.inquiry.id });

  const provider = getEmailProvider();
  await Promise.all([
    provider.send({
      to: input.email.toLowerCase(),
      subject: "Airplane Ticket Enquiry Received — Himalaya Wheels",
      text: `Hi ${input.name},\n\nThank you for your airplane ticket enquiry. Our travel team will review airline availability and fares and follow up with you shortly.\n\n${summary}\n`,
      html: `<p>Hi ${escapeHtml(input.name)},</p><p>Thank you for your airplane ticket enquiry. Our travel team will review airline availability and fares and follow up with you shortly.</p><pre>${escapeHtml(summary)}</pre>`,
    }),
    provider.send({
      to: env.ADMIN_NOTIFICATION_EMAIL,
      subject: singleLine(`[Admin] Flight Inquiry: ${input.from} → ${input.to} (${input.name})`),
      text: `Customer: ${input.name} (${input.email}, ${input.phone})\n\n${summary}`,
      html: `<p><strong>Customer:</strong> ${escapeHtml(input.name)} (${escapeHtml(input.email)}, ${escapeHtml(input.phone)})</p><pre>${escapeHtml(summary)}</pre>`,
    }),
    createAdminNotification({
      type: "inquiry_created",
      title: `New Airplane Ticket Enquiry — ${input.name}`,
      body: `${input.from} → ${input.to} (${input.departureDate})`,
      href: "/admin/inquiries?type=flight_inquiry",
    }),
  ]);

  return { ok: true, inquiryId: created.id };
}

export async function createVehicleRentalInquiry(
  rawInput: VehicleRentalInquiryInput,
): Promise<{ ok: true; inquiryId: string } | { ok: false; error: string }> {
  const parsed = vehicleRentalInquirySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid vehicle rental enquiry details.",
    };
  }
  const input = parsed.data;
  if (input.website && input.website.length > 0) {
    return { ok: false, error: "Unable to submit enquiry." };
  }

  const [vehicle] = await db
    .select({
      slug: schema.vehicle.slug,
      name: schema.vehicle.name,
      category: schema.vehicle.category,
      seatsMax: schema.vehicle.seatsMax,
      driverMode: schema.vehicle.driverMode,
    })
    .from(schema.vehicle)
    .where(and(eq(schema.vehicle.slug, input.vehicleSlug), eq(schema.vehicle.isActive, true)))
    .limit(1);

  if (vehicle && input.passengers > vehicle.seatsMax) {
    return {
      ok: false,
      error: `${vehicle.name} accommodates up to ${vehicle.seatsMax} passengers.`,
    };
  }

  if (vehicle && !isDriverOptionAllowedForVehicle(vehicle.driverMode, input.driverOption)) {
    return {
      ok: false,
      error:
        input.driverOption === "self_drive"
          ? `Self-drive is not available for ${vehicle.name}. Please choose with driver.`
          : `${vehicle.name} is available for self-drive only.`,
    };
  }

  if (!vehicle && input.driverOption === "self_drive") {
    return {
      ok: false,
      error: "Self-drive is only available for eligible vehicles.",
    };
  }

  const resolvedVehicleName = vehicle?.name ?? input.vehicleName ?? input.vehicleSlug;
  const driverLabel = DRIVER_OPTION_LABELS[input.driverOption];

  const summary = [
    `Vehicle: ${resolvedVehicleName}`,
    `Driver option: ${driverLabel}`,
    `Dates: ${input.startDate} ${input.startTime} → ${input.endDate} ${input.endTime} (Nepal Time)`,
    `Pick-up: ${input.pickupLocation}`,
    `Drop-off: ${input.dropoffLocation}`,
    `Passengers: ${input.passengers} | Area: ${input.drivingArea.replace("_", " ")} | Transmission: ${input.transmissionPreference}`,
    input.notes ? `Notes: ${input.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const [created] = await db
    .insert(schema.inquiry)
    .values({
      type: "vehicle_rental",
      name: input.customerName,
      email: input.customerEmail.toLowerCase(),
      phone: input.customerPhone,
      message: summary,
      metadata: {
        kind: "vehicle_rental",
        vehicleSlug: vehicle?.slug ?? input.vehicleSlug,
        vehicleName: resolvedVehicleName,
        ...(vehicle?.category ? { vehicleCategory: vehicle.category } : {}),
        pickupLocation: input.pickupLocation,
        dropoffLocation: input.dropoffLocation,
        startDate: input.startDate,
        startTime: input.startTime,
        endDate: input.endDate,
        endTime: input.endTime,
        passengers: input.passengers,
        drivingArea: input.drivingArea,
        driverOption: input.driverOption,
        transmissionPreference: input.transmissionPreference,
        ...(input.notes ? { notes: input.notes } : {}),
      },
    })
    .returning({ id: schema.inquiry.id });

  await Promise.all([
    sendVehicleRentalInquiryNotifications({
      customerName: input.customerName,
      customerEmail: input.customerEmail.toLowerCase(),
      customerPhone: input.customerPhone,
      vehicleName: resolvedVehicleName,
      pickupLocation: input.pickupLocation,
      dropoffLocation: input.dropoffLocation,
      startDate: input.startDate,
      startTime: input.startTime,
      endDate: input.endDate,
      endTime: input.endTime,
      passengers: input.passengers,
      drivingArea: input.drivingArea,
      driverOption: input.driverOption,
      transmissionPreference: input.transmissionPreference,
      notes: input.notes,
    }),
    createAdminNotification({
      type: "inquiry_created",
      title: `New Vehicle Rental Enquiry — ${input.customerName}`,
      body: `${resolvedVehicleName} · ${input.pickupLocation} → ${input.dropoffLocation} (${input.startDate})`,
      href: "/admin/inquiries?type=vehicle_rental",
    }),
  ]);

  return { ok: true, inquiryId: created.id };
}

const TRANSFER_TRIP_LABELS: Record<TransferInquiryInput["tripType"], string> = {
  arrival: "Airport Pickup (Airport → Hotel)",
  departure: "Airport Drop-off (Hotel → Airport)",
  one_way: "One-Way City Transfer",
  round_trip: "Round-Trip Transfer",
};

export async function createTransferInquiry(
  rawInput: TransferInquiryInput,
): Promise<{ ok: true; inquiryId: string } | { ok: false; error: string }> {
  const parsed = transferInquirySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid transfer enquiry details.",
    };
  }
  const input = parsed.data;
  if (input.website && input.website.length > 0) {
    return { ok: false, error: "Unable to submit enquiry." };
  }

  let hotelSummary: string | null = null;
  if (input.hotelStay) {
    try {
      const hotel = await quoteHotelStay(input.hotelStay);
      hotelSummary = `Hotel Stay Requested: ${hotel.summary} (listed price ${formatAud(hotel.totalCents)})`;
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Could not add the hotel stay.",
      };
    }
  }

  const serviceLabel =
    input.transferKind === "airport_transfer" ? "Airport Transfer" : "City Transfer";
  const tripLabel = TRANSFER_TRIP_LABELS[input.tripType];
  const vehicleLabel = VEHICLE_CATEGORY_LABELS[input.vehicleCategory];
  const routeSummary = `${input.fromLocation} ${input.tripType === "round_trip" ? "↔" : "→"} ${input.toLocation}`;

  const summary = [
    `Service: ${serviceLabel} (${tripLabel})`,
    `Route: ${routeSummary}`,
    input.hotelAddress ? `Hotel / Street Address: ${input.hotelAddress}` : null,
    hotelSummary,
    `Vehicle Class: ${vehicleLabel}`,
    `Travel Date: ${input.startDate} at ${input.startTime} (Nepal Time)`,
    input.returnDate
      ? `Return Date: ${input.returnDate}${input.returnTime ? ` at ${input.returnTime}` : ""} (Nepal Time)`
      : null,
    `Passengers: ${input.passengers} | Large Bags: ${input.luggageCount}`,
    input.flightNumber
      ? `Flight Number: ${input.flightNumber}${input.trackFlight ? " (flight monitoring requested)" : ""}`
      : null,
    input.reason ? `Enquiry Reason: ${input.reason}` : null,
    input.notes ? `Notes: ${input.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const [created] = await db
    .insert(schema.inquiry)
    .values({
      type: "quote",
      name: input.customerName,
      email: input.customerEmail.toLowerCase(),
      phone: input.customerPhone,
      message: summary,
      metadata: null,
    })
    .returning({ id: schema.inquiry.id });

  await Promise.all([
    sendTransferInquiryNotifications({
      customerName: input.customerName,
      customerEmail: input.customerEmail.toLowerCase(),
      customerPhone: input.customerPhone,
      serviceLabel,
      routeSummary,
      summaryText: summary,
    }),
    createAdminNotification({
      type: "inquiry_created",
      title: `New ${serviceLabel} Enquiry — ${input.customerName}`,
      body: `${routeSummary} (${vehicleLabel}, ${input.startDate})`,
      href: "/admin/inquiries?type=quote",
    }),
  ]);

  return { ok: true, inquiryId: created.id };
}
