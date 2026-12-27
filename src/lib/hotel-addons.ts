import { formatAud } from "@/lib/formatters";

/** Hotel rooms customers can add to an airport transfer. Rooms are priced per night. */
export const HOTEL_ROOM_CAPACITY = 3;
export const MAX_HOTEL_ROOMS = 30;
export const MAX_HOTEL_NIGHTS = 30;

/** `priceCents` is per room per night. */
export type HotelRoomType = { name: string; priceCents: number };

/** `priceCents` is per booking. Only one extra can be chosen from each group. */
export type HotelExtra = { name: string; priceCents: number; group: string | null };

export type HotelAddon = {
  id: string;
  roomTypes: readonly HotelRoomType[];
  extras: readonly HotelExtra[];
};

export type HotelStay = {
  hotelId: string;
  roomType: string;
  rooms: number;
  nights: number;
  extras: string[];
};

export type HotelPriceLine = {
  label: string;
  quantity: number;
  unitCents: number;
  totalCents: number;
};

export function minRoomsFor(passengers: number): number {
  return Math.max(1, Math.ceil((Number.isFinite(passengers) ? passengers : 1) / HOTEL_ROOM_CAPACITY));
}

/** Adds or removes an extra; adding one replaces any other choice from the same group. */
export function toggleHotelExtra(
  extras: readonly HotelExtra[],
  selected: readonly string[],
  name: string,
): string[] {
  if (selected.includes(name)) return selected.filter((s) => s !== name);
  const group = extras.find((e) => e.name === name)?.group ?? null;
  const replaced = new Set(
    group === null ? [] : extras.filter((e) => e.group === group).map((e) => e.name),
  );
  return [...selected.filter((s) => !replaced.has(s)), name];
}

/**
 * The customer's choice as it applies to the rooms on offer for their area, or null when it
 * isn't one of them. Rooms rise to fit the passengers.
 */
export function resolveHotelStay(
  hotel: HotelAddon | undefined,
  choice: HotelStay | null,
  passengers: number,
): HotelStay | null {
  if (!choice || !hotel || hotel.id !== choice.hotelId) return null;
  if (!hotel.roomTypes.some((r) => r.name === choice.roomType)) return null;
  return {
    ...choice,
    rooms: Math.min(MAX_HOTEL_ROOMS, Math.max(choice.rooms, minRoomsFor(passengers))),
    extras: choice.extras.filter((name) => hotel.extras.some((e) => e.name === name)),
  };
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** Prices a stay from the hotel's own rates. Refuses anything the hotel no longer offers. */
export function priceHotelStay(
  hotel: Omit<HotelAddon, "id">,
  stay: Omit<HotelStay, "hotelId">,
):
  | { ok: true; lines: HotelPriceLine[]; totalCents: number; summary: string }
  | { ok: false; error: string } {
  const room = hotel.roomTypes.find((r) => r.name === stay.roomType);
  if (!room) {
    return {
      ok: false,
      error: `${stay.roomType} rooms are no longer available. Please choose another room type.`,
    };
  }

  const chosen: HotelExtra[] = [];
  const usedGroups = new Set<string>();
  for (const name of new Set(stay.extras)) {
    const extra = hotel.extras.find((e) => e.name === name);
    if (!extra) {
      return {
        ok: false,
        error: `${name} is no longer available. Please review your hotel extras.`,
      };
    }
    if (extra.group !== null) {
      if (usedGroups.has(extra.group)) {
        return { ok: false, error: `Choose only one option from ${extra.group}.` };
      }
      usedGroups.add(extra.group);
    }
    chosen.push(extra);
  }

  const size = `${count(stay.rooms, "room")} × ${count(stay.nights, "night")}`;
  const line = (label: string, cents: number): HotelPriceLine => ({
    label,
    quantity: 1,
    unitCents: cents,
    totalCents: cents,
  });
  const lines = [
    line(
      `Hotel stay: ${room.name} room, ${size} at ${formatAud(room.priceCents, { showCode: false })} per room per night`,
      room.priceCents * stay.rooms * stay.nights,
    ),
    ...chosen.map((e) => line(`Hotel extra: ${e.name}`, e.priceCents)),
  ];

  return {
    ok: true,
    lines,
    totalCents: lines.reduce((sum, l) => sum + l.totalCents, 0),
    summary: [`${room.name} room, ${size}`, ...chosen.map((e) => e.name)].join(" + "),
  };
}
