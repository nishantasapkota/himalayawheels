"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelCustomerBookingAction } from "@/app/account/actions";
import { Button } from "@/components/ui/button";

export function CancelBookingButton({
  reference,
  guestToken,
}: {
  reference: string;
  guestToken?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);

  function handleCancel() {
    const confirmed = window.confirm(
      `Cancel booking ${reference}? This releases your vehicle immediately and notifies our team for any eligible AUD refund.`,
    );
    if (!confirmed) return;

    const reason = window.prompt("Optional cancellation reason:") ?? undefined;
    setFeedback(null);

    startTransition(async () => {
      const res = await cancelCustomerBookingAction({ reference, guestToken, reason });
      if (!res.ok) {
        setFeedback(res.error);
        return;
      }
      setFeedback(
        res.freeCancellationEligible
          ? "Booking cancelled within the free window. Refund queued for admin processing."
          : "Booking cancelled. Our team will follow up regarding refund eligibility.",
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-1.5">
      <Button variant="destructive" size="sm" disabled={isPending} onClick={handleCancel}>
        {isPending ? "Cancelling..." : "Cancel Booking"}
      </Button>
      {feedback ? <p className="text-xs text-muted-foreground">{feedback}</p> : null}
    </div>
  );
}
