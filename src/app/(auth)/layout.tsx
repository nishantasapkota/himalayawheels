import { Mountain } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { SiteRootShell } from "@/components/site-root-shell";
import { getSession } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Account | Himalaya Wheels",
  robots: { index: false, follow: false },
};

async function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (session?.user) {
    const isStaff = session.user.role === "admin" || session.user.role === "staff";
    redirect(isStaff ? "/admin" : "/account");
  }
  return <>{children}</>;
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <SiteRootShell>
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
        <Link href="/" className="mb-8 inline-flex items-center gap-2.5 text-foreground">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-foreground text-background">
            <Mountain className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold tracking-tight">Himalaya Wheels</span>
        </Link>
        <div className="w-full max-w-md">
          <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-secondary/50" />}>
            <RedirectIfAuthenticated>{children}</RedirectIfAuthenticated>
          </Suspense>
        </div>
      </div>
    </SiteRootShell>
  );
}
