import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { getSiteSettings } from "@/server/services/cms.service";

export const metadata: Metadata = {
  title: "Cancellation & Refund Policy",
  description: "Free cancellation window and AUD refund process for Himalaya Wheels bookings.",
};

async function getCachedSettings() {
  "use cache";
  cacheTag("site-settings");
  cacheLife("hours");
  return getSiteSettings();
}

export default async function CancellationPolicyPage() {
  const settings = await getCachedSettings();

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <header className="border-b border-border pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#3d8fce]">
          Booking Terms
        </p>
        <h1 className="mt-2 font-display text-4xl font-normal leading-[1.08] tracking-[-0.02em] text-[#1f2b4d]">
          Cancellation &amp; Refund Policy
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          All cancellation windows are evaluated in Nepal Time (Asia/Kathmandu, UTC+05:45).
        </p>
      </header>

      <div className="mt-8 divide-y divide-border text-sm leading-7 text-foreground/90">
        <section className="py-6 first:pt-0">
          <h2 className="font-display text-2xl font-normal text-[#1f2b4d]">
            1. Free cancellation up to {settings.freeCancellationHours} hours before pickup
          </h2>
          <p className="mt-2.5">
            You may cancel a confirmed booking at no charge up to{" "}
            <strong className="font-semibold text-[#1f2b4d]">
              {settings.freeCancellationHours} hours
            </strong>{" "}
            before your scheduled pickup time in Nepal Time (Asia/Kathmandu, UTC+05:45).
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-2xl font-normal text-[#1f2b4d]">
            2. How refunds are issued
          </h2>
          <p className="mt-2.5">
            Use the secure booking link in your confirmation email (or your{" "}
            <Link href="/account/bookings" className="font-medium text-[#3d8fce] hover:underline">
              account dashboard
            </Link>
            ) to submit a cancellation. Your cancellation timestamp is recorded immediately to lock
            in free-window eligibility, and our team processes approved AUD refunds back to your
            original Stripe payment method.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-2xl font-normal text-[#1f2b4d]">
            3. Late cancellations &amp; flight changes
          </h2>
          <p className="mt-2.5">
            Cancellations made less than {settings.freeCancellationHours} hours before pickup may be
            subject to driver and vehicle dispatch costs.{" "}
            <Link href="/contact" className="font-medium text-[#3d8fce] hover:underline">
              Contact our dispatch team
            </Link>{" "}
            if your flight or itinerary changes unexpectedly — we will always do our best to
            reschedule.
          </p>
        </section>
      </div>
    </article>
  );
}
