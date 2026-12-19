"use client";

import { Lock } from "lucide-react";
import { useState, useTransition } from "react";
import { checkoutGuestQuotationAction } from "@/app/(public)/quote/actions";
import { checkoutInquiryQuotationAction } from "@/app/account/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatAud } from "@/lib/formatters";

export function InquiryQuotationCheckout({
  inquiryId,
  amountCents,
  needsPhone = false,
  guestToken,
}: {
  inquiryId: string;
  amountCents: number;
  /** The enquiry has no phone number on file, so ask for one before payment. */
  needsPhone?: boolean;
  /** Set on the public quotation page: pays through the emailed guest link. */
  guestToken?: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [phone, setPhone] = useState("");

  function handleCheckout() {
    setError(null);
    const customerPhone = needsPhone ? phone.trim() : undefined;
    if (needsPhone && (!customerPhone || customerPhone.length < 6)) {
      setError("Please enter a phone or WhatsApp number so our driver can reach you.");
      return;
    }
    startTransition(async () => {
      const res = guestToken
        ? await checkoutGuestQuotationAction({ inquiryId, token: guestToken, customerPhone })
        : await checkoutInquiryQuotationAction({ inquiryId, customerPhone });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      window.location.assign(res.checkoutUrl);
    });
  }

  return (
    <div className="space-y-3">
      {needsPhone ? (
        <div className="space-y-1.5">
          <Label htmlFor={`quote-phone-${inquiryId}`} className="text-[13px] font-medium">
            Phone / WhatsApp
          </Label>
          <Input
            id={`quote-phone-${inquiryId}`}
            type="tel"
            required
            minLength={6}
            maxLength={30}
            placeholder="+61 400 000 000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-11 rounded-xl tabular-nums"
          />
        </div>
      ) : null}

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
          : guestToken
            ? `Pay as guest — ${formatAud(amountCents)}`
            : `Proceed to Checkout — ${formatAud(amountCents)}`}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        {guestToken
          ? "Secure AUD payment powered by Stripe. We'll email your booking link after payment."
          : "Secure AUD payment powered by Stripe. Your booking will appear in My Bookings immediately after payment."}
      </p>
    </div>
  );
}
