"use client";

import {
  Calendar,
  CalendarHeart,
  Car,
  ClipboardList,
  Compass,
  ExternalLink,
  FileText,
  GalleryHorizontal,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Mountain,
  PanelsTopLeft,
  Percent,
  PlaneLanding,
  ReceiptText,
  Settings,
  TicketPercent,
  UserCog,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminNotificationsBell } from "@/components/admin/admin-notifications-bell";
import { authClient } from "@/lib/auth-client";
import { PRICING_RULES_ENABLED, type UserRole } from "@/lib/constants";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  adminOnly: boolean;
  badgeKey?: "newInquiries";
};

const NAV_GROUPS: readonly {
  title: string;
  adminOnly?: boolean;
  items: readonly NavItem[];
}[] = [
  {
    title: "Operations",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard, adminOnly: false },
      {
        href: "/admin/inquiries",
        label: "Inquiries",
        icon: Inbox,
        adminOnly: false,
        badgeKey: "newInquiries",
      },
      { href: "/admin/quotations", label: "Quotations", icon: ReceiptText, adminOnly: false },
      { href: "/admin/bookings", label: "Bookings", icon: ClipboardList, adminOnly: false },
      { href: "/admin/calendar", label: "Calendar", icon: Calendar, adminOnly: false },
      {
        href: "/admin/holidays",
        label: "Holidays & Seasons",
        icon: CalendarHeart,
        adminOnly: true,
      },
    ],
  },
  {
    title: "Catalog",
    items: [
      { href: "/admin/vehicles", label: "Vehicles", icon: Car, adminOnly: false },
      { href: "/admin/tours", label: "Tour Packages", icon: Compass, adminOnly: false },
      { href: "/admin/transfers", label: "Airport Transfers", icon: PlaneLanding, adminOnly: false },
    ],
  },
  {
    title: "Content",
    items: [
      { href: "/admin/content", label: "Site Content", icon: PanelsTopLeft, adminOnly: false },
      {
        href: "/admin/carousel",
        label: "Homepage Carousel",
        icon: GalleryHorizontal,
        adminOnly: false,
      },
      { href: "/admin/cms", label: "FAQ & Guides", icon: FileText, adminOnly: false },
    ],
  },
  {
    title: "Administration",
    adminOnly: true,
    items: [
      ...(PRICING_RULES_ENABLED
        ? [{ href: "/admin/pricing", label: "Pricing Rules", icon: Percent, adminOnly: true }]
        : []),
      { href: "/admin/coupons", label: "Coupons", icon: TicketPercent, adminOnly: true },
      { href: "/admin/customers", label: "Users & Roles", icon: Users, adminOnly: true },
      { href: "/admin/settings", label: "Settings", icon: Settings, adminOnly: true },
      { href: "/admin/profile", label: "Profile & Security", icon: UserCog, adminOnly: true },
      { href: "/admin/audit-log", label: "Audit Log", icon: History, adminOnly: true },
    ],
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AdminSidebar({
  userName,
  userRole,
  newInquiriesCount = 0,
}: {
  userName: string;
  userRole: UserRole;
  newInquiriesCount?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleGroups = NAV_GROUPS.filter((g) => !g.adminOnly || userRole === "admin");

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  }

  function renderNavGroups(onNavigate?: () => void) {
    return (
      <nav aria-label="Admin navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {visibleGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/75">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items
                .filter((item) => !item.adminOnly || userRole === "admin")
                .map(({ href, label, icon: Icon, badgeKey }) => {
                  const active =
                    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
                  const count = badgeKey === "newInquiries" ? newInquiriesCount : 0;

                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-medium tracking-[-0.01em] transition-[transform,background-color,color,box-shadow] duration-150 ease-out active:scale-[0.98] motion-reduce:active:scale-100 motion-reduce:transition-none",
                        active
                          ? "bg-white text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-black/[0.06]"
                          : "text-foreground/70 hover:bg-black/[0.04] hover:text-foreground",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={cn(
                            "h-[16px] w-[16px] shrink-0 transition-colors",
                            active
                              ? "text-primary"
                              : "text-muted-foreground group-hover:text-foreground/80",
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate">{label}</span>
                      </span>
                      {count > 0 ? (
                        <span
                          className={cn(
                            "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                            active
                              ? "bg-primary text-primary-foreground"
                              : "bg-primary/12 text-primary",
                          )}
                        >
                          {count > 99 ? "99+" : count}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>
    );
  }

  return (
    <>
      {/* Mobile / Tablet Sticky Header */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-black/[0.06] bg-white/85 px-4 backdrop-blur-xl lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-black/[0.08] bg-white text-foreground shadow-2xs active:scale-[0.96] motion-reduce:active:scale-100"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
          <Link href="/admin" className="flex items-center gap-2 text-foreground">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1f2b4d] text-white shadow-2xs">
              <Mountain className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-[-0.015em]">Himalaya Wheels</span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <AdminNotificationsBell />
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
          className="fixed inset-0 z-50 flex bg-black/40 backdrop-blur-[2px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="flex h-full w-72 max-w-[85vw] flex-col bg-[#f5f6f8] shadow-2xl ring-1 ring-black/[0.08]">
            <div className="flex h-14 items-center justify-between border-b border-black/[0.06] px-4">
              <span className="text-sm font-semibold tracking-[-0.015em] text-foreground">
                Navigation
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-black/[0.05] hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {renderNavGroups(() => setMobileMenuOpen(false))}
            <div className="border-t border-black/[0.06] p-3">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5 ring-1 ring-black/[0.05]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1f2b4d] text-xs font-semibold text-white">
                    {getInitials(userName)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{userName}</p>
                    <p className="text-[11px] capitalize text-muted-foreground">{userRole}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Desktop Translucent macOS-Style Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[260px] lg:shrink-0 lg:flex-col lg:border-r lg:border-black/[0.06] lg:bg-[#f5f6f8]/90 lg:backdrop-blur-xl">
        {/* Brand & Notification Bell Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-black/[0.05] px-4">
          <Link
            href="/admin"
            className="flex items-center gap-2.5 text-foreground transition-opacity hover:opacity-85"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#1f2b4d] text-white shadow-xs">
              <Mountain className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <p className="text-[13.5px] font-semibold tracking-[-0.02em] text-foreground">
                Himalaya Wheels
              </p>
              <p className="text-[11px] text-muted-foreground">Operations</p>
            </div>
          </Link>
          <AdminNotificationsBell />
        </div>

        {/* Grouped Navigation */}
        {renderNavGroups()}

        {/* Account Footer */}
        <div className="mt-auto shrink-0 border-t border-black/[0.05] p-3">
          <div className="rounded-2xl bg-white/90 p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1f2b4d] text-xs font-semibold text-white">
                {getInitials(userName)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold tracking-[-0.01em] text-foreground">
                  {userName}
                </p>
                <p className="text-[11px] capitalize text-muted-foreground">{userRole}</p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 border-t border-black/[0.05] pt-2.5">
              <Link
                href="/"
                className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-secondary/70 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary active:scale-[0.98] motion-reduce:active:scale-100"
              >
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                Public site
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive active:scale-[0.96] motion-reduce:active:scale-100"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
