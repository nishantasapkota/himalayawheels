import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { saveHolidayAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminPaginationBar } from "@/components/admin/admin-pagination-bar";
import {
  ADMIN_BUTTON_TACTILE_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_TABLE_BODY_CLASS,
  ADMIN_TABLE_HEAD_CLASS,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_SURFACE_CLASS,
  AdminCollapsibleCreate,
  AdminPageHeader,
  AdminPageSkeleton,
  AdminSectionCard,
} from "@/components/admin/admin-ui";
import { HolidayFormFields } from "@/components/admin/holiday-form-fields";
import { HolidayRowActions } from "@/components/admin/holiday-row-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNepalDate } from "@/lib/formatters";
import {
  HOLIDAY_KIND_LABELS,
  type HolidayPeriod,
  isMonth,
  monthDays,
  shiftMonth,
} from "@/lib/holidays";
import { toNepalDateString } from "@/lib/nepal-time";
import { cn } from "@/lib/utils";
import { requirePageRole } from "@/server/auth/session";
import {
  listActiveHolidaysBetween,
  listAdminHolidaysPaginated,
} from "@/server/services/holiday.service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const KIND_CLASS: Record<HolidayPeriod["kind"], string> = {
  holiday: "bg-rose-100 text-rose-900",
  peak_season: "bg-amber-100 text-amber-900",
};

const monthTitle = new Intl.DateTimeFormat("en-AU", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function buildHref(params: { month: string; past: boolean; page?: number }) {
  const sp = new URLSearchParams({ month: params.month });
  if (params.past) sp.set("view", "past");
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  return `/admin/holidays?${sp}`;
}

function dayCount(startsOn: string, endsOn: string): string {
  const days = (Date.parse(endsOn) - Date.parse(startsOn)) / 86_400_000 + 1;
  return days === 1 ? "1 day" : `${days} days`;
}

async function HolidaysAdminContent({ searchParams }: { searchParams: SearchParams }) {
  const [, raw] = await Promise.all([requirePageRole("admin"), searchParams]);
  const today = toNepalDateString(new Date());
  const rawMonth = str(raw.month);
  const month = isMonth(rawMonth) ? rawMonth : today.slice(0, 7);
  const past = str(raw.view) === "past";
  const requestedPage = Math.max(1, Number.parseInt(str(raw.page) ?? "1", 10) || 1);

  const { leadingBlanks, dates } = monthDays(month);
  const [monthHolidays, result] = await Promise.all([
    listActiveHolidaysBetween(dates[0], dates[dates.length - 1]),
    listAdminHolidaysPaginated({ past, page: requestedPage }),
  ]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Admin only"
        title="Holidays & Seasons"
        description="On these dates, customers pay the holiday price set on each vehicle, tour and airport transfer. Services without one keep their normal price."
      />

      <AdminCollapsibleCreate
        title="Add a holiday or peak season"
        description="Add dates as far ahead as you like. They apply as soon as you save."
        triggerLabel="Add dates"
      >
        <AdminActionForm
          action={saveHolidayAction}
          submitLabel="Add dates"
          successMessage="Dates added."
          resetOnSuccess
          className="max-w-2xl"
        >
          <HolidayFormFields idPrefix="new-holiday" />
        </AdminActionForm>
      </AdminCollapsibleCreate>

      <AdminSectionCard
        title={monthTitle.format(new Date(`${month}-01T00:00:00Z`))}
        description="Nepal dates. Entries that are switched off aren't shown here."
        contentClassName="p-0"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <form method="GET" action="/admin/holidays" className="flex items-center gap-2">
              {past ? <input type="hidden" name="view" value="past" /> : null}
              <input
                key={month}
                type="month"
                name="month"
                aria-label="Go to month"
                defaultValue={month}
                className={`${ADMIN_INPUT_CLASS} w-36 tabular-nums`}
              />
              <Button
                type="submit"
                size="sm"
                variant="outline"
                className={`h-9 bg-white ${ADMIN_BUTTON_TACTILE_CLASS}`}
              >
                Go
              </Button>
            </form>
            <div className="flex gap-2">
              <Button asChild size="icon" variant="outline" className="h-9 w-9 rounded-xl bg-white">
                <Link
                  href={buildHref({ month: shiftMonth(month, -1), past })}
                  scroll={false}
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="icon" variant="outline" className="h-9 w-9 rounded-xl bg-white">
                <Link
                  href={buildHref({ month: shiftMonth(month, 1), past })}
                  scroll={false}
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-7 border-b border-black/[0.05] bg-[#f8f9fb] text-xs font-medium text-muted-foreground">
              {WEEKDAYS.map((d) => (
                <div key={d} className="px-2.5 py-2">
                  {d}
                </div>
              ))}
            </div>
            <ol className="grid grid-cols-7 gap-px bg-black/[0.05]">
              {Array.from({ length: leadingBlanks }, (_, i) => (
                <li key={`before-${i}`} aria-hidden="true" className="bg-[#fafbfc]" />
              ))}
              {dates.map((date) => {
                const entries = monthHolidays.filter(
                  (h) => h.startsOn <= date && h.endsOn >= date,
                );
                return (
                  <li key={date} className="min-h-20 space-y-1 bg-white p-1.5">
                    <time
                      dateTime={date}
                      aria-current={date === today ? "date" : undefined}
                      className={cn(
                        "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs tabular-nums",
                        date === today
                          ? "bg-primary font-semibold text-primary-foreground"
                          : "text-foreground/80",
                      )}
                    >
                      {Number(date.slice(8))}
                    </time>
                    {entries.map((h) => (
                      <p
                        key={h.id}
                        title={`${h.name} (${HOLIDAY_KIND_LABELS[h.kind]})`}
                        className={cn(
                          "truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                          KIND_CLASS[h.kind],
                        )}
                      >
                        {h.name}
                      </p>
                    ))}
                  </li>
                );
              })}
              {Array.from({ length: (7 - ((leadingBlanks + dates.length) % 7)) % 7 }, (_, i) => (
                <li key={`after-${i}`} aria-hidden="true" className="bg-[#fafbfc]" />
              ))}
            </ol>
          </div>
        </div>
      </AdminSectionCard>

      <section className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.05] px-6 py-4">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            {past ? "Past dates" : "Current and upcoming dates"}
          </h2>
          <Button
            asChild
            size="sm"
            variant="outline"
            className={`h-8 bg-white text-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
          >
            <Link href={buildHref({ month, past: !past })} scroll={false}>
              {past ? "Show upcoming" : "Show past"}
            </Link>
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Name</th>
                <th className="px-5 py-3.5 font-semibold">Type</th>
                <th className="px-5 py-3.5 font-semibold">Dates (NPT)</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {result.items.map((h) => (
                <tr key={h.id} className={ADMIN_TABLE_ROW_CLASS}>
                  <td className="max-w-64 break-words px-5 py-3.5 font-medium text-foreground">
                    <Link
                      href={buildHref({ month: h.startsOn.slice(0, 7), past, page: result.page })}
                      scroll={false}
                      className="hover:underline"
                    >
                      {h.name}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={cn(
                        "whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
                        KIND_CLASS[h.kind],
                      )}
                    >
                      {HOLIDAY_KIND_LABELS[h.kind]}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 tabular-nums">
                    {formatNepalDate(h.startsOn)}
                    {h.endsOn !== h.startsOn ? ` to ${formatNepalDate(h.endsOn)}` : ""}
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {dayCount(h.startsOn, h.endsOn)}
                    </p>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant={h.isActive ? "default" : "outline"}>
                      {h.isActive ? "On" : "Off"}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <HolidayRowActions
                      holiday={{
                        id: h.id,
                        name: h.name,
                        kind: h.kind,
                        startsOn: h.startsOn,
                        endsOn: h.endsOn,
                        isActive: h.isActive,
                      }}
                    />
                  </td>
                </tr>
              ))}
              {result.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">
                    {past
                      ? "No past dates."
                      : "No upcoming holidays or peak seasons. Add your first one above."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          totalCount={result.totalCount}
          page={result.page}
          pageSize={result.pageSize}
          totalPages={result.totalPages}
          prevHref={result.page > 1 ? buildHref({ month, past, page: result.page - 1 }) : null}
          nextHref={
            result.page < result.totalPages
              ? buildHref({ month, past, page: result.page + 1 })
              : null
          }
          itemLabel="entries"
        />
      </section>
    </div>
  );
}

export default function AdminHolidaysPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AdminPageSkeleton rows={2} />}>
      <HolidaysAdminContent searchParams={searchParams} />
    </Suspense>
  );
}
