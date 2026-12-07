import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import {
  ADMIN_BUTTON_TACTILE_CLASS,
  ADMIN_TABLE_BODY_CLASS,
  ADMIN_TABLE_HEAD_CLASS,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_SURFACE_CLASS,
  AdminPageHeader,
  AdminPageSkeleton,
} from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { parseNepalDateTime } from "@/lib/nepal-time";
import { requirePageRole } from "@/server/auth/session";
import { getFleetCalendarData } from "@/server/services/admin.service";
import { rangesOverlap } from "@/server/services/availability.service";

async function CalendarContent() {
  await requirePageRole(["staff", "admin"]);
  const { dateColumns, vehicles, activeBookings } = await getFleetCalendarData(14);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Operations"
        title="Fleet Availability Calendar"
        description="Next 14 days in Nepal Time (NPT). Click any booked cell to jump directly to the reservation."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-3 rounded-full bg-white px-3.5 py-1.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
                Confirmed
              </span>
            </div>
            <Button
              asChild
              variant="outline"
              size="sm"
              className={`h-9 bg-white shadow-2xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
            >
              <Link href="/admin/bookings">
                All Bookings
                <ArrowUpRight className="ml-1 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        }
      />

      <div className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-xs">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="sticky left-0 z-10 border-r border-black/[0.05] bg-[#f8f9fb] px-5 py-3.5 text-left font-semibold">
                  Vehicle
                </th>
                {dateColumns.map((d) => (
                  <th key={d} className="px-2 py-3.5 text-center font-mono font-semibold tabular-nums">
                    {d.slice(5)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {vehicles.map((v) => {
                const vBookings = activeBookings.filter((b) => b.vehicleId === v.id);
                return (
                  <tr key={v.id} className={ADMIN_TABLE_ROW_CLASS}>
                    <td className="sticky left-0 z-10 border-r border-black/[0.05] bg-white px-5 py-3 font-medium text-foreground">
                      <span>{v.name}</span>
                      {!v.isActive ? (
                        <span className="ml-1.5 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          inactive
                        </span>
                      ) : null}
                    </td>
                    {dateColumns.map((dateStr) => {
                      const dayStart = parseNepalDateTime(dateStr, "00:00");
                      const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
                      // Bookings may overlap on one vehicle (partner rentals cover the extra).
                      const dayMatches = vBookings.filter((b) =>
                        rangesOverlap(b.startAt, b.endAt, dayStart, dayEnd),
                      );
                      const match = dayMatches[0];

                      return (
                        <td key={dateStr} className="border-r border-black/[0.04] p-1 text-center">
                          {match ? (
                            <Link
                              href={`/admin/bookings?q=${encodeURIComponent(match.reference)}`}
                              title={dayMatches
                                .map((b) => `${b.reference} — ${b.customerName}`)
                                .join("\n")}
                              className="block rounded-lg bg-primary px-1.5 py-1.5 font-mono text-[10px] font-semibold text-primary-foreground shadow-2xs transition-transform duration-150 hover:opacity-90 active:scale-95 motion-reduce:active:scale-100"
                            >
                              {match.reference.slice(-4)}
                              {dayMatches.length > 1 ? ` +${dayMatches.length - 1}` : ""}
                            </Link>
                          ) : (
                            <span className="text-muted-foreground/25">·</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function AdminCalendarPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <CalendarContent />
    </Suspense>
  );
}
