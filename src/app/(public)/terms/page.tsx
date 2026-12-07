import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Booking terms for chauffeur-driven vehicle rentals, transfers, and tours with Himalaya Wheels.",
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <header className="border-b border-border pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#3d8fce]">
          Legal &amp; Terms
        </p>
        <h1 className="mt-2 font-display text-4xl font-normal leading-[1.08] tracking-[-0.02em] text-[#1f2b4d]">
          Terms &amp; Conditions
        </h1>
        <p className="mt-3 text-sm text-muted-foreground tabular-nums">Effective date: 2026</p>
      </header>

      <div className="mt-8 divide-y divide-border text-sm leading-7 text-foreground/90">
        <section className="py-6 first:pt-0">
          <h2 className="font-display text-2xl font-normal text-[#1f2b4d]">
            1. Chauffeur-driven service
          </h2>
          <p className="mt-2.5">
            Every vehicle hired through Himalaya Wheels is supplied with a licensed local driver.
            Self-drive hire is not offered. Drivers operate in accordance with Nepalese road and
            safety regulations.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-2xl font-normal text-[#1f2b4d]">
            2. Pricing &amp; confirmation
          </h2>
          <p className="mt-2.5">
            All prices are quoted and charged in Australian Dollars (AUD). Submitting a booking
            opens a secure Stripe Checkout, which stays open for a limited time. A booking is
            confirmed only once Stripe payment succeeds.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-2xl font-normal text-[#1f2b4d]">
            3. Operational timezone &amp; cancellations
          </h2>
          <p className="mt-2.5">
            All pickup times, return times, and cancellation cut-offs are measured in Nepal Time
            (Asia/Kathmandu, UTC+05:45). See our{" "}
            <Link
              href="/cancellation-policy"
              className="font-medium text-[#3d8fce] hover:underline"
            >
              Cancellation &amp; Refund Policy
            </Link>{" "}
            for refund eligibility.
          </p>
        </section>
      </div>
    </article>
  );
}
