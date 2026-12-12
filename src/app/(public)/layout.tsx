import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { type ReactNode, Suspense } from "react";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";
import { WhatsAppButton } from "@/components/public/whatsapp-button";
import { SiteRootShell } from "@/components/site-root-shell";
import { publicEnv } from "@/config/public-env";
import { getSiteSettings } from "@/server/services/cms.service";
import { getPageContent, SITE_CONTENT_TAG } from "@/server/services/site-content.service";

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_APP_URL),
  title: {
    default: "Himalaya Wheels — Private Chauffeur-Driven Journeys in Nepal",
    template: "%s | Himalaya Wheels",
  },
  description:
    "Private chauffeur-driven vehicles, fixed-rate Nepal airport transfers, and multi-day Himalayan 4WD overland tours priced and billed in AUD.",
  openGraph: {
    type: "website",
    locale: "en_AU",
    siteName: "Himalaya Wheels",
    title: "Himalaya Wheels — Private Chauffeur-Driven Journeys in Nepal",
    description:
      "Private driver-included vehicles, Nepal airport transfers, and multi-day Himalayan 4WD tours with fixed AUD pricing.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

async function getCachedLayoutData() {
  "use cache";
  cacheTag("site-settings", SITE_CONTENT_TAG);
  cacheLife("hours");
  const [settings, footer] = await Promise.all([getSiteSettings(), getPageContent("global.footer")]);
  return { settings, footer, copyrightYear: new Date().getFullYear() };
}

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const { settings, footer, copyrightYear } = await getCachedLayoutData();

  return (
    <SiteRootShell>
      <div className="flex min-h-screen flex-col bg-white">
        <Suspense fallback={<header className="sticky top-0 z-40 h-16 border-b border-border bg-card" />}>
          <SiteHeader />
        </Suspense>
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter
          settings={settings}
          copyrightYear={copyrightYear}
          tagline={footer.tagline}
          bottomNote={footer.bottomNote}
        />
        <WhatsAppButton phoneNumber={settings.whatsappNumber} />
      </div>
    </SiteRootShell>
  );
}
