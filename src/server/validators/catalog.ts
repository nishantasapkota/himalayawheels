import { z } from "zod";
import {
  TRANSMISSION_PREFERENCES,
  VEHICLE_CATEGORIES,
  VEHICLE_DRIVER_MODES,
} from "@/lib/constants";

export const slugParamSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Invalid slug");

const emptyToUndefined = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), schema.optional());

export const vehicleFilterSchema = z.object({
  category: emptyToUndefined(z.enum(VEHICLE_CATEGORIES)),
  transmission: emptyToUndefined(z.enum(TRANSMISSION_PREFERENCES)),
  passengers: emptyToUndefined(z.coerce.number().int().min(1).max(60)),
  driverMode: emptyToUndefined(z.enum(VEHICLE_DRIVER_MODES)),
  selfDrive: emptyToUndefined(z.coerce.boolean()),
  sort: z.enum(["featured", "price_asc", "price_desc", "seats_desc"]).catch("featured"),
  q: emptyToUndefined(z.string().trim().max(80)),
});

export type VehicleFilterInput = z.infer<typeof vehicleFilterSchema>;

export const tourFilterSchema = z.object({
  vehicleType: emptyToUndefined(z.enum(VEHICLE_CATEGORIES)),
  tag: emptyToUndefined(z.string().trim().max(40)),
});

export type TourFilterInput = z.infer<typeof tourFilterSchema>;
