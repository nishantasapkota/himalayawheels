import { formatAud } from "@/lib/formatters";

function formatValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(formatValue);
  if (value && typeof value === "object") {
    return auditMetadataForDisplay(value as Record<string, unknown>);
  }
  return value;
}

/** Percent types hold `value / percentScale` percent; fixed types hold AUD cents. */
function formatAdjustment(type: unknown, value: unknown, percentScale: number): unknown {
  if (typeof value !== "number") return value;
  if (type === "fixed") return formatAud(value);
  if (type === "percent") return `${value / percentScale}%`;
  return value;
}

/**
 * Audit entries store money as integer cents. This rewrites them for the admin screen, so
 * `{ dailyPriceCents: 12500 }` reads `{ dailyPrice: "AUD $125" }`. Stored entries don't change.
 */
export function auditMetadataForDisplay(
  metadata: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(metadata).map(([key, value]) => {
      if (key.endsWith("Cents") && typeof value === "number") {
        return [key.slice(0, -"Cents".length), formatAud(value)];
      }
      if (key === "discountValue") return [key, formatAdjustment(metadata.discountType, value, 1)];
      if (key === "adjustmentValue") {
        return [key, formatAdjustment(metadata.adjustmentType, value, 100)];
      }
      return [key, formatValue(value)];
    }),
  );
}
