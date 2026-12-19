import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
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
    <AuthShell>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-secondary/50" />}>
        <RedirectIfAuthenticated>{children}</RedirectIfAuthenticated>
      </Suspense>
    </AuthShell>
  );
}
