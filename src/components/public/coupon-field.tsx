"use client";

import { TicketPercent } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatAud } from "@/lib/formatters";

/** Shown when the customer typed a code but tries to pay without it being applied. */
export const COUPON_NOT_APPLIED_MESSAGE =
  "Your coupon code hasn't been applied. Apply it, or clear the box to pay the full price.";

/** Coupon entry shared by the booking form and quotation checkout. The parent owns the state. */
export function CouponField({
  value,
  onValueChange,
  applied,
  error,
  isChecking,
  disabled = false,
  onApply,
  onRemove,
}: {
  value: string;
  onValueChange: (value: string) => void;
  applied: { code: string; discountCents: number } | null;
  error: string | null;
  isChecking: boolean;
  disabled?: boolean;
  onApply: () => void;
  onRemove: () => void;
}) {
  const id = useId();
  const canApply = !disabled && !isChecking && value.trim().length > 0;

  return (
    <div>
      {applied ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 py-1.5 pl-3 pr-1.5 text-sm text-emerald-900">
          <span className="flex min-w-0 items-center gap-2">
            <TicketPercent className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <strong className="font-semibold">{applied.code}</strong> saves you{" "}
              <span className="tabular-nums">{formatAud(applied.discountCents)}</span>
            </span>
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={onRemove}
            aria-label={`Remove coupon ${applied.code}`}
            className="shrink-0 text-emerald-900 hover:bg-emerald-100"
          >
            Remove
          </Button>
        </div>
      ) : (
        <div className="space-y-1.5">
          <Label htmlFor={id} className="text-[13px] font-medium">
            Have a coupon code?
          </Label>
          <div className="flex gap-2">
            <Input
              id={id}
              value={value}
              maxLength={40}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={disabled}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(e) => onValueChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                // Enter applies the code; it must never submit the payment form.
                e.preventDefault();
                if (canApply) onApply();
              }}
              className="h-11 min-w-0 rounded-xl uppercase"
            />
            <Button
              type="button"
              variant="outline"
              disabled={!canApply}
              onClick={onApply}
              className="h-11 shrink-0 rounded-xl"
            >
              {isChecking ? "Checking..." : "Apply"}
            </Button>
          </div>
        </div>
      )}
      <p
        id={`${id}-error`}
        role="status"
        className={error && !applied ? "mt-1.5 text-xs text-destructive" : "sr-only"}
      >
        {applied ? `Coupon ${applied.code} applied.` : (error ?? "")}
      </p>
    </div>
  );
}
