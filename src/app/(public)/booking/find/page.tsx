import type { Metadata } from "next";
import Link from "next/link";
import { FindBookingForm } from "@/components/public/find-booking-form";

export const metadata: Metadata = {
  title: "Find My Booking",
  description: "Get the secure link to view or manage your Himalaya Wheels booking.",
  robots: { index: false, follow: true },
};

export default function FindBookingPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6 sm:py-20">
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
        <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-[#1f2b4d]">
          Find my booking
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Booked without an account? Enter your booking reference and email, and we&apos;ll email
          you the secure link to view or manage your booking. Your reference starts with{" "}
          <span className="font-mono">HW-</span> and is in your confirmation email.
        </p>
        <div className="mt-6">
          <FindBookingForm />
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Have an account?{" "}
          <Link
            href={`/sign-in?next=${encodeURIComponent("/account/bookings")}`}
            className="font-medium text-[#3d8fce] underline"
          >
            Sign in to see your bookings
          </Link>
        </p>
      </div>
    </div>
  );
}
