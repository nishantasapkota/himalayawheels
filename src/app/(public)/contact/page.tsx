import { Clock, Mail, MapPin, MessageCircle, Phone, Plane } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { ContactForm } from "@/components/forms/contact-form";
import { buildWhatsAppUrl } from "@/lib/formatters";
import { getSiteSettings } from "@/server/services/cms.service";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Get in touch with Himalaya Wheels for Nepal vehicle bookings, custom itineraries, or domestic flight inquiries.",
};

async function getCachedSettings() {
  "use cache";
  cacheTag("site-settings");
  cacheLife("hours");
  return getSiteSettings();
}

export default async function ContactPage() {
  const settings = await getCachedSettings();
  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    "Hi Himalaya Wheels, I have an enquiry about Nepal transport.",
  );

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-7xl px-4 pb-24 pt-14 sm:px-6 sm:pt-20 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Left: Dark-alpine concierge panel */}
          <div className="relative overflow-hidden rounded-[28px] bg-[#0b1526] p-7 text-white sm:p-10 lg:sticky lg:top-28 lg:col-span-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#3d8fce]/25 blur-3xl"
            />
            <div className="relative space-y-6">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-[11px] font-medium text-white/85">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  Dispatch active · NPT (UTC+05:45)
                </div>
                <h1 className="mt-4 font-display text-4xl font-normal leading-[1.06] tracking-[-0.025em] text-white">
                  Contact Himalaya Wheels
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-white/70">
                  Advice on mountain 4WDs, multi-day overland routes, or coordinating airport
                  pickups for family arriving in Nepal.
                </p>
              </div>

              <dl className="divide-y divide-white/10 border-y border-white/10 text-sm">
                <div className="flex items-start gap-3.5 py-4">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#7cc0f5]" aria-hidden="true" />
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.12em] text-white/50">Email</dt>
                    <dd className="mt-0.5 font-medium text-white">
                      <a href={`mailto:${settings.contactEmail}`} className="hover:underline">
                        {settings.contactEmail}
                      </a>
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 py-4">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#7cc0f5]" aria-hidden="true" />
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.12em] text-white/50">
                      Phone / WhatsApp
                    </dt>
                    <dd className="mt-0.5 font-medium text-white tabular-nums">
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline"
                      >
                        {settings.contactPhone}
                      </a>
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 py-4">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#7cc0f5]" aria-hidden="true" />
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.12em] text-white/50">
                      Offices
                    </dt>
                    <dd className="mt-0.5 text-white/90">{settings.businessAddress}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 py-4">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#7cc0f5]" aria-hidden="true" />
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.12em] text-white/50">Hours</dt>
                    <dd className="mt-0.5 text-white/90">
                      Daily 08:00 – 19:00 Nepal Time (24/7 for active pickups)
                    </dd>
                  </div>
                </div>
              </dl>

              <div className="flex flex-col gap-2.5 pt-1">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#0b1526] transition-all hover:bg-[#eef4fa] active:scale-[0.97]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Chat on WhatsApp
                </a>
                <Link
                  href="/flight-inquiry"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-white/18 bg-white/[0.06] px-5 text-sm font-medium text-white transition-all hover:bg-white/[0.12] active:scale-[0.97]"
                >
                  <Plane className="h-4 w-4" aria-hidden="true" />
                  Nepal flight inquiry
                </Link>
              </div>
            </div>
          </div>

          {/* Right: Airy pure-white form canvas */}
          <div className="rounded-[28px] bg-[#f7f9fc] p-7 sm:p-10 lg:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#3d8fce]">
              Direct Message
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-normal tracking-[-0.02em] text-[#0b1526]">
              Send a message to dispatch
            </h2>
            <p className="mt-2 mb-8 text-sm text-muted-foreground">
              We reply within a few hours during Nepal Time dispatch hours.
            </p>
            <ContactForm />
          </div>
        </div>
      </div>
    </div>
  );
}
