import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { seedDefaultCarouselSlides } from "./carousel-seed";
import * as schema from "./schema";
import type { StoredImage, TourItineraryDay } from "./schema";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to run the seed script.");
}

const client = postgres(databaseUrl, { max: 1 });
const db = drizzle(client, { schema });

function placeholderImage(label: string): StoredImage {
  // Placeholder local SVG path (real images added/uploaded via storage adapter in later phases)
  return {
    url: `/images/placeholders/${label}.svg`,
    alt: label.replaceAll("-", " "),
    width: 1200,
    height: 800,
  };
}

const SAMPLE_VEHICLES = [
  {
    slug: "compact-city-sedan",
    name: "Compact City Sedan",
    category: "sedan_suv" as const,
    description:
      "Comfortable chauffeur-driven compact sedan suited for Kathmandu Valley transfers, business errands, and paved highway day trips.",
    seatsMin: 1,
    seatsMax: 4,
    bags: 2,
    transmission: "manual" as const,
    fuelType: "petrol" as const,
    dailyPriceCents: 6500,
    images: [placeholderImage("compact-city-sedan")],
    features: ["Air conditioning", "Licensed local driver", "Seatbelts for all passengers"],
    sortOrder: 1,
  },
  {
    slug: "midsize-comfort-sedan",
    name: "Midsize Comfort Sedan",
    category: "sedan_suv" as const,
    description:
      "Spacious automatic sedan with generous boot room for airport pickups and relaxed inter-city highway travel.",
    seatsMin: 1,
    seatsMax: 4,
    bags: 3,
    transmission: "automatic" as const,
    fuelType: "petrol" as const,
    dailyPriceCents: 8500,
    images: [placeholderImage("midsize-comfort-sedan")],
    features: ["Air conditioning", "USB charging", "Licensed local driver", "Bottled water"],
    sortOrder: 2,
  },
  {
    slug: "family-crossover-suv",
    name: "Family Crossover SUV",
    category: "sedan_suv" as const,
    description:
      "Elevated hybrid crossover offering smooth suspension and extra luggage space for families visiting Pokhara or Chitwan.",
    seatsMin: 1,
    seatsMax: 5,
    bags: 4,
    transmission: "automatic" as const,
    fuelType: "hybrid" as const,
    dailyPriceCents: 11500,
    images: [placeholderImage("family-crossover-suv")],
    features: ["Air conditioning", "High ground clearance", "USB charging", "Licensed local driver"],
    sortOrder: 3,
  },
  {
    slug: "mountain-4wd-utility",
    name: "Mountain 4WD Utility",
    category: "jeep_4wd" as const,
    description:
      "Rugged seven-seat 4WD diesel workhorse built for steep hill roads, gravel mountain tracks, and multi-day highland drives.",
    seatsMin: 1,
    seatsMax: 7,
    bags: 5,
    transmission: "manual" as const,
    fuelType: "diesel" as const,
    dailyPriceCents: 12500,
    images: [placeholderImage("mountain-4wd-utility")],
    features: ["4WD low range", "Roof rack", "Air conditioning", "Mountain-experienced driver"],
    sortOrder: 4,
  },
  {
    slug: "expedition-4wd-cruiser",
    name: "Expedition 4WD Cruiser",
    category: "jeep_4wd" as const,
    description:
      "Flagship long-range 4WD jeep combining remote-terrain capability with refined cabin comfort for Mustang and Manang routes.",
    seatsMin: 1,
    seatsMax: 6,
    bags: 6,
    transmission: "automatic" as const,
    fuelType: "diesel" as const,
    dailyPriceCents: 24000,
    images: [placeholderImage("expedition-4wd-cruiser")],
    features: ["Full-time 4WD", "Dual-zone climate", "Roof luggage carrier", "Senior mountain driver"],
    sortOrder: 5,
  },
  {
    slug: "highland-4wd-double-cab",
    name: "Highland 4WD Double Cab",
    category: "jeep_4wd" as const,
    description:
      "Four-wheel-drive double-cab pickup with a covered rear tray for trekking packs, photography gear, and mountain bikes.",
    seatsMin: 1,
    seatsMax: 4,
    bags: 6,
    transmission: "manual" as const,
    fuelType: "diesel" as const,
    dailyPriceCents: 15000,
    images: [placeholderImage("highland-4wd-double-cab")],
    features: ["4WD", "Weather-sealed gear tray", "Air conditioning", "Mountain-experienced driver"],
    sortOrder: 6,
  },
  {
    slug: "touring-hiace-van",
    name: "Touring Hiace Van",
    category: "van" as const,
    description:
      "High-roof touring van for extended families, trekking teams, and small tour groups travelling together across Nepal.",
    seatsMin: 6,
    seatsMax: 14,
    bags: 10,
    transmission: "manual" as const,
    fuelType: "diesel" as const,
    dailyPriceCents: 16500,
    images: [placeholderImage("touring-hiace-van")],
    features: ["High roof cabin", "Rear A/C vents", "Roof rack", "Licensed group driver"],
    sortOrder: 7,
  },
  {
    slug: "group-coaster-minibus",
    name: "Group Coaster Minibus",
    category: "bus" as const,
    description:
      "Air-conditioned 26-seat minibus ideal for corporate delegations, wedding guests, and organized sightseeing groups.",
    seatsMin: 15,
    seatsMax: 26,
    bags: 20,
    transmission: "manual" as const,
    fuelType: "diesel" as const,
    dailyPriceCents: 23000,
    images: [placeholderImage("group-coaster-minibus")],
    features: ["Reclining seats", "PA microphone", "Air conditioning", "Dedicated luggage bay"],
    sortOrder: 8,
  },
  {
    slug: "executive-luxury-suv",
    name: "Executive Luxury SUV",
    category: "luxury" as const,
    description:
      "Premium chauffeured SUV tailored for diplomatic visits, executive travel, and celebratory family journeys.",
    seatsMin: 1,
    seatsMax: 4,
    bags: 4,
    transmission: "automatic" as const,
    fuelType: "hybrid" as const,
    dailyPriceCents: 32000,
    images: [placeholderImage("executive-luxury-suv")],
    features: ["Leather interior", "Quiet hybrid cabin", "Wi-Fi hotspot", "Chauffeur in formal attire"],
    sortOrder: 9,
  },
  {
    slug: "valley-electric-suv",
    name: "Valley Electric SUV",
    category: "ev" as const,
    description:
      "Zero-emission electric SUV for quiet, comfortable rides around Kathmandu, Lalitpur, Bhaktapur, and airport transfers.",
    seatsMin: 1,
    seatsMax: 5,
    bags: 3,
    transmission: "automatic" as const,
    fuelType: "electric" as const,
    dailyPriceCents: 9500,
    images: [placeholderImage("valley-electric-suv")],
    features: ["100% electric", "Whisper-quiet cabin", "Air conditioning", "Licensed local driver"],
    sortOrder: 10,
  },
];

const SAMPLE_TOURS: Array<{
  slug: string;
  title: string;
  summary: string;
  description: string;
  durationDays: number;
  vehicleType: "sedan_suv" | "jeep_4wd" | "van" | "bus" | "luxury" | "ev";
  maxPassengers: number;
  basePriceCents: number;
  itinerary: TourItineraryDay[];
  inclusions: string[];
  exclusions: string[];
  images: StoredImage[];
  tags: string[];
  requiresQuote: boolean;
  sortOrder: number;
}> = [
  {
    slug: "pokhara-annapurna-foothills-5-day",
    title: "Pokhara & Annapurna Foothills Scenic Drive",
    summary:
      "Five-day private 4WD journey from Kathmandu to Pokhara, Sarangkot sunrise ridge, and Bandipur hill town.",
    description:
      "Travel at your own pace in a private driver-guided 4WD. Wind along the Trishuli river valley to hilltop Bandipur, spend two full days exploring Pokhara's lakeside and mountain viewpoints, and return comfortably to Kathmandu.",
    durationDays: 5,
    vehicleType: "jeep_4wd",
    maxPassengers: 6,
    basePriceCents: 125000,
    itinerary: [
      {
        day: 1,
        title: "Kathmandu to Bandipur",
        description: "Morning hotel pickup and scenic highway drive to the preserved hilltop town of Bandipur.",
        distanceKm: 145,
        overnight: "Bandipur",
      },
      {
        day: 2,
        title: "Bandipur to Pokhara Lakeside",
        description: "Leisurely morning walk followed by a short drive into Pokhara with an afternoon boat ride on Phewa Lake.",
        distanceKm: 75,
        overnight: "Pokhara",
      },
      {
        day: 3,
        title: "Sarangkot Sunrise & Valley Highlights",
        description: "Early drive to Sarangkot for Annapurna massif views, then World Peace Pagoda and Davis Falls.",
        distanceKm: 45,
        overnight: "Pokhara",
      },
      {
        day: 4,
        title: "Australian Camp Ridge Excursion",
        description: "Drive up to Kande and enjoy a relaxed day among mountain viewpoints and terraced villages.",
        distanceKm: 60,
        overnight: "Pokhara",
      },
      {
        day: 5,
        title: "Pokhara to Kathmandu",
        description: "Return drive along the Prithvi Highway with lunch stop and drop-off at your Kathmandu address.",
        distanceKm: 205,
      },
    ],
    inclusions: [
      "Private 4WD vehicle for 5 days",
      "Experienced English-speaking local driver",
      "Fuel, road tolls, and parking fees",
      "Driver meals and accommodation",
    ],
    exclusions: [
      "Hotel accommodation and personal meals",
      "Monument entry tickets",
      "Travel insurance",
    ],
    images: [placeholderImage("tour-pokhara-foothills")],
    tags: ["Scenic", "Family-friendly", "Lakes & Views"],
    requiresQuote: false,
    sortOrder: 1,
  },
  {
    slug: "upper-mustang-highland-overland-8-day",
    title: "Upper Mustang Highland Overland",
    summary:
      "Eight-day trans-Himalayan 4WD expedition through the Kali Gandaki gorge to walled Lo Manthang.",
    description:
      "Cross into the rain-shadow desert of Upper Mustang aboard a heavy-duty 4WD cruiser. Because this route requires government restricted-area permits and seasonal road planning, our team confirms exact logistics and permit costs before issuing your checkout link.",
    durationDays: 8,
    vehicleType: "jeep_4wd",
    maxPassengers: 5,
    basePriceCents: 295000,
    itinerary: [
      { day: 1, title: "Kathmandu to Pokhara", description: "Overland transfer west to Pokhara.", distanceKm: 205, overnight: "Pokhara" },
      { day: 2, title: "Pokhara to Tatopani", description: "Ascend into the Kali Gandaki valley and unwind at the natural hot springs.", distanceKm: 105, overnight: "Tatopani" },
      { day: 3, title: "Tatopani to Kagbeni", description: "Pass Rupse waterfall and Jomsom to reach the gateway village of Kagbeni.", distanceKm: 70, overnight: "Kagbeni" },
      { day: 4, title: "Kagbeni to Ghami", description: "Enter the restricted Upper Mustang corridor across high red-cliff passes.", distanceKm: 55, overnight: "Ghami" },
      { day: 5, title: "Ghami to Lo Manthang", description: "Arrive at the historic walled capital of Lo Manthang.", distanceKm: 35, overnight: "Lo Manthang" },
      { day: 6, title: "Lo Manthang & Chhoser Exploration", description: "Full day exploring ancient monasteries and sky caves.", distanceKm: 30, overnight: "Lo Manthang" },
      { day: 7, title: "Lo Manthang to Jomsom", description: "Descend south with stops at Muktinath temple.", distanceKm: 95, overnight: "Jomsom" },
      { day: 8, title: "Jomsom to Pokhara", description: "Return overland to Pokhara for onward connection.", distanceKm: 155 },
    ],
    inclusions: [
      "Private heavy-duty 4WD vehicle and senior mountain driver",
      "All fuel, road tolls, and driver expenses",
      "Permit coordination support",
    ],
    exclusions: [
      "Upper Mustang Restricted Area Permit & ACAP fees (itemized in quote)",
      "Accommodation and meals",
      "Personal travel insurance",
    ],
    images: [placeholderImage("tour-upper-mustang")],
    tags: ["Highland 4WD", "Restricted Area", "Adventure"],
    requiresQuote: true,
    sortOrder: 2,
  },
  {
    slug: "valley-nagarkot-chitwan-4-day",
    title: "Valley Heritage, Nagarkot & Chitwan Drive",
    summary:
      "Four-day private circuit pairing Kathmandu Valley heritage squares, Nagarkot ridge views, and lowland Chitwan.",
    description:
      "An easy-paced four-day private road trip ideal for first-time visitors and visiting families. Combine Himalayan ridge sunrises in Nagarkot with wildlife exploration on the edge of Chitwan National Park.",
    durationDays: 4,
    vehicleType: "sedan_suv",
    maxPassengers: 4,
    basePriceCents: 89000,
    itinerary: [
      { day: 1, title: "Kathmandu to Bhaktapur & Nagarkot", description: "Explore Bhaktapur Durbar Square before climbing to Nagarkot for sunset.", distanceKm: 35, overnight: "Nagarkot" },
      { day: 2, title: "Nagarkot to Chitwan", description: "Sunrise over the eastern Himalaya, then descend to the Terai plains of Sauraha.", distanceKm: 185, overnight: "Chitwan" },
      { day: 3, title: "Chitwan Park & River Day", description: "Local transfers for jungle safari, canoe ride, and evening cultural program.", distanceKm: 25, overnight: "Chitwan" },
      { day: 4, title: "Chitwan to Kathmandu", description: "Comfortable return drive to your hotel or Tribhuvan International Airport.", distanceKm: 165 },
    ],
    inclusions: [
      "Private air-conditioned SUV with licensed driver",
      "Fuel, highway tolls, and parking",
      "Driver accommodation and meals",
    ],
    exclusions: [
      "National park safari tickets and hotel stays",
      "Personal meals and gratuities",
    ],
    images: [placeholderImage("tour-valley-chitwan")],
    tags: ["Culture", "Wildlife", "Easy Pace"],
    requiresQuote: false,
    sortOrder: 3,
  },
];

const TRANSFER_ZONES = [
  { slug: "ktm-airport", name: "Tribhuvan International Airport (KTM)", kind: "airport" as const, airportCode: "KTM", sortOrder: 1 },
  { slug: "pkr-airport", name: "Pokhara International Airport (PKR)", kind: "airport" as const, airportCode: "PKR", sortOrder: 2 },
  { slug: "bwa-airport", name: "Gautam Buddha International Airport (BWA)", kind: "airport" as const, airportCode: "BWA", sortOrder: 3 },
  { slug: "thamel-kathmandu", name: "Thamel, Kathmandu", kind: "area" as const, airportCode: null, sortOrder: 10 },
  { slug: "boudha-kathmandu", name: "Boudha, Kathmandu", kind: "area" as const, airportCode: null, sortOrder: 11 },
  { slug: "patan-lalitpur", name: "Patan, Lalitpur", kind: "area" as const, airportCode: null, sortOrder: 12 },
  { slug: "bhaktapur", name: "Bhaktapur", kind: "area" as const, airportCode: null, sortOrder: 13 },
  { slug: "nagarkot", name: "Nagarkot", kind: "area" as const, airportCode: null, sortOrder: 14 },
  { slug: "pokhara-lakeside", name: "Pokhara Lakeside", kind: "area" as const, airportCode: null, sortOrder: 15 },
];

const SAMPLE_FAQS = [
  {
    question: "Are all vehicles supplied with a driver?",
    answer:
      "Yes. Every rental, airport transfer, and tour includes a licensed, vetted local driver. We do not offer self-drive rentals.",
    category: "rentals",
    sortOrder: 1,
  },
  {
    question: "What currency are prices shown and charged in?",
    answer:
      "All prices are displayed and charged securely in Australian Dollars (AUD) through Stripe Checkout.",
    category: "payments",
    sortOrder: 2,
  },
  {
    question: "What happens if my flight into Kathmandu is delayed?",
    answer:
      "If you enter your flight number during booking, our team tracks your arrival time and adjusts pickup automatically with 60 minutes of complimentary waiting time after landing.",
    category: "airport_transfer",
    sortOrder: 3,
  },
  {
    question: "What is your cancellation policy?",
    answer:
      "Bookings cancelled at least 24 hours before the scheduled Nepal pickup time are eligible for a full refund. You can cancel from your confirmation link or customer account.",
    category: "payments",
    sortOrder: 4,
  },
  {
    question: "Can I book a vehicle for my parents or family in Nepal from Australia?",
    answer:
      "Yes. Simply complete the booking with your contact email for receipts and include the traveller's local phone number and pickup address in the trip notes.",
    category: "general",
    sortOrder: 5,
  },
];

const SAMPLE_GUIDES = [
  {
    slug: "choosing-the-right-vehicle-for-nepal-roads",
    title: "Choosing the Right Vehicle for Nepal's Roads",
    excerpt:
      "A practical breakdown of when a city sedan or EV is ideal, and when mountain routes call for a high-clearance 4WD.",
    body: "## City & Valley Travel\n\nWithin Kathmandu, Patan, and Bhaktapur, a compact sedan or electric SUV navigates narrow streets smoothly.\n\n## Highland & Mountain Highways\n\nFor routes beyond Pokhara into Mustang, Manang, or Langtang trailheads, a 4WD diesel jeep with a mountain-experienced driver provides the ground clearance and traction you need.",
    coverImage: placeholderImage("guide-nepal-vehicles"),
    tags: ["Planning", "Vehicles"],
    status: "published" as const,
    publishedAt: new Date("2026-01-15T06:00:00.000Z"),
  },
  {
    slug: "arriving-at-kathmandu-airport-transfer-tips",
    title: "Arriving at Tribhuvan International Airport: Transfer Tips",
    excerpt:
      "What to expect at visa-on-arrival, baggage claim, and meeting your private driver outside the arrivals terminal.",
    body: "## Before You Land\n\nShare your flight number when booking your transfer so we can monitor schedule changes in real time.\n\n## Meeting Your Driver\n\nAfter clearing immigration and customs, step out to the arrivals greeting zone where your driver will hold a name sign and assist with luggage.",
    coverImage: placeholderImage("guide-ktm-airport"),
    tags: ["Airport", "Kathmandu"],
    status: "published" as const,
    publishedAt: new Date("2026-02-01T06:00:00.000Z"),
  },
];

async function seed(): Promise<void> {
  console.log("Seeding Himalaya Wheels database...");

  // 1. Singleton site settings
  await db
    .insert(schema.siteSetting)
    .values({
      id: 1,
      paymentMode: "full",
      depositPercent: 30,
      freeCancellationHours: 24,
      holdMinutes: 30,
      outsideValleySurchargePercent: 15,
      roundTripDiscountPercent: 10,
      transferBlockMinutes: 180,
      contactEmail: "bookings@example.com",
      contactPhone: "+61 400 000 000",
      whatsappNumber: "+61400000000",
      businessAddress: "Perth, WA, Australia & Kathmandu, Nepal",
    })
    .onConflictDoNothing({ target: schema.siteSetting.id });

  // 2. Vehicles (10)
  for (const v of SAMPLE_VEHICLES) {
    await db
      .insert(schema.vehicle)
      .values(v)
      .onConflictDoUpdate({
        target: schema.vehicle.slug,
        set: {
          name: v.name,
          category: v.category,
          description: v.description,
          seatsMin: v.seatsMin,
          seatsMax: v.seatsMax,
          bags: v.bags,
          transmission: v.transmission,
          fuelType: v.fuelType,
          dailyPriceCents: v.dailyPriceCents,
          images: v.images,
          features: v.features,
          sortOrder: v.sortOrder,
        },
      });
  }

  // 3. Tours (3)
  for (const t of SAMPLE_TOURS) {
    await db
      .insert(schema.tour)
      .values(t)
      .onConflictDoUpdate({
        target: schema.tour.slug,
        set: {
          title: t.title,
          summary: t.summary,
          description: t.description,
          durationDays: t.durationDays,
          vehicleType: t.vehicleType,
          maxPassengers: t.maxPassengers,
          basePriceCents: t.basePriceCents,
          itinerary: t.itinerary,
          inclusions: t.inclusions,
          exclusions: t.exclusions,
          images: t.images,
          tags: t.tags,
          requiresQuote: t.requiresQuote,
          sortOrder: t.sortOrder,
        },
      });
  }

  // 4. Transfer zones & rates
  const zoneBySlug = new Map<string, string>();
  for (const z of TRANSFER_ZONES) {
    const [row] = await db
      .insert(schema.transferZone)
      .values(z)
      .onConflictDoUpdate({
        target: schema.transferZone.slug,
        set: { name: z.name, kind: z.kind, airportCode: z.airportCode, sortOrder: z.sortOrder },
      })
      .returning({ id: schema.transferZone.id, slug: schema.transferZone.slug });
    zoneBySlug.set(row.slug, row.id);
  }

  const ktm = zoneBySlug.get("ktm-airport")!;
  const pkr = zoneBySlug.get("pkr-airport")!;

  const rates: Array<{
    airportZoneId: string;
    destinationZoneId: string;
    vehicleCategory: "sedan_suv" | "jeep_4wd" | "van" | "ev" | "luxury";
    priceCents: number;
    estimatedDurationMinutes: number;
  }> = [
    { airportZoneId: ktm, destinationZoneId: zoneBySlug.get("thamel-kathmandu")!, vehicleCategory: "sedan_suv", priceCents: 3500, estimatedDurationMinutes: 25 },
    { airportZoneId: ktm, destinationZoneId: zoneBySlug.get("thamel-kathmandu")!, vehicleCategory: "ev", priceCents: 4000, estimatedDurationMinutes: 25 },
    { airportZoneId: ktm, destinationZoneId: zoneBySlug.get("thamel-kathmandu")!, vehicleCategory: "van", priceCents: 6500, estimatedDurationMinutes: 25 },
    { airportZoneId: ktm, destinationZoneId: zoneBySlug.get("boudha-kathmandu")!, vehicleCategory: "sedan_suv", priceCents: 3500, estimatedDurationMinutes: 25 },
    { airportZoneId: ktm, destinationZoneId: zoneBySlug.get("patan-lalitpur")!, vehicleCategory: "sedan_suv", priceCents: 4000, estimatedDurationMinutes: 35 },
    { airportZoneId: ktm, destinationZoneId: zoneBySlug.get("bhaktapur")!, vehicleCategory: "sedan_suv", priceCents: 5000, estimatedDurationMinutes: 50 },
    { airportZoneId: ktm, destinationZoneId: zoneBySlug.get("nagarkot")!, vehicleCategory: "jeep_4wd", priceCents: 9500, estimatedDurationMinutes: 90 },
    { airportZoneId: ktm, destinationZoneId: zoneBySlug.get("pokhara-lakeside")!, vehicleCategory: "jeep_4wd", priceCents: 26000, estimatedDurationMinutes: 390 },
    { airportZoneId: pkr, destinationZoneId: zoneBySlug.get("pokhara-lakeside")!, vehicleCategory: "sedan_suv", priceCents: 3000, estimatedDurationMinutes: 20 },
  ];

  for (const r of rates) {
    await db
      .insert(schema.transferRate)
      .values(r)
      .onConflictDoUpdate({
        target: [schema.transferRate.airportZoneId, schema.transferRate.destinationZoneId, schema.transferRate.vehicleCategory],
        set: { priceCents: r.priceCents, estimatedDurationMinutes: r.estimatedDurationMinutes },
      });
  }

  // 5. FAQs (idempotent by question text check)
  const existingFaqs = await db.select({ question: schema.faq.question }).from(schema.faq);
  const existingQuestions = new Set(existingFaqs.map((f) => f.question));
  for (const item of SAMPLE_FAQS) {
    if (!existingQuestions.has(item.question)) {
      await db.insert(schema.faq).values(item);
    }
  }

  // 6. Travel guide posts
  for (const post of SAMPLE_GUIDES) {
    await db
      .insert(schema.guidePost)
      .values(post)
      .onConflictDoUpdate({
        target: schema.guidePost.slug,
        set: {
          title: post.title,
          excerpt: post.excerpt,
          body: post.body,
          coverImage: post.coverImage,
          tags: post.tags,
          status: post.status,
          publishedAt: post.publishedAt,
        },
      });
  }

  // 7. Homepage carousel: the original four slides (skips any already present).
  const carousel = await seedDefaultCarouselSlides(db);

  console.log(`Carousel slides added: ${carousel.added.length}.`);
  console.log("Seed complete: 10 vehicles, 3 tours, 9 transfer zones, 9 transfer rates, 5 FAQs, 2 guide posts, 1 site_setting.");
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await client.end();
  });
