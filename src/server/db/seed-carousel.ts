import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { seedDefaultCarouselSlides } from "./carousel-seed";
import * as schema from "./schema";

/**
 * Adds the original homepage carousel slides without touching any other data, so it is
 * safe on a database that already has real vehicles and bookings.
 *   pnpm db:seed-carousel
 */
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");

const client = postgres(databaseUrl, { max: 1, onnotice: () => {} });
const db = drizzle(client, { schema });

seedDefaultCarouselSlides(db)
  .then(({ added, skipped }) => {
    console.log(added.length > 0 ? `Added: ${added.join(", ")}` : "Added: none");
    if (skipped.length > 0) console.log(`Skipped: ${skipped.join("; ")}`);
  })
  .catch((err) => {
    console.error("Carousel seed failed:", err);
    process.exitCode = 1;
  })
  .finally(() => client.end());
