import { Car, CheckCircle2, Plane } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FlightInquiryForm, type FlightInquiryPrefill } from "@/components/forms/flight-inquiry-form";
import { getPageContent } from "@/server/services/site-content.service";

export async function generateMetadata(): Promise<Metadata> {
  const c = await getPageContent("page.flightInquiry");
  return { title: c.metaTitle, description: c.metaDescription };
}

const POINT_ICONS = [Plane, Car, CheckCircle2];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function FlightInquiryFormLoader({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const prefill: FlightInquiryPrefill = {
    tripType: str(raw.tripType),
    from: str(raw.from),
    to: str(raw.to),
    departureDate: str(raw.departureDate),
    adults: str(raw.adults),
  };
  return <FlightInquiryForm prefill={prefill} />;
}

export default async function FlightInquiryPage({ searchParams }: { searchParams: SearchParams }) {
  const c = await getPageContent("page.flightInquiry");
  return (
    <div className="bg-white">
      <div className="mx-auto max-w-7xl px-4 pb-24 pt-14 sm:px-6 sm:pt-20 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Left: Dark-alpine flight desk panel */}
          <div className="relative overflow-hidden rounded-[28px] bg-[#0b1526] p-7 text-white sm:p-10 lg:sticky lg:top-28 lg:col-span-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#3d8fce]/25 blur-3xl"
            />
            <div className="relative space-y-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7cc0f5]">
                  {c.eyebrow}
                </p>
                <h1 className="mt-3 font-display text-4xl font-normal leading-[1.06] tracking-[-0.025em] text-white">
                  {c.heading}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-white/70">
                  {c.lead}
                </p>
              </div>

              <dl className="divide-y divide-white/10 border-t border-white/10 text-sm">
                {c.points.map((point, idx) => {
                  const Icon = POINT_ICONS[idx % POINT_ICONS.length];
                  return (
                    <div key={idx} className="flex items-start gap-3.5 py-4">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#7cc0f5]" aria-hidden="true" />
                      <div>
                        <dt className="font-semibold text-white">{point.title}</dt>
                        <dd className="mt-0.5 text-xs leading-relaxed text-white/65">{point.body}</dd>
                      </div>
                    </div>
                  );
                })}
              </dl>
            </div>
          </div>

          {/* Right: Airy form canvas */}
          <div className="rounded-[28px] bg-[#f7f9fc] p-7 sm:p-10 lg:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#3d8fce]">
              {c.formEyebrow}
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-normal tracking-[-0.02em] text-[#0b1526]">
              {c.formHeading}
            </h2>
            <p className="mt-2 mb-8 text-sm text-muted-foreground">
              {c.formLead}
            </p>
            <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white/70" />}>
              <FlightInquiryFormLoader searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  );
}
