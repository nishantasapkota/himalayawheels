import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { getPageContent } from "@/server/services/site-content.service";

type PublicClosingCtaProps = {
  eyebrow?: string;
  heading?: string;
  body?: string;
  primaryHref?: string;
  primaryLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
};

export function PublicClosingCta({
  eyebrow = "Ready for Nepal",
  heading = "Reserve your private driver in AUD",
  body = "Fixed per-vehicle pricing via Stripe Checkout, live flight tracking, and free cancellation up to 24 hours before Nepal Time pickup.",
  primaryHref = "/book",
  primaryLabel = "Book a vehicle",
  secondaryHref = "/contact",
  secondaryLabel = "Talk to dispatch",
}: PublicClosingCtaProps) {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <div className="relative overflow-hidden rounded-[28px] bg-[#0b1526] px-7 py-14 text-white sm:px-14 sm:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#3d8fce]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-[#3d8fce]/12 blur-3xl"
        />

        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7cc0f5]">
              {eyebrow}
            </p>
            <h2 className="mt-3 font-display text-3xl font-normal leading-[1.08] tracking-[-0.02em] text-white sm:text-5xl">
              {heading}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-white/70">{body}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
            <Link
              href={primaryHref}
              className="group inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-[#0b1526] transition-all duration-150 hover:bg-[#eef4fa] active:scale-[0.97]"
            >
              {primaryLabel}
              <ArrowRight className="hover-arrow-shift h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href={secondaryHref}
              className="inline-flex min-h-[48px] items-center rounded-full border border-white/20 bg-white/[0.06] px-6 text-sm font-medium text-white backdrop-blur-md transition-all duration-150 hover:bg-white/[0.12] active:scale-[0.97]"
            >
              {secondaryLabel}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The site-wide closing banner, edited under Site Content → Default closing banner. */
export async function DefaultClosingCta() {
  const c = await getPageContent("global.closingCta");
  return (
    <PublicClosingCta
      eyebrow={c.eyebrow}
      heading={c.heading}
      body={c.body}
      primaryHref={c.primary.href}
      primaryLabel={c.primary.label}
      secondaryHref={c.secondary.href}
      secondaryLabel={c.secondary.label}
    />
  );
}

/** Closing banner built from a page section's `cta*` fields. */
export function SectionClosingCta({
  c,
}: {
  c: {
    ctaEyebrow: string;
    ctaHeading: string;
    ctaBody: string;
    ctaPrimary: { label: string; href: string };
    ctaSecondary: { label: string; href: string };
  };
}) {
  return (
    <PublicClosingCta
      eyebrow={c.ctaEyebrow}
      heading={c.ctaHeading}
      body={c.ctaBody}
      primaryHref={c.ctaPrimary.href}
      primaryLabel={c.ctaPrimary.label}
      secondaryHref={c.ctaSecondary.href}
      secondaryLabel={c.ctaSecondary.label}
    />
  );
}
