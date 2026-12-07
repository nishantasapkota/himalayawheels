import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Himalaya Wheels collects, uses, and protects your booking information.",
};

export default function PrivacyPolicyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <header className="border-b border-border pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#3d8fce]">
          Legal &amp; Privacy
        </p>
        <h1 className="mt-2 font-display text-4xl font-normal leading-[1.08] tracking-[-0.02em] text-[#1f2b4d]">
          Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-muted-foreground tabular-nums">Effective date: 2026</p>
      </header>

      <div className="mt-8 divide-y divide-border text-sm leading-7 text-foreground/90">
        <section className="py-6 first:pt-0">
          <h2 className="font-display text-2xl font-normal text-[#1f2b4d]">
            1. Information we collect
          </h2>
          <p className="mt-2.5">
            When you make a booking or inquiry, we collect only the details needed to coordinate
            your transport in Nepal: your name, email address, phone/WhatsApp number, pickup and
            drop-off locations, travel dates, passenger count, and optional flight number.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-2xl font-normal text-[#1f2b4d]">
            2. Payment card security
          </h2>
          <p className="mt-2.5">
            All online payments are processed exclusively through hosted Stripe Checkout in
            Australian Dollars (AUD). Himalaya Wheels never collects, processes, or stores your
            payment card numbers.
          </p>
        </section>

        <section className="py-6">
          <h2 className="font-display text-2xl font-normal text-[#1f2b4d]">
            3. Data minimization &amp; retention
          </h2>
          <p className="mt-2.5">
            We do not collect passport or government ID numbers for standard driver-included rentals
            or airport transfers. Booking records and receipts are retained solely for trip
            fulfilment, accounting, and customer support. Questions?{" "}
            <Link href="/contact" className="font-medium text-[#3d8fce] hover:underline">
              Contact our team
            </Link>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
