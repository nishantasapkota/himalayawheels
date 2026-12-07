"use client";

import { Lock } from "lucide-react";
import { useState, useTransition } from "react";
import { checkoutInquiryQuotationAction } from "@/app/account/actions";
import { Button } from "@/components/ui/button";
import { formatAud } from "@/lib/formatters";

export function InquiryQuotationCheckout({
  inquiryId,
  amountCents,
}: {
  inquiryId: string;
  amountCents: number;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleCheckout() {
    setError(null);
    startTransition(async () => {
      const res = await checkoutInquiryQuotationAction({ inquiryId });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      window.location.assign(res.checkoutUrl);
    });
  }

  return (
    <div className="space-y-3">
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}

      <Button
        type="button"
        size="lg"
        disabled={isPending}
        onClick={handleCheckout}
        className="h-12 w-full rounded-xl bg-[#3d8fce] text-[15px] font-semibold hover:bg-[#337db8]"
      >
        <Lock className="h-4 w-4" aria-hidden="true" />
        {isPending
          ? "Opening Stripe Checkout..."
          : `Proceed to Checkout — ${formatAud(amountCents)}`}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Secure AUD payment powered by Stripe. Your booking will appear in My Bookings immediately
        after payment.
      </p>
    </div>
  );
}
