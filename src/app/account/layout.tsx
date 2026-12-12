import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { AccountSidebar } from "@/components/account/account-sidebar";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";
import { SiteRootShell } from "@/components/site-root-shell";
import { requirePageUser } from "@/server/auth/session";
import { getSiteSettings } from "@/server/services/cms.service";
import { getPageContent, SITE_CONTENT_TAG } from "@/server/services/site-content.service";
import {
  countCustomerBookingsAndInquiries,
  getCustomerProfile,
} from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: {
    default: "My Account | Himalaya Wheels",
    template: "%s | My Account · Himalaya Wheels",
  },
  robots: { index: false, follow: false },
};

async function AccountDashboardShell({ children }: { children: ReactNode }) {
  const session = await requirePageUser("/sign-in?next=/account");
  if (session.user.role === "admin" || session.user.role === "staff") {
    redirect("/admin");
  }
  // The sidebar only needs counts: never load full booking/inquiry rows here.
  const [profile, counts] = await Promise.all([
    getCustomerProfile(session.user.id),
    countCustomerBookingsAndInquiries(session.user.id, session.user.email),
  ]);

  const memberSinceYear = profile?.createdAt
    ? new Intl.DateTimeFormat("en-AU", { year: "numeric", timeZone: "Asia/Kathmandu" }).format(
        profile.createdAt,
      )
    : "2026";

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <AccountSidebar
          name={profile?.name ?? session.user.name}
          email={profile?.email ?? session.user.email}
          emailVerified={profile?.emailVerified ?? session.user.emailVerified}
          role={session.user.role}
          memberSinceYear={memberSinceYear}
          bookingsCount={counts.bookings}
          inquiriesCount={counts.inquiries}
        />
        <main id="main-content" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}

function AccountShellFallback() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <div className="w-full space-y-4 lg:w-[276px] lg:shrink-0">
          <div className="h-[132px] animate-pulse rounded-2xl border border-border bg-card" />
          <div className="h-[200px] animate-pulse rounded-2xl border border-border bg-card" />
        </div>
        <div className="min-w-0 flex-1 space-y-6">
          <div className="h-32 animate-pulse rounded-2xl border border-border bg-card" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-card" />
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-card" />
          </div>
          <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      </div>
    </div>
  );
}

async function getCachedFooterData() {
  "use cache";
  cacheTag("site-settings", SITE_CONTENT_TAG);
  cacheLife("hours");
  const [settings, footer] = await Promise.all([getSiteSettings(), getPageContent("global.footer")]);
  return { settings, footer, copyrightYear: new Date().getFullYear() };
}

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const { settings, footer, copyrightYear } = await getCachedFooterData();

  return (
    <SiteRootShell>
      <div className="flex min-h-screen flex-col bg-background">
        <Suspense fallback={<header className="h-[72px] border-b border-border bg-card" />}>
          <SiteHeader />
        </Suspense>
        <div className="flex-1">
          <Suspense fallback={<AccountShellFallback />}>
            <AccountDashboardShell>{children}</AccountDashboardShell>
          </Suspense>
        </div>
        <SiteFooter
          settings={settings}
          copyrightYear={copyrightYear}
          tagline={footer.tagline}
          bottomNote={footer.bottomNote}
        />
      </div>
    </SiteRootShell>
  );
}
