"use client";

import { ChevronDown, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/tours", label: "Tours" },
  { href: "/airport-transfer", label: "Transfers" },
  { href: "/travel-guide", label: "Guides" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
] as const;

const VEHICLE_MENU_COLUMNS = [
  {
    heading: "Vehicle hire",
    links: [
      {
        href: "/vehicles",
        title: "All vehicles",
        desc: "Sedans, 4WDs, vans, and minibuses",
      },
      {
        href: "/vehicles?category=jeep_4wd",
        title: "Mountain 4WD fleet",
        desc: "High-clearance diesel for passes",
      },
      {
        href: "/vehicles?category=ev",
        title: "Valley electric SUV",
        desc: "Kathmandu, Patan, and Bhaktapur",
      },
    ],
  },
  {
    heading: "Fixed corridors",
    links: [
      {
        href: "/airport-transfer",
        title: "Airport transfers",
        desc: "KTM, PKR, and BWA fixed AUD rates",
      },
      {
        href: "/tours",
        title: "Multi-day overland tours",
        desc: "Pokhara, Chitwan, and Upper Mustang",
      },
      {
        href: "/flight-inquiry",
        title: "Nepal flight inquiry",
        desc: "Domestic flights alongside road legs",
      },
    ],
  },
  {
    heading: "Planning",
    links: [
      {
        href: "/travel-guide",
        title: "Nepal travel guide",
        desc: "Road advice and KTM arrival notes",
      },
      {
        href: "/cancellation-policy",
        title: "Cancellation terms",
        desc: "Full refund 24h before NPT pickup",
      },
      {
        href: "/contact",
        title: "Contact dispatch",
        desc: "Family bookings from Australia",
      },
    ],
  },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const vehiclesActive = pathname === "/vehicles" || pathname.startsWith("/vehicles/");

  return (
    <header
      className="sticky top-0 z-40 border-b border-border/80 bg-white/95 backdrop-blur-md"
      onMouseLeave={() => setMenuOpen(false)}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-8">
        {/* Left: Primary navigation links (desktop) */}
        <nav aria-label="Primary" className="hidden items-center gap-5 lg:flex">
          <div
            className="relative flex h-[72px] items-center"
            onMouseEnter={() => setMenuOpen(true)}
          >
            <Link
              href="/vehicles"
              onFocus={() => setMenuOpen(true)}
              className={cn(
                "inline-flex items-center gap-1 py-1 text-[15px] font-normal transition-colors duration-200",
                vehiclesActive
                  ? "text-[#1f2b4d] underline decoration-primary decoration-[1.5px] underline-offset-8"
                  : "text-[#1f2b4d]/85 hover:text-[#1f2b4d]",
              )}
            >
              Vehicles
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 opacity-60 transition-transform duration-200",
                  menuOpen && "rotate-180",
                )}
                aria-hidden="true"
              />
            </Link>
          </div>

          {NAV_LINKS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onMouseEnter={() => setMenuOpen(false)}
                className={cn(
                  "py-1 text-[15px] font-normal transition-colors duration-200",
                  active
                    ? "text-[#1f2b4d] underline decoration-primary decoration-[1.5px] underline-offset-8"
                    : "text-[#1f2b4d]/85 hover:text-[#1f2b4d]",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Center: Brand Logo */}
        <Link
          href="/"
          aria-label="Himalaya Wheels — Home"
          className="flex items-center justify-self-center focus-visible:rounded-md"
        >
          <img
            src="/images/logo.png"
            alt="Himalaya Wheels"
            width={89}
            height={48}
            className="h-10 w-auto sm:h-12"
          />
        </Link>

        {/* Right: Account + Book a vehicle CTA */}
        <div className="flex items-center justify-self-end gap-3 sm:gap-5">
          <Link
            href="/account"
            className={cn(
              "hidden text-[15px] font-normal transition-colors lg:inline-block",
              pathname === "/account" || pathname.startsWith("/account/")
                ? "text-[#1f2b4d] underline decoration-primary decoration-[1.5px] underline-offset-8"
                : "text-[#1f2b4d]/85 hover:text-[#1f2b4d]",
            )}
          >
            Account
          </Link>
          <Button asChild size="sm" className="h-10 rounded-md px-4 text-[14px] font-medium">
            <Link href="/book">Book a vehicle</Link>
          </Button>

          <div className="lg:hidden">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Open navigation menu">
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent title="Himalaya Wheels">
                <nav aria-label="Mobile navigation" className="flex flex-col gap-1 pt-4">
                  <SheetClose asChild>
                    <Link
                      href="/"
                      className="rounded-lg px-3 py-2.5 text-base font-medium text-foreground hover:bg-secondary"
                    >
                      Home
                    </Link>
                  </SheetClose>
                  <SheetClose asChild>
                    <Link
                      href="/vehicles"
                      className="rounded-lg px-3 py-2.5 text-base font-medium text-foreground hover:bg-secondary"
                    >
                      Vehicles
                    </Link>
                  </SheetClose>
                  {NAV_LINKS.map((item) => (
                    <SheetClose asChild key={item.href}>
                      <Link
                        href={item.href}
                        className="rounded-lg px-3 py-2.5 text-base font-medium text-foreground hover:bg-secondary"
                      >
                        {item.label}
                      </Link>
                    </SheetClose>
                  ))}
                  <SheetClose asChild>
                    <Link
                      href="/flight-inquiry"
                      className="rounded-lg px-3 py-2.5 text-base font-medium text-foreground hover:bg-secondary"
                    >
                      Flight Inquiry
                    </Link>
                  </SheetClose>
                  <SheetClose asChild>
                    <Link
                      href="/account"
                      className="rounded-lg px-3 py-2.5 text-base font-medium text-foreground hover:bg-secondary"
                    >
                      Account
                    </Link>
                  </SheetClose>
                  <div className="pt-5">
                    <SheetClose asChild>
                      <Button asChild className="w-full rounded-md" size="lg">
                        <Link href="/book">Book a vehicle</Link>
                      </Button>
                    </SheetClose>
                  </div>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>

      {/* Desktop Vehicles mega-menu */}
      {menuOpen ? (
        <div
          className="absolute inset-x-0 top-full z-50 hidden border-y border-border/80 bg-white/95 shadow-[0_20px_50px_rgb(11,21,38,0.12)] backdrop-blur-xl lg:block"
          onMouseEnter={() => setMenuOpen(true)}
          onMouseLeave={() => setMenuOpen(false)}
        >
          <div className="mx-auto grid max-w-7xl grid-cols-3 gap-8 px-8 py-7">
            {VEHICLE_MENU_COLUMNS.map((col) => (
              <div key={col.heading} className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {col.heading}
                </p>
                <div className="flex flex-col gap-1">
                  {col.links.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className="group rounded-lg px-2.5 py-2 transition-colors hover:bg-secondary/70"
                    >
                      <span className="block text-sm font-medium text-[#1f2b4d] group-hover:text-primary">
                        {item.title}
                      </span>
                      <span className="block text-xs text-muted-foreground">{item.desc}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </header>
  );
}
