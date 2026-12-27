import { Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { buildWhatsAppUrl } from "@/lib/formatters";
import type { SiteSettingsPublic } from "@/server/services/cms.service";

export function SiteFooter({
  settings,
  copyrightYear,
  tagline,
  bottomNote,
}: {
  settings: SiteSettingsPublic;
  copyrightYear: number;
  tagline: string;
  bottomNote: string;
}) {
  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    "Hi Himalaya Wheels, I have a question about booking transport in Nepal.",
  );

  return (
    <footer className="mt-auto border-t border-border bg-[#141819] text-[#f5f0e8]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="space-y-4 md:col-span-4">
            <Link
              href="/"
              aria-label="Himalaya Wheels — Home"
              className="inline-flex items-center rounded-lg bg-white px-3 py-1.5"
            >
              <img
                src="/images/logo.png"
                alt="Himalaya Wheels"
                width={89}
                height={48}
                className="h-11 w-auto"
              />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-[#c9c2b8]">{tagline}</p>
          </div>

          <div className="md:col-span-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9b948a]">
              Journeys
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[#ddd6cc]">
              <li>
                <Link href="/vehicles" className="transition-colors hover:text-white">
                  Fleet With Driver
                </Link>
              </li>
              <li>
                <Link href="/airport-transfer" className="transition-colors hover:text-white">
                  Airport Transfers
                </Link>
              </li>
              <li>
                <Link href="/tours" className="transition-colors hover:text-white">
                  Multi-Day Tours
                </Link>
              </li>
              <li>
                <Link href="/flight-inquiry" className="transition-colors hover:text-white">
                  Flight Inquiry
                </Link>
              </li>
              <li>
                <Link href="/book" className="transition-colors hover:text-white">
                  Book Online
                </Link>
              </li>
              <li>
                <Link href="/booking/find" className="transition-colors hover:text-white">
                  Find My Booking
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9b948a]">
              Information
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[#ddd6cc]">
              <li>
                <Link href="/travel-guide" className="transition-colors hover:text-white">
                  Nepal Travel Journal
                </Link>
              </li>
              <li>
                <Link href="/faq" className="transition-colors hover:text-white">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link href="/cancellation-policy" className="transition-colors hover:text-white">
                  Cancellation &amp; Refunds
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="transition-colors hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="transition-colors hover:text-white">
                  Terms &amp; Conditions
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9b948a]">
              Concierge
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-[#ddd6cc]">
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#9b948a]" aria-hidden="true" />
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="min-w-0 break-words transition-colors hover:text-white"
                >
                  {settings.contactEmail}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#9b948a]" aria-hidden="true" />
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  {settings.contactPhone} (WhatsApp)
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9b948a]" aria-hidden="true" />
                <span>{settings.businessAddress}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-[#9b948a] sm:flex-row sm:items-center">
          <p>© {copyrightYear} Himalaya Wheels. All rights reserved.</p>
          <p>{bottomNote}</p>
        </div>
      </div>
    </footer>
  );
}
