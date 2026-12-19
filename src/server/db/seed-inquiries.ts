import "dotenv/config";
import { and, asc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import type { InquiryDetails, InquiryQuotation } from "./schema/inquiry";

/**
 * Seeds sample inquiries from one customer so the admin inbox and the customer's
 * account pages have data to show. Re-running is safe: rows use fixed ids and are skipped
 * when they already exist.
 *
 * Usage:
 *   SEED_INQUIRY_EMAIL=customer@example.com pnpm db:seed-inquiries
 */

type SeedRow = {
  id: string;
  type: (typeof schema.inquiry.$inferInsert)["type"];
  status: (typeof schema.inquiry.$inferInsert)["status"];
  phone: string | null;
  message: string;
  metadata: InquiryDetails | null;
  adminNotes?: string;
  daysAgo: number;
  quote?: Omit<InquiryQuotation, "quotedAt" | "quotedByUserId" | "currency"> & { quotedDaysAgo: number };
};

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const email = process.env.SEED_INQUIRY_EMAIL?.trim().toLowerCase();
  if (!databaseUrl) throw new Error("DATABASE_URL is required.");
  if (!email) throw new Error("SEED_INQUIRY_EMAIL is required.");

  const client = postgres(databaseUrl, { max: 1 });
  const db = drizzle(client, { schema });

  try {
    const [customer] = await db
      .select({ name: schema.user.name })
      .from(schema.user)
      .where(sql`lower(${schema.user.email}) = ${email}`)
      .limit(1);
    const name = customer?.name?.trim() || "Nishanta Sapkota";

    const [admin] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.role, "admin"))
      .orderBy(asc(schema.user.createdAt))
      .limit(1);

    const [vehicle] = await db
      .select({
        slug: schema.vehicle.slug,
        name: schema.vehicle.name,
        category: schema.vehicle.category,
      })
      .from(schema.vehicle)
      .where(and(eq(schema.vehicle.isActive, true)))
      .orderBy(asc(schema.vehicle.createdAt))
      .limit(1);

    const rental: InquiryDetails = {
      kind: "vehicle_rental",
      vehicleSlug: vehicle?.slug ?? "toyota-land-cruiser",
      vehicleName: vehicle?.name ?? "Toyota Land Cruiser",
      vehicleCategory: vehicle?.category ?? "jeep_4wd",
      pickupLocation: "Tribhuvan International Airport, Kathmandu",
      dropoffLocation: "Lakeside, Pokhara",
      startDate: "2027-01-14",
      startTime: "09:00",
      endDate: "2027-01-20",
      endTime: "17:00",
      passengers: 4,
      drivingArea: "outside_valley",
      driverOption: "with_driver",
      transmissionPreference: "any",
      notes: "Two large suitcases and a child seat, please.",
    };

    const rows: SeedRow[] = [
      {
        id: "5eed0001-0000-4000-8000-000000000001",
        type: "vehicle_rental",
        status: "new",
        phone: "+977 9800000001",
        message: "Looking to hire a car with a driver from the airport to Pokhara for a week.",
        metadata: rental,
        daysAgo: 0,
      },
      {
        id: "5eed0001-0000-4000-8000-000000000002",
        type: "custom_trip",
        status: "in_progress",
        phone: "+977 9800000001",
        message: "Planning a family trip to Chitwan and Lumbini. Can you put together an itinerary?",
        metadata: {
          kind: "custom_trip",
          startLocation: "Thamel, Kathmandu",
          dropoffLocation: "Thamel, Kathmandu",
          destinations: ["Chitwan National Park", "Lumbini"],
          startDate: "2027-02-05",
          placesToVisit: "Chitwan jungle safari, Lumbini Maya Devi Temple",
          days: 6,
          passengers: 5,
          notes: "Two kids under 10. Prefer a van with AC.",
        },
        adminNotes: "Called customer, checking van availability for 5 Feb.",
        daysAgo: 2,
      },
      {
        id: "5eed0001-0000-4000-8000-000000000003",
        type: "flight_inquiry",
        status: "new",
        phone: null,
        message: "Need return tickets Kathmandu to Sydney for two adults.",
        metadata: {
          kind: "flight_inquiry",
          tripType: "return",
          from: "Kathmandu (KTM)",
          to: "Sydney (SYD)",
          departureDate: "2027-03-02",
          returnDate: "2027-03-28",
          adults: 2,
          children: 0,
          infants: 0,
          cabinClass: "economy",
          preferredAirline: "Malaysia Airlines",
        },
        daysAgo: 1,
      },
      {
        id: "5eed0001-0000-4000-8000-000000000004",
        type: "vehicle_rental",
        status: "quoted",
        phone: "+977 9800000001",
        message: "Same vehicle as last time, Kathmandu to Nagarkot and back over a weekend.",
        metadata: {
          ...rental,
          pickupLocation: "Thamel, Kathmandu",
          dropoffLocation: "Thamel, Kathmandu",
          startDate: "2027-01-09",
          endDate: "2027-01-10",
          passengers: 3,
          drivingArea: "within_valley",
          notes: undefined,
        },
        adminNotes: "Quoted weekend rate incl. driver and fuel.",
        daysAgo: 4,
        quote: {
          amountCents: 32000,
          summaryLabel: `${rental.vehicleName} with driver, 2 days`,
          items: [
            { name: `${rental.vehicleName} (2 days)`, priceCents: 26000 },
            { name: "Licensed local driver & fuel", priceCents: 6000 },
            { name: "Parking & valley permits", priceCents: 0 },
          ],
          pickupLocation: "Thamel, Kathmandu",
          dropoffLocation: "Thamel, Kathmandu",
          startDate: "2027-01-09",
          endDate: "2027-01-10",
          passengers: 3,
          notes: "Includes driver, fuel and parking.",
          quotedDaysAgo: 3,
        },
      },
      {
        id: "5eed0001-0000-4000-8000-000000000005",
        type: "quote",
        status: "in_progress",
        phone: "+977 9800000001",
        message: "Could you send a quote for a monthly SUV hire for a visiting colleague?",
        metadata: null,
        daysAgo: 6,
      },
      {
        id: "5eed0001-0000-4000-8000-000000000006",
        type: "contact",
        status: "closed",
        phone: null,
        message: "Do your drivers speak English? Asking before I book.",
        metadata: null,
        adminNotes: "Replied by email: yes, all drivers speak English.",
        daysAgo: 12,
      },
    ];

    if (rows.some((r) => r.quote) && !admin) {
      console.warn("No admin user found: the quoted inquiry is seeded without a quotation.");
    }

    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const values = rows.map((r) => {
      const createdAt = new Date(now - r.daysAgo * day);
      const quotation: InquiryQuotation | null =
        r.quote && admin
          ? {
              amountCents: r.quote.amountCents,
              currency: "AUD",
              summaryLabel: r.quote.summaryLabel,
              ...(r.quote.items ? { items: r.quote.items } : {}),
              pickupLocation: r.quote.pickupLocation,
              dropoffLocation: r.quote.dropoffLocation,
              startDate: r.quote.startDate,
              endDate: r.quote.endDate,
              passengers: r.quote.passengers,
              notes: r.quote.notes,
              quotedAt: new Date(now - r.quote.quotedDaysAgo * day).toISOString(),
              quotedByUserId: admin.id,
            }
          : null;
      return {
        id: r.id,
        type: r.type,
        name,
        email,
        phone: r.phone,
        message: r.message,
        metadata: r.metadata,
        quotation,
        status: quotation || r.status !== "quoted" ? r.status : "in_progress",
        adminNotes: r.adminNotes ?? null,
        assignedToUserId: r.status === "new" ? null : (admin?.id ?? null),
        createdAt,
        updatedAt: createdAt,
      } satisfies typeof schema.inquiry.$inferInsert;
    });

    const inserted = await db
      .insert(schema.inquiry)
      .values(values)
      .onConflictDoNothing({ target: schema.inquiry.id })
      .returning({ id: schema.inquiry.id, type: schema.inquiry.type, status: schema.inquiry.status });

    console.log(
      `Seeded ${inserted.length} of ${values.length} inquiries for ${email} (${values.length - inserted.length} already existed).`,
    );
    for (const row of inserted) console.log(`  ${row.type.padEnd(15)} ${row.status.padEnd(12)} ${row.id}`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Inquiry seed failed:", err);
  process.exitCode = 1;
});
