import { VEHICLE_CATEGORY_LABELS, type VehicleCategory } from "@/lib/constants";

/** Whether a group and its bags fit a vehicle. Used by the booking form and the server. */
export type VehicleCapacity = { category: VehicleCategory; seatsMax: number; bags: number };

export type CapacityIssue =
  /** The chosen class is too small, but another class fits. */
  | { kind: "class"; field: "passengers" | "bags"; message: string }
  /** No single vehicle fits, so the team quotes the trip by hand. */
  | { kind: "oversized"; message: string };

export const OVERSIZED_GROUP_MESSAGE =
  "Your group and bags won't fit in one vehicle. Send an enquiry and our team will quote for more than one.";

function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

export function checkTransferCapacity(
  vehicles: readonly VehicleCapacity[],
  params: { category: VehicleCategory; passengers: number; bags: number },
): CapacityIssue | null {
  const { category, passengers, bags } = params;
  const fitting = vehicles
    .filter((v) => v.seatsMax >= passengers && v.bags >= bags)
    .sort((a, b) => a.seatsMax - b.seatsMax);

  if (fitting.length === 0) return { kind: "oversized", message: OVERSIZED_GROUP_MESSAGE };
  if (fitting.some((v) => v.category === category)) return null;

  const label = VEHICLE_CATEGORY_LABELS[category];
  // The two smallest classes that fit.
  const alternatives = [...new Set(fitting.map((v) => VEHICLE_CATEGORY_LABELS[v.category]))]
    .slice(0, 2)
    .join(" or ");
  const advice = `Choose ${alternatives} instead.`;

  const inClass = vehicles.filter((v) => v.category === category);
  if (inClass.length === 0) {
    return {
      kind: "class",
      field: "passengers",
      message: `${label} isn't available right now. ${advice}`,
    };
  }

  const seats = Math.max(...inClass.map((v) => v.seatsMax));
  if (passengers > seats) {
    return {
      kind: "class",
      field: "passengers",
      message: `${label} fits up to ${count(seats, "passenger")}. ${advice}`,
    };
  }

  // Only vehicles that seat the group count: the one with most bag space may have fewer seats.
  const bagLimit = Math.max(
    ...inClass.filter((v) => v.seatsMax >= passengers).map((v) => v.bags),
  );
  return {
    kind: "class",
    field: "bags",
    message: `With ${count(passengers, "passenger")}, ${label} fits up to ${count(bagLimit, "large bag")}. ${advice}`,
  };
}

/** Rentals name one vehicle. Returns the message to show, or null when the group fits. */
export function rentalCapacityMessage(
  vehicles: readonly { seatsMax: number }[],
  vehicle: { name: string; seatsMax: number } | undefined,
  passengers: number,
): string | null {
  if (!vehicle || passengers <= vehicle.seatsMax) return null;
  const advice = vehicles.some((v) => v.seatsMax >= passengers)
    ? "Choose a larger vehicle."
    : "Use Custom Trip for a larger group.";
  return `${vehicle.name} fits up to ${count(vehicle.seatsMax, "passenger")}. ${advice}`;
}
