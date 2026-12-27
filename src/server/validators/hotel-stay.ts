import { z } from "zod";
import { MAX_HOTEL_NIGHTS, MAX_HOTEL_ROOMS, minRoomsFor } from "@/lib/hotel-addons";

/** Hotel stay added to an airport transfer. Names are checked against the hotel when priced. */
export const hotelStayField = z
  .object({
    hotelId: z.uuid("Choose a hotel"),
    roomType: z.string().trim().min(1, "Choose a room type").max(80),
    rooms: z.number().int().min(1).max(MAX_HOTEL_ROOMS, `Book up to ${MAX_HOTEL_ROOMS} rooms.`),
    nights: z.number().int().min(1).max(MAX_HOTEL_NIGHTS, `Book up to ${MAX_HOTEL_NIGHTS} nights.`),
    extras: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  })
  .optional();

export function validateHotelStay(
  data: { hotelStay?: z.infer<typeof hotelStayField>; direction: string; passengers?: number },
  ctx: z.RefinementCtx,
) {
  if (!data.hotelStay) return;
  if (data.direction !== "arrival" && data.direction !== "round_trip") {
    ctx.addIssue({
      code: "custom",
      path: ["hotelStay"],
      message: "Hotel stays can only be added to airport pickups and round trips.",
    });
  }
  if (data.passengers !== undefined && data.hotelStay.rooms < minRoomsFor(data.passengers)) {
    ctx.addIssue({
      code: "custom",
      path: ["hotelStay", "rooms"],
      message: `${data.passengers} passengers need at least ${minRoomsFor(data.passengers)} rooms.`,
    });
  }
}
