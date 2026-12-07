"use client";

import {
  CalendarRange,
  CheckCircle2,
  LayoutGrid,
  LogOut,
  Plane,
  Plus,
  Shield,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { UserRole } from "@/lib/constants";
import { cn } from "@/lib/utils";

type AccountSidebarProps = {
  name: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  memberSinceYear: string;
  bookingsCount: number;
  inquiriesCount: number;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "HW";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function AccountSidebar({
  name,
  email,
  emailVerified,
  role,
  memberSinceYear,
  bookingsCount,
  inquiriesCount,
}: AccountSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const initials = getInitials(name);
  const isStaff = role === "admin" || role === "staff";

  const navItems = [
    { href: "/account", label: "Overview", icon: LayoutGrid, count: null as number | null },
    { href: "/account/bookings", label: "My Bookings", icon: CalendarRange, count: bookingsCount },
    { href: "/account/inquiries", label: "Inquiries", icon: Plane, count: inquiriesCount },
    { href: "/account/profile", label: "Profile & Security", icon: UserRound, count: null as number | null },
  ];

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      router.push("/sign-in");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <aside className="w-full lg:w-[276px] lg:shrink-0">
      <div className="lg:sticky lg:top-[96px] space-y-4">
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-3.5">
            <div
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1f2b4d] font-display text-base font-semibold tracking-tight text-white"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-[#1f2b4d]">{name}</p>
              <p className="truncate text-xs text-muted-foreground">{email}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/80 pt-3.5 text-xs text-muted-foreground">
            {emailVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Verified
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800">
                Unverified email
              </span>
            )}
            <span className="text-border" aria-hidden="true">
              ·
            </span>
            <span className="tabular-nums">Member since {memberSinceYear}</span>
          </div>
        </div>

        <nav
          aria-label="Account sections"
          className="rounded-2xl border border-border bg-card p-2"
        >
          <div className="flex gap-1 overflow-x-auto lg:flex-col">
            {navItems.map(({ href, label, icon: Icon, count }) => {
              const active = href === "/account" ? pathname === "/account" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex min-h-[44px] shrink-0 items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150",
                    active
                      ? "bg-[#1f2b4d] text-white"
                      : "text-[#1f2b4d]/80 hover:bg-secondary/80 hover:text-[#1f2b4d]",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        active ? "text-white" : "text-muted-foreground group-hover:text-[#1f2b4d]",
                      )}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </span>
                  {count !== null && count > 0 ? (
                    <span
                      className={cn(
                        "inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                        active
                          ? "bg-white/15 text-white"
                          : "bg-secondary text-[#1f2b4d]",
                      )}
                    >
                      {count}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="hidden rounded-2xl border border-border bg-card p-3 space-y-2 lg:block">
          <Link
            href="/book"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#3d8fce] px-4 py-2.5 text-sm font-medium text-white transition-all duration-150 hover:bg-[#337db8] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Book a vehicle
          </Link>

          {isStaff ? (
            <Link
              href="/admin"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-[#1f2b4d] transition-colors hover:bg-secondary"
            >
              <Shield className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Staff dashboard
            </Link>
          ) : null}

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-[#1f2b4d] disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {signingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </div>
    </aside>
  );
}
