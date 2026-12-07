import { XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Checkout Cancelled",
  robots: { index: false, follow: false },
};

export default function BookingCancelledPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-border bg-card p-8 text-center sm:p-10">
        <XCircle className="mx-auto h-11 w-11 text-muted-foreground" aria-hidden="true" />
        <h1 className="mt-4 font-display text-3xl font-normal tracking-[-0.02em] text-[#1f2b4d]">
          Payment checkout cancelled
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          No payment was taken and nothing was booked. You can return to the booking page to
          adjust your details and try again.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button
            asChild
            className="min-h-[44px] rounded-xl bg-[#3d8fce] px-5 hover:bg-[#337db8] active:scale-[0.98]"
          >
            <Link href="/book">Return to booking</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-[44px] rounded-xl px-5">
            <Link href="/vehicles">Browse vehicles</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
