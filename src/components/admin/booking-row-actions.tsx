"use client";

import { AlertTriangle } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import {
  createBalanceLinkAction,
  refundBookingAction,
  resendBookingLinkAction,
  updateBookingStatusAction,
} from "@/app/admin/actions";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BookingStatus, UserRole } from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import { cn } from "@/lib/utils";

const REFUND_REASON_PRESETS = [
  "Customer cancelled within free cancellation window",
  "Trip rescheduled or itinerary changed",
  "Duplicate payment",
  "Agreed partial adjustment",
] as const;

export function BookingRowActions({
  bookingId,
  reference,
  status,
  hasBalance,
  canRefund,
  refundableCents,
  canResendLink,
  userRole,
}: {
  bookingId: string;
  reference: string;
  status: BookingStatus;
  hasBalance: boolean;
  canRefund: boolean;
  refundableCents: number;
  canResendLink: boolean;
  userRole: UserRole;
}) {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [paymentLink, setPaymentLink] = useState<string | null>(null);

  // Refund drawer state
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundType, setRefundType] = useState<"full" | "partial">("full");
  const [partialAud, setPartialAud] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refundError, setRefundError] = useState<string | null>(null);
  // New for each opening of the refund form; resubmitting the same form reuses it, so Stripe
  // treats the repeat as the same refund.
  const [refundRequestId, setRefundRequestId] = useState("");

  function handleStatus(nextStatus: "confirmed" | "completed" | "cancelled") {
    setMessage(null);
    startTransition(async () => {
      const res = await updateBookingStatusAction({
        bookingId,
        status: nextStatus,
      });
      setMessage(res.ok ? `Updated to ${nextStatus}.` : res.error);
    });
  }

  function handleBalanceLink() {
    setMessage(null);
    startTransition(async () => {
      const res = await createBalanceLinkAction({ bookingId });
      if (!res.ok) {
        setMessage(res.error);
        return;
      }
      setPaymentLink(res.data.checkoutUrl);
      setMessage("Balance payment link created.");
    });
  }

  function handleResendLink() {
    setMessage(null);
    startTransition(async () => {
      const res = await resendBookingLinkAction({ bookingId });
      setMessage(
        res.ok ? `Booking link sent to ${res.data.sentTo}.` : res.error,
      );
    });
  }

  function openRefundDrawer() {
    setRefundError(null);
    setRefundType("full");
    setPartialAud(
      (refundableCents / 100).toFixed(refundableCents % 100 === 0 ? 0 : 2),
    );
    setRefundReason("");
    setRefundRequestId(crypto.randomUUID());
    setRefundOpen(true);
  }

  function handleRefundSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setRefundError(null);

    const trimmedReason = refundReason.trim();
    if (trimmedReason.length < 3) {
      setRefundError(
        "Please enter a short refund reason (at least 3 characters).",
      );
      return;
    }

    let amountCents: number | undefined;
    if (refundType === "partial") {
      const parsedCents = Math.round(Number(partialAud) * 100);
      if (
        !Number.isFinite(parsedCents) ||
        parsedCents < 1 ||
        parsedCents > refundableCents
      ) {
        setRefundError(
          `Enter an amount between A$0.01 and ${formatAud(refundableCents)}.`,
        );
        return;
      }
      amountCents = parsedCents;
    }

    startTransition(async () => {
      const res = await refundBookingAction({
        bookingId,
        requestId: refundRequestId,
        amountCents,
        reason: trimmedReason,
      });
      if (!res.ok) {
        setRefundError(res.error);
        return;
      }
      setRefundOpen(false);
      setMessage(
        res.data.alreadyIssued
          ? `This refund was already issued (${res.data.refundId}). No new refund was made.`
          : `Refund issued (${res.data.refundId}).`,
      );
    });
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap justify-end gap-1.5">
        {status === "confirmed" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => handleStatus("completed")}
            className="h-8 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
          >
            Complete
          </Button>
        ) : null}

        {status === "pending_payment" || status === "confirmed" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => handleStatus("cancelled")}
            className="h-8 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
          >
            Cancel
          </Button>
        ) : null}

        {hasBalance && status === "confirmed" ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={isPending}
            onClick={handleBalanceLink}
            className="h-8 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
          >
            Balance link
          </Button>
        ) : null}

        {canResendLink ? (
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={handleResendLink}
            className="h-8 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
          >
            Resend booking link
          </Button>
        ) : null}

        {userRole === "admin" && canRefund ? (
          <Button
            size="sm"
            variant="destructive"
            disabled={isPending}
            onClick={openRefundDrawer}
            className="h-8 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
          >
            Refund
          </Button>
        ) : null}
      </div>

      {paymentLink ? (
        <a
          href={paymentLink}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-primary underline"
        >
          Open Stripe balance link
        </a>
      ) : null}

      {message ? (
        <span className="text-xs text-muted-foreground">{message}</span>
      ) : null}

      <AdminDrawer
        open={refundOpen}
        onClose={() => setRefundOpen(false)}
        title={`Refund Booking ${reference}`}
        subtitle={`Maximum refundable: ${formatAud(refundableCents)}`}
      >
        <form onSubmit={handleRefundSubmit} className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-amber-900">
                Stripe Refund Confirmation
              </p>
              <p className="mt-0.5 leading-relaxed">
                This immediately initiates a refund back to the customer&apos;s
                original card via Stripe and records your reason in the Audit
                Log.
              </p>
            </div>
          </div>

          {/* Full vs Partial toggle */}
          <div className="space-y-2">
            <Label className="text-xs font-medium">Refund amount</Label>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted/80 p-1 ring-1 ring-border/70">
              <button
                type="button"
                onClick={() => setRefundType("full")}
                className={cn(
                  "cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
                  refundType === "full"
                    ? "bg-card text-foreground shadow-2xs ring-1 ring-black/5"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Full ({formatAud(refundableCents)})
              </button>
              <button
                type="button"
                onClick={() => setRefundType("partial")}
                className={cn(
                  "cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
                  refundType === "partial"
                    ? "bg-card text-foreground shadow-2xs ring-1 ring-black/5"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Partial amount
              </button>
            </div>

            {refundType === "partial" ? (
              <div className="pt-1.5 space-y-1.5">
                <Label htmlFor={`refund-amt-${bookingId}`} className="text-xs">
                  Partial refund amount (AUD $)
                </Label>
                <Input
                  id={`refund-amt-${bookingId}`}
                  type="number"
                  min="0.01"
                  max={(refundableCents / 100).toFixed(2)}
                  step="0.01"
                  required
                  value={partialAud}
                  onChange={(e) => setPartialAud(e.target.value)}
                  className="h-10 rounded-xl tabular-nums"
                />
              </div>
            ) : null}
          </div>

          {/* Quick reason chips + textarea */}
          <div className="space-y-2">
            <Label
              htmlFor={`refund-reason-${bookingId}`}
              className="text-xs font-medium"
            >
              Refund reason
            </Label>
            <div className="flex flex-wrap gap-1.5">
              {REFUND_REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRefundReason(preset)}
                  className="cursor-pointer rounded-full border border-border bg-secondary/40 px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  {preset}
                </button>
              ))}
            </div>
            <textarea
              id={`refund-reason-${bookingId}`}
              rows={3}
              required
              minLength={3}
              maxLength={300}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Explain why this refund is being issued..."
              className="w-full rounded-xl border border-input bg-card p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          {refundError ? (
            <div
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
            >
              {refundError}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setRefundOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending
                ? "Processing refund..."
                : refundType === "full"
                  ? `Refund ${formatAud(refundableCents)}`
                  : "Issue partial refund"}
            </Button>
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
