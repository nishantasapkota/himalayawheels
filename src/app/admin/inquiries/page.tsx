import {
  Car,
  Compass,
  FileText,
  MessageSquare,
  Plane,
  Search,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import {
  ADMIN_BUTTON_TACTILE_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_SURFACE_CLASS,
  AdminPageHeader,
} from "@/components/admin/admin-ui";
import {
  type AdminInquiryItem,
  InquiriesInboxWorkspace,
} from "@/components/admin/inquiries-inbox-workspace";
import { Button } from "@/components/ui/button";
import {
  INQUIRY_STATUS_LABELS,
  INQUIRY_STATUSES,
  INQUIRY_TYPE_LABELS,
  INQUIRY_TYPES,
  type InquiryStatus,
  type InquiryType,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import { requirePageRole } from "@/server/auth/session";
import { listInquiriesAdminPaginated } from "@/server/services/admin.service";
import { adminInquiryFilterSchema } from "@/server/validators/admin";
import { buildGuestQuoteUrl } from "@/server/services/booking.service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

const TYPE_FILTER_ORDER: readonly InquiryType[] = [
  "vehicle_rental",
  "flight_inquiry",
  "custom_trip",
  "quote",
  "contact",
];

function InquiryTypeIcon({ type, className }: { type: InquiryType; className?: string }) {
  switch (type) {
    case "vehicle_rental":
      return <Car className={className} aria-hidden="true" />;
    case "flight_inquiry":
      return <Plane className={className} aria-hidden="true" />;
    case "custom_trip":
      return <Compass className={className} aria-hidden="true" />;
    case "quote":
      return <FileText className={className} aria-hidden="true" />;
    default:
      return <MessageSquare className={className} aria-hidden="true" />;
  }
}

function buildFilterHref(params: {
  type?: InquiryType;
  status?: InquiryStatus;
  q?: string;
  page?: number;
}) {
  const sp = new URLSearchParams();
  if (params.type) sp.set("type", params.type);
  if (params.status) sp.set("status", params.status);
  if (params.q) sp.set("q", params.q);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/inquiries?${qs}` : "/admin/inquiries";
}

async function InquiriesContent({ searchParams }: { searchParams: SearchParams }) {
  const [, raw] = await Promise.all([requirePageRole(["staff", "admin"]), searchParams]);
  const parsed = adminInquiryFilterSchema.safeParse({
    type: str(raw.type) || undefined,
    status: str(raw.status) || undefined,
    q: str(raw.q) || undefined,
    page: str(raw.page) || 1,
  });

  const filters = parsed.success ? parsed.data : { page: 1 };
  const result = await listInquiriesAdminPaginated({
    type: filters.type,
    status: filters.status,
    q: filters.q,
    page: filters.page,
    pageSize: 25,
  });

  const serializedItems: AdminInquiryItem[] = result.items.map((inq) => ({
    id: inq.id,
    type: inq.type,
    name: inq.name,
    email: inq.email,
    phone: inq.phone,
    message: inq.message,
    metadata: inq.metadata,
    quotation: inq.quotation,
    status: inq.status,
    adminNotes: inq.adminNotes,
    createdAt: inq.createdAt.toISOString(),
    guestQuoteUrl: buildGuestQuoteUrl(inq.id),
  }));

  const prevPageHref =
    result.page > 1
      ? buildFilterHref({
          type: filters.type,
          status: filters.status,
          q: filters.q,
          page: result.page - 1,
        })
      : null;

  const nextPageHref =
    result.page < result.totalPages
      ? buildFilterHref({
          type: filters.type,
          status: filters.status,
          q: filters.q,
          page: result.page + 1,
        })
      : null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Operations"
        title="Inquiries Inbox"
        description="Triage incoming enquiries, save internal notes, and send official quotations."
        actions={
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] tabular-nums">
            <span>
              <strong className="font-semibold text-foreground">{result.statusCounts.new}</strong> new
            </span>
            <span className="text-black/15">·</span>
            <span>
              <strong className="font-semibold text-foreground">{result.statusCounts.quoted}</strong>{" "}
              quoted
            </span>
            <span className="text-black/15">·</span>
            <span>
              <strong className="font-semibold text-foreground">{result.allCount}</strong> total
            </span>
          </div>
        }
      />

      {/* Status Queue Tabs with Live Counts */}
      <div
        role="navigation"
        aria-label="Filter by status"
        className={`flex flex-wrap items-center gap-1.5 p-1.5 ${ADMIN_SURFACE_CLASS}`}
      >
        <Link
          href={buildFilterHref({ type: filters.type, q: filters.q })}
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

        {INQUIRY_STATUSES.map((status) => {
          const active = filters.status === status;
          const count = result.statusCounts[status];
          return (
            <Link
              key={status}
              href={buildFilterHref({ type: filters.type, status, q: filters.q })}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors active:scale-[0.98] motion-reduce:active:scale-100",
                active
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:bg-black/[0.04] hover:text-foreground",
              )}
            >
              <span>{INQUIRY_STATUS_LABELS[status]}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                  active
                    ? "bg-white/20 text-primary-foreground"
                    : status === "new" && count > 0
                      ? "bg-sky-100 text-sky-900"
                      : "bg-secondary text-muted-foreground",
                )}
              >
                {count}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Type Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href={buildFilterHref({ status: filters.status, q: filters.q })}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition-colors",
              !filters.type
                ? "bg-primary/10 text-primary ring-primary/30"
                : "bg-white text-muted-foreground ring-black/[0.08] hover:bg-black/[0.03] hover:text-foreground",
            )}
          >
            All types
          </Link>
          {TYPE_FILTER_ORDER.filter((t) => INQUIRY_TYPES.includes(t)).map((type) => {
            const active = filters.type === type;
            return (
              <Link
                key={type}
                href={buildFilterHref({ type, status: filters.status, q: filters.q })}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition-colors",
                  active
                    ? "bg-primary/10 text-primary ring-primary/30"
                    : "bg-white text-muted-foreground ring-black/[0.08] hover:bg-black/[0.03] hover:text-foreground",
                )}
              >
                <InquiryTypeIcon type={type} className="h-3.5 w-3.5" />
                {INQUIRY_TYPE_LABELS[type]}
              </Link>
            );
          })}
        </div>

        <form method="GET" action="/admin/inquiries" className="flex items-center gap-2">
          {filters.type ? <input type="hidden" name="type" value={filters.type} /> : null}
          {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              name="q"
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
          {filters.type || filters.status || filters.q ? (
            <Button
              asChild
              size="sm"
              variant="ghost"
              className={`h-9 text-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
            >
              <Link href="/admin/inquiries">Reset</Link>
            </Button>
          ) : null}
        </form>
      </div>

      {/* Master-Detail Split Workspace */}
      <InquiriesInboxWorkspace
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

export default function AdminInquiriesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-[520px] animate-pulse rounded-2xl bg-secondary/50 lg:col-span-5" />
          <div className="hidden h-[520px] animate-pulse rounded-2xl bg-secondary/50 lg:col-span-7 lg:block" />
        </div>
      }
    >
      <InquiriesContent searchParams={searchParams} />
    </Suspense>
  );
}
