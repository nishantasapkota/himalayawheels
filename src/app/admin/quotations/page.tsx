import { Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import {
  ADMIN_BUTTON_TACTILE_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_SURFACE_CLASS,
  AdminPageHeader,
} from "@/components/admin/admin-ui";
import {
  type AdminQuotationItem,
  QuotationsWorkspace,
} from "@/components/admin/quotations-workspace";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { requirePageRole } from "@/server/auth/session";
import { listQuotationsAdminPaginated } from "@/server/services/admin.service";
import { buildGuestQuoteUrl } from "@/server/services/booking.service";
import { adminQuotationFilterSchema } from "@/server/validators/admin";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type QuotationStatusFilter = "quoted" | "converted" | "closed";

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

const QUOTATION_STATUS_TABS: readonly { value: QuotationStatusFilter; label: string }[] = [
  { value: "quoted", label: "Awaiting Payment" },
  { value: "converted", label: "Paid" },
  { value: "closed", label: "Closed" },
];

function buildFilterHref(params: {
  status?: QuotationStatusFilter;
  q?: string;
  page?: number;
}) {
  const sp = new URLSearchParams();
  if (params.status) sp.set("status", params.status);
  if (params.q) sp.set("q", params.q);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/quotations?${qs}` : "/admin/quotations";
}

async function QuotationsContent({ searchParams }: { searchParams: SearchParams }) {
  const [, raw] = await Promise.all([requirePageRole(["staff", "admin"]), searchParams]);
  const parsed = adminQuotationFilterSchema.safeParse({
    status: str(raw.status) || undefined,
    q: str(raw.q) || undefined,
    page: str(raw.page) || 1,
  });

  const filters = parsed.success ? parsed.data : { page: 1 };
  const result = await listQuotationsAdminPaginated({
    status: filters.status,
    q: filters.q,
    page: filters.page,
    pageSize: 25,
  });

  const serializedItems: AdminQuotationItem[] = result.items.flatMap((inq) => {
    if (!inq.quotation) return [];
    return [
      {
        id: inq.id,
        name: inq.name,
        email: inq.email,
        phone: inq.phone,
        status: inq.status,
        adminNotes: inq.adminNotes,
        quotation: inq.quotation,
        bookingReference: inq.bookingReference,
        createdAt: inq.createdAt.toISOString(),
        updatedAt: inq.updatedAt.toISOString(),
        guestQuoteUrl: buildGuestQuoteUrl(inq.id),
      },
    ];
  });

  const prevPageHref =
    result.page > 1
      ? buildFilterHref({
          status: filters.status,
          q: filters.q,
          page: result.page - 1,
        })
      : null;

  const nextPageHref =
    result.page < result.totalPages
      ? buildFilterHref({
          status: filters.status,
          q: filters.q,
          page: result.page + 1,
        })
      : null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Operations"
        title="Quotations"
        description="Create itemized quotations for phone and direct customers, or review and update sent quotes."
        actions={
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] tabular-nums">
            <span>
              <strong className="font-semibold text-foreground">{result.statusCounts.quoted}</strong>{" "}
              awaiting payment
            </span>
            <span className="text-black/15">·</span>
            <span>
              <strong className="font-semibold text-foreground">
                {result.statusCounts.converted}
              </strong>{" "}
              paid
            </span>
            <span className="text-black/15">·</span>
            <span>
              <strong className="font-semibold text-foreground">{result.allCount}</strong> total
            </span>
          </div>
        }
      />

      {/* Status Filter Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="navigation"
          aria-label="Filter quotations by status"
          className={`flex flex-wrap items-center gap-1.5 p-1.5 ${ADMIN_SURFACE_CLASS}`}
        >
          <Link
            href={buildFilterHref({ q: filters.q })}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors active:scale-[0.98] motion-reduce:active:scale-100",
              !filters.status
                ? "bg-foreground text-background shadow-2xs"
                : "text-muted-foreground hover:bg-black/[0.04] hover:text-foreground",
            )}
          >
            <span>All</span>
            <span className="rounded-full bg-current/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">
              {result.allCount}
            </span>
          </Link>

          {QUOTATION_STATUS_TABS.map(({ value, label }) => {
            const active = filters.status === value;
            const count = result.statusCounts[value];
            return (
              <Link
                key={value}
                href={buildFilterHref({ status: value, q: filters.q })}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors active:scale-[0.98] motion-reduce:active:scale-100",
                  active
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:bg-black/[0.04] hover:text-foreground",
                )}
              >
                <span>{label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                    active
                      ? "bg-white/20 text-primary-foreground"
                      : value === "quoted" && count > 0
                        ? "bg-violet-100 text-violet-900"
                        : value === "converted" && count > 0
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-secondary text-muted-foreground",
                  )}
                >
                  {count}
                </span>
              </Link>
            );
          })}
        </div>

        <form method="GET" action="/admin/quotations" className="flex items-center gap-2">
          {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              name="q"
              aria-label="Search quotations"
              defaultValue={filters.q ?? ""}
              placeholder="Search name, email, phone..."
              className={`${ADMIN_INPUT_CLASS} w-56 pl-8 text-xs sm:w-64`}
            />
          </div>
          <Button
            type="submit"
            size="sm"
            variant="outline"
            className={`h-9 bg-white text-xs shadow-2xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
          >
            Search
          </Button>
          {filters.status || filters.q ? (
            <Button
              asChild
              size="sm"
              variant="ghost"
              className={`h-9 text-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
            >
              <Link href="/admin/quotations">Reset</Link>
            </Button>
          ) : null}
        </form>
      </div>

      {/* Master-Detail Split Workspace */}
      <QuotationsWorkspace
        initialItems={serializedItems}
        totalCount={result.totalCount}
        page={result.page}
        pageSize={result.pageSize}
        totalPages={result.totalPages}
        prevPageHref={prevPageHref}
        nextPageHref={nextPageHref}
      />
    </div>
  );
}

export default function AdminQuotationsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-[560px] animate-pulse rounded-2xl bg-secondary/50 lg:col-span-5" />
          <div className="hidden h-[560px] animate-pulse rounded-2xl bg-secondary/50 lg:col-span-7 lg:block" />
        </div>
      }
    >
      <QuotationsContent searchParams={searchParams} />
    </Suspense>
  );
}
