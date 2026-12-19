"use client";

import { Plus, ReceiptText, Trash2 } from "lucide-react";
import { useId, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatAud } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { InquiryQuotation, InquiryQuotationItem } from "@/server/db/schema/inquiry";

export type QuotationItemDraftRow = {
  id: string;
  name: string;
  priceAud: string;
};

export type ParsedQuotationItems =
  | { ok: true; items: InquiryQuotationItem[]; totalCents: number }
  | { ok: false; error: string };

const MAX_ITEM_CENTS = 50_000_000;
const MIN_TOTAL_CENTS = 100;
const MAX_LINE_ITEMS = 30;

const ITEM_PLACEHOLDERS = [
  "e.g. Private 4WD Land Cruiser (5 days)",
  "e.g. Airport pickup & drop-off",
  "e.g. Licensed driver, fuel & road tolls",
];

let rowCounter = 0;
function nextRowId(): string {
  rowCounter += 1;
  return `quote-item-row-${rowCounter}`;
}

function centsToAudInput(cents: number): string {
  return (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
}

/**
 * Seeds editable key-value invoice rows from an existing quotation (or 1 empty row for a new quote).
 * Legacy quotations without `items` fall back to a single row using `summaryLabel` and `amountCents`.
 */
export function createInitialQuotationItemRows(
  quotation: InquiryQuotation | null | undefined,
): QuotationItemDraftRow[] {
  if (quotation?.items && quotation.items.length > 0) {
    return quotation.items.map((item) => ({
      id: nextRowId(),
      name: item.name,
      priceAud: centsToAudInput(item.priceCents),
    }));
  }

  if (quotation) {
    return [
      {
        id: nextRowId(),
        name: quotation.summaryLabel,
        priceAud: centsToAudInput(quotation.amountCents),
      },
    ];
  }

  return [{ id: nextRowId(), name: "", priceAud: "" }];
}

/**
 * Validates and converts draft invoice rows into integer-cent `InquiryQuotationItem[]` + total.
 * Completely blank rows are ignored; at least one valid row is required and total must be >= AUD $1.00.
 */
export function parseQuotationItemRows(
  rows: readonly QuotationItemDraftRow[],
): ParsedQuotationItems {
  const items: InquiryQuotationItem[] = [];
  let totalCents = 0;

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const name = row.name.trim();
    const priceText = row.priceAud.trim();

    if (!name && !priceText) continue;

    if (!name) {
      return {
        ok: false,
        error: `Line item #${i + 1} needs an item description.`,
      };
    }

    if (!priceText) {
      return {
        ok: false,
        error: `Enter an AUD price for "${name}" (enter 0 for included items).`,
      };
    }

    const parsedAud = Number(priceText);
    if (!Number.isFinite(parsedAud) || parsedAud < 0) {
      return {
        ok: false,
        error: `Enter a valid non-negative AUD price for "${name}".`,
      };
    }

    const priceCents = Math.round(parsedAud * 100);
    if (priceCents > MAX_ITEM_CENTS) {
      return {
        ok: false,
        error: `Price for "${name}" exceeds the maximum allowed amount.`,
      };
    }

    items.push({ name, priceCents });
    totalCents += priceCents;
  }

  if (items.length === 0) {
    return {
      ok: false,
      error: "Add at least one invoice line item.",
    };
  }

  if (items.length > MAX_LINE_ITEMS) {
    return {
      ok: false,
      error: `Maximum ${MAX_LINE_ITEMS} line items per quotation.`,
    };
  }

  if (totalCents < MIN_TOTAL_CENTS) {
    return {
      ok: false,
      error: "Invoice total must be at least AUD $1.00.",
    };
  }

  if (totalCents > MAX_ITEM_CENTS) {
    return {
      ok: false,
      error: "Invoice total exceeds the maximum allowed amount.",
    };
  }

  return { ok: true, items, totalCents };
}

export function QuotationItemsField({
  rows,
  onChange,
  disabled = false,
  compact = false,
}: {
  rows: readonly QuotationItemDraftRow[];
  onChange: (next: QuotationItemDraftRow[]) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const baseId = useId();

  const { totalCents, populatedCount } = useMemo(() => {
    let sum = 0;
    let count = 0;
    for (const row of rows) {
      const trimmedPrice = row.priceAud.trim();
      const parsed = Number(trimmedPrice);
      if (trimmedPrice !== "" && Number.isFinite(parsed) && parsed >= 0) {
        sum += Math.round(parsed * 100);
        if (row.name.trim().length > 0) {
          count += 1;
        }
      }
    }
    return { totalCents: sum, populatedCount: count };
  }, [rows]);

  function handleAddRow() {
    onChange([...rows, { id: nextRowId(), name: "", priceAud: "" }]);
  }

  function handleRemoveRow(id: string) {
    if (rows.length <= 1) {
      onChange([{ id: nextRowId(), name: "", priceAud: "" }]);
      return;
    }
    onChange(rows.filter((row) => row.id !== id));
  }

  function handleRowChange(id: string, field: "name" | "priceAud", value: string) {
    onChange(rows.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  }

  return (
    <div
      role="group"
      aria-labelledby={`${baseId}-heading`}
      className={cn(
        "rounded-xl border border-border bg-card",
        compact ? "space-y-2.5 p-2.5" : "space-y-3 p-3.5",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p
            id={`${baseId}-heading`}
            className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
          >
            <ReceiptText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Invoice Line Items
          </p>
          {!compact ? (
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Add itemized descriptions and AUD prices ($0 allowed for included items). Total is
              calculated automatically.
            </p>
          ) : null}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || rows.length >= MAX_LINE_ITEMS}
          onClick={handleAddRow}
          className={cn("gap-1 text-xs", compact ? "h-7 px-2" : "h-8 px-2.5")}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add line item
        </Button>
      </div>

      <div className={cn(compact ? "space-y-2" : "space-y-2.5")}>
        {rows.map((row, idx) => {
          const parsedAud = Number(row.priceAud);
          const validCents =
            row.priceAud.trim() !== "" && Number.isFinite(parsedAud) && parsedAud >= 0
              ? Math.round(parsedAud * 100)
              : null;
          const placeholder = ITEM_PLACEHOLDERS[idx % ITEM_PLACEHOLDERS.length];

          return (
            <div
              key={row.id}
              className={cn(
                "grid items-end rounded-lg border border-border/80 bg-secondary/20",
                compact
                  ? "grid-cols-[1fr_92px_auto] gap-1.5 p-2"
                  : "gap-2 p-2.5 sm:grid-cols-[1fr_144px_auto]",
              )}
            >
              <div className="min-w-0 space-y-1">
                <Label
                  htmlFor={`${baseId}-name-${idx}`}
                  className={cn(
                    "font-medium text-foreground/80",
                    compact ? "text-[11px]" : "text-xs",
                  )}
                >
                  Item / Description
                </Label>
                <Input
                  id={`${baseId}-name-${idx}`}
                  type="text"
                  maxLength={160}
                  disabled={disabled}
                  placeholder={placeholder}
                  value={row.name}
                  onChange={(e) => handleRowChange(row.id, "name", e.target.value)}
                  className={cn("bg-card", compact ? "h-8 text-xs" : "h-9 text-sm")}
                />
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor={`${baseId}-price-${idx}`}
                  className={cn(
                    "block truncate font-medium text-foreground/80",
                    compact ? "text-[11px]" : "text-xs",
                  )}
                >
                  {compact
                    ? "AUD $"
                    : `Price (AUD $)${validCents === 0 ? " · Included" : ""}`}
                </Label>
                <Input
                  id={`${baseId}-price-${idx}`}
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  disabled={disabled}
                  placeholder="0"
                  value={row.priceAud}
                  onChange={(e) => handleRowChange(row.id, "priceAud", e.target.value)}
                  className={cn("bg-card tabular-nums", compact ? "h-8 text-xs" : "h-9 text-sm")}
                />
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || (rows.length === 1 && !row.name && !row.priceAud)}
                onClick={() => handleRemoveRow(row.id)}
                aria-label={`Remove line item ${row.name.trim() || idx + 1}`}
                className={cn(
                  "px-2 text-muted-foreground hover:text-destructive",
                  compact ? "h-8 w-8 p-0" : "h-9 w-9 p-0",
                )}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          );
        })}
      </div>

      <div
        aria-live="polite"
        className={cn(
          "flex items-center justify-between gap-2 border-t border-border/80 pt-2.5",
          compact ? "text-xs" : "text-sm",
        )}
      >
        <div>
          <span className="font-semibold text-foreground">Invoice Total (AUD)</span>
          {populatedCount > 0 ? (
            <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">
              ({populatedCount} {populatedCount === 1 ? "item" : "items"})
            </span>
          ) : null}
        </div>
        <span
          className={cn(
            "font-bold text-foreground tabular-nums",
            compact ? "text-sm" : "text-base",
          )}
        >
          {formatAud(totalCents)}
        </span>
      </div>
    </div>
  );
}
