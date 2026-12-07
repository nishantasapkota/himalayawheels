import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { FaqExplorer } from "@/components/public/faq-explorer";
import { PublicClosingCta } from "@/components/public/public-closing-cta";
import { listPublishedFaqs } from "@/server/services/cms.service";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description:
    "Answers to common questions about chauffeur-driven vehicle rentals, AUD Stripe payments, Nepal airport transfers, and cancellations.",
};

async function getCachedFaqs() {
  "use cache";
  cacheTag("faqs");
  cacheLife("minutes");
  return listPublishedFaqs();
}

export default async function FaqPage() {
  const faqs = await getCachedFaqs();

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left sticky editorial + dark-alpine concierge card */}
          <div className="space-y-8 lg:sticky lg:top-28 lg:col-span-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#3d8fce]">
                Support &amp; Clarity
              </p>
              <h1 className="mt-2.5 font-display text-4xl font-normal leading-[1.06] tracking-[-0.025em] text-[#0b1526] sm:text-5xl">
                Frequently asked questions
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Straight answers on licensed drivers, AUD Stripe checkout, Nepal Time scheduling,
                and free 24-hour cancellation.
              </p>
            </div>

            <div className="relative overflow-hidden rounded-[24px] bg-[#0b1526] p-6 text-white">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[#3d8fce]/25 blur-2xl"
              />
              <div className="relative space-y-3">
                <div className="inline-flex items-center gap-2 text-[11px] font-medium text-white/75">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  Kathmandu &amp; Perth dispatch
                </div>
                <h2 className="font-display text-2xl font-normal text-white">
                  Still have a question?
                </h2>
                <p className="text-xs leading-relaxed text-white/70">
                  Message our team for custom highland routes, family pickups, or domestic Nepal
                  flights.
                </p>
                <div className="flex flex-col gap-2.5 pt-2">
                  <Link
                    href="/contact"
                    className="group inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-xs font-semibold text-[#0b1526] transition-all hover:bg-[#eef4fa] active:scale-[0.97]"
                  >
                    Contact dispatch
                    <ArrowRight className="hover-arrow-shift h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/cancellation-policy"
                    className="inline-flex min-h-[38px] items-center justify-center text-xs font-medium text-white/70 transition-colors hover:text-white"
                  >
                    Read cancellation policy →
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Right interactive searchable accordion */}
          <div className="lg:col-span-8">
            <FaqExplorer items={faqs} />
          </div>
        </div>
      </div>

      <PublicClosingCta />
    </div>
  );
}
