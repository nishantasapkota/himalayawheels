import { eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { type ReactNode, Suspense } from "react";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { SiteRootShell } from "@/components/site-root-shell";
import { requirePageRole } from "@/server/auth/session";
import { db, schema } from "@/server/db";

export const metadata: Metadata = {
  title: {
    default: "Admin Dashboard",
    template: "%s | Himalaya Wheels Admin",
  },
  robots: { index: false, follow: false },
};

async function AdminShell({ children }: { children: ReactNode }) {
  // Authorize first so visitors who are about to be redirected never trigger admin queries.
  const session = await requirePageRole(["staff", "admin"]);
  const newInquiriesRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.inquiry)
    .where(eq(schema.inquiry.status, "new"));

  const newInquiriesCount = Number(newInquiriesRows[0]?.count ?? 0);

  return (
    <div className="flex min-h-screen flex-col bg-[#fbfcfd] lg:flex-row">
      <AdminSidebar
        userName={session.user.name}
        userRole={session.user.role}
        newInquiriesCount={newInquiriesCount}
      />
      <main className="min-w-0 flex-1 overflow-x-clip px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <SiteRootShell>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
            Loading dashboard...
          </div>
        }
      >
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </SiteRootShell>
  );
}
