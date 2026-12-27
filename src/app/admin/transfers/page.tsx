import Link from "next/link";
import { Suspense } from "react";
import {
  deleteTransferRateAction,
  toggleTransferZoneAction,
  upsertTransferRateAction,
  upsertTransferZoneAction,
} from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminPaginationBar } from "@/components/admin/admin-pagination-bar";
import { HotelAddonSection } from "@/components/admin/hotel-addon-section";
import {
  ADMIN_BUTTON_TACTILE_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_SELECT_CLASS,
  ADMIN_TABLE_BODY_CLASS,
  ADMIN_TABLE_HEAD_CLASS,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_SURFACE_CLASS,
  AdminCollapsibleCreate,
  AdminPageHeader,
  AdminPageSkeleton,
} from "@/components/admin/admin-ui";
import {
  TransferRateRowActions,
  TransferZoneRowActions,
} from "@/components/admin/transfer-row-actions";
import { TransferZoneFields } from "@/components/admin/transfer-zone-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  VEHICLE_CATEGORIES,
  VEHICLE_CATEGORY_LABELS,
  type VehicleCategory,
} from "@/lib/constants";
import { formatAud, formatDurationMinutes } from "@/lib/formatters";
import { requirePageRole } from "@/server/auth/session";
import { listAdminTransfersPaginated } from "@/server/services/admin.service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function buildHref(params: {
  vehicleCategory?: VehicleCategory;
  kind?: "airport" | "area";
  ratePage?: number;
  zonePage?: number;
}) {
  const sp = new URLSearchParams();
  if (params.vehicleCategory) sp.set("vehicleCategory", params.vehicleCategory);
  if (params.kind) sp.set("kind", params.kind);
  if (params.ratePage && params.ratePage > 1) sp.set("ratePage", String(params.ratePage));
  if (params.zonePage && params.zonePage > 1) sp.set("zonePage", String(params.zonePage));
  const qs = sp.toString();
  return qs ? `/admin/transfers?${qs}` : "/admin/transfers";
}

async function TransfersAdminContent({ searchParams }: { searchParams: SearchParams }) {
  const [session, raw] = await Promise.all([requirePageRole(["staff", "admin"]), searchParams]);
  // Fixed transfer rates are pricing: `pricing:manage` is admin-only (see auth-permissions.ts).
  const canManagePricing = session.user.role === "admin";
  const rawCat = str(raw.vehicleCategory);
  const vehicleCategory = VEHICLE_CATEGORIES.includes(rawCat as VehicleCategory)
    ? (rawCat as VehicleCategory)
    : undefined;
  const rawKind = str(raw.kind);
  const kind = rawKind === "airport" || rawKind === "area" ? rawKind : undefined;
  const ratePage = Math.max(1, Number.parseInt(str(raw.ratePage) ?? "1", 10) || 1);
  const zonePage = Math.max(1, Number.parseInt(str(raw.zonePage) ?? "1", 10) || 1);

  const data = await listAdminTransfersPaginated({
    vehicleCategory,
    kind,
    ratePage,
    zonePage,
    pageSize: 15,
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Catalog"
        title="Airport Transfers"
        description="Manage airports, destination areas, fixed one-way AUD transfer rates, and the hotel add-on. Unpriced routes automatically fall back to Enquiry."
        actions={
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] tabular-nums">
            <span>
              <strong className="font-semibold text-foreground">{data.rateTotal}</strong> rates
            </span>
            <span className="text-black/15">·</span>
            <span>
              <strong className="font-semibold text-foreground">{data.zoneTotal}</strong> zones
            </span>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminCollapsibleCreate
          title="Add airport / destination area"
          description="Register an airport (with IATA code) or destination zone."
          triggerLabel="Add zone"
        >
          <AdminActionForm
            action={upsertTransferZoneAction}
            submitLabel="Save zone"
            successMessage="Transfer zone saved."
            resetOnSuccess
          >
            <TransferZoneFields />
          </AdminActionForm>
        </AdminCollapsibleCreate>

        {canManagePricing ? (
        <AdminCollapsibleCreate
          title="Add fixed transfer rate"
          description="Set a fixed one-way AUD rate between an airport and destination area."
          triggerLabel="Add rate"
        >
          {data.airports.length === 0 || data.areas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Add at least one Airport and one Destination Area first to configure fixed rates.
            </p>
          ) : (
            <AdminActionForm
              action={upsertTransferRateAction}
              submitLabel="Save fixed rate"
              successMessage="Transfer rate saved."
              resetOnSuccess
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="tr-airport">Airport</Label>
                  <select
                    id="tr-airport"
                    name="airportZoneId"
                    required
                    className={`${ADMIN_SELECT_CLASS} w-full`}
                  >
                    {data.airports.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.airportCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tr-area">Destination Area</Label>
                  <select
                    id="tr-area"
                    name="destinationZoneId"
                    required
                    className={`${ADMIN_SELECT_CLASS} w-full`}
                  >
                    {data.areas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tr-cat">Vehicle Class</Label>
                  <select
                    id="tr-cat"
                    name="vehicleCategory"
                    required
                    className={`${ADMIN_SELECT_CLASS} w-full`}
                  >
                    {VEHICLE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {VEHICLE_CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tr-price">One-Way Price (AUD $)</Label>
                  <input
                    id="tr-price"
                    name="priceAud"
                    type="number"
                    min={0.01}
                    step="0.01"
                    required
                    placeholder="35"
                    className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tr-holiday-price">Holiday price (AUD $, optional)</Label>
                  <input
                    id="tr-holiday-price"
                    name="holidayPriceAud"
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Same as normal"
                    className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tr-dur">Est. Duration (minutes)</Label>
                  <input
                    id="tr-dur"
                    name="estimatedDurationMinutes"
                    type="number"
                    min={5}
                    defaultValue={30}
                    required
                    className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
                  />
                </div>
                <label className="flex items-center gap-2 self-end pb-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    name="isActive"
                    defaultChecked
                    className="h-4 w-4 accent-primary"
                  />
                  Active for instant checkout
                </label>
              </div>
            </AdminActionForm>
          )}
        </AdminCollapsibleCreate>
        ) : null}
      </div>

      <HotelAddonSection />

      {/* Fixed Rates Table */}
      <section className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.05] px-6 py-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              Fixed Airport Transfer Rates
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {data.rateTotal} configured routes
            </p>
          </div>
          <form method="GET" action="/admin/transfers" className="flex items-center gap-2">
            {kind ? <input type="hidden" name="kind" value={kind} /> : null}
            <select
              name="vehicleCategory"
              aria-label="Filter rates by vehicle class"
              defaultValue={vehicleCategory ?? ""}
              className={`${ADMIN_SELECT_CLASS} h-8 text-xs`}
            >
              <option value="">All vehicle classes</option>
              {VEHICLE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {VEHICLE_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              className={`h-8 bg-white text-xs shadow-2xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
            >
              Filter
            </Button>
            {vehicleCategory ? (
              <Button
                asChild
                size="sm"
                variant="ghost"
                className={`h-8 text-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
              >
                <Link href={buildHref({ kind, zonePage })}>Reset</Link>
              </Button>
            ) : null}
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Route</th>
                <th className="px-5 py-3.5 font-semibold">Vehicle Class</th>
                <th className="px-5 py-3.5 font-semibold">One-Way Rate</th>
                <th className="px-5 py-3.5 font-semibold">Duration</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {data.rates.map((r) => {
                const airportLabel = r.airportZone
                  ? `${r.airportZone.name} (${r.airportZone.airportCode})`
                  : "Unknown";
                const destinationLabel = r.destinationZone ? r.destinationZone.name : "Unknown";
                return (
                  <tr key={r.id} className={ADMIN_TABLE_ROW_CLASS}>
                    <td className="px-5 py-3.5 font-medium text-foreground">
                      {airportLabel} ↔ {destinationLabel}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="outline">
                        {VEHICLE_CATEGORY_LABELS[r.vehicleCategory]}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-foreground tabular-nums">
                      {formatAud(r.priceCents)}
                      {r.holidayPriceCents !== null ? (
                        <p className="mt-0.5 text-xs font-normal text-muted-foreground">
                          Holiday {formatAud(r.holidayPriceCents)}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5 text-muted-foreground">
                      ~{formatDurationMinutes(r.estimatedDurationMinutes)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={r.isActive ? "default" : "secondary"}>
                        {r.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {canManagePricing ? (
                      <div className="inline-flex items-center gap-1.5">
                        <TransferRateRowActions
                          rate={{
                            id: r.id,
                            airportZoneId: r.airportZoneId,
                            destinationZoneId: r.destinationZoneId,
                            airportLabel,
                            destinationLabel,
                            vehicleCategory: r.vehicleCategory,
                            priceCents: r.priceCents,
                            holidayPriceCents: r.holidayPriceCents,
                            estimatedDurationMinutes: r.estimatedDurationMinutes,
                            isActive: r.isActive,
                          }}
                          airports={data.airports}
                          areas={data.areas}
                        />
                        <form
                          action={async () => {
                            "use server";
                            await deleteTransferRateAction(r.id);
                          }}
                        >
                          <Button
                            type="submit"
                            size="sm"
                            variant="destructive"
                            className={`h-8 text-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
                          >
                            Delete
                          </Button>
                        </form>
                      </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">Admin only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {data.rates.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-muted-foreground">
                    No fixed airport transfer rates match the current filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          totalCount={data.rateTotal}
          page={data.ratePage}
          pageSize={data.pageSize}
          totalPages={data.rateTotalPages}
          prevHref={
            data.ratePage > 1
              ? buildHref({ vehicleCategory, kind, ratePage: data.ratePage - 1, zonePage })
              : null
          }
          nextHref={
            data.ratePage < data.rateTotalPages
              ? buildHref({ vehicleCategory, kind, ratePage: data.ratePage + 1, zonePage })
              : null
          }
          itemLabel="rates"
        />
      </section>

      {/* Zones Table */}
      <section className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.05] px-6 py-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              Airports &amp; Destination Areas
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {data.zoneTotal} registered zones
            </p>
          </div>
          <form method="GET" action="/admin/transfers" className="flex items-center gap-2">
            {vehicleCategory ? (
              <input type="hidden" name="vehicleCategory" value={vehicleCategory} />
            ) : null}
            <select
              name="kind"
              aria-label="Filter zones by type"
              defaultValue={kind ?? ""}
              className={`${ADMIN_SELECT_CLASS} h-8 text-xs`}
            >
              <option value="">All types</option>
              <option value="airport">Airports</option>
              <option value="area">Destination Areas</option>
            </select>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              className={`h-8 bg-white text-xs shadow-2xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
            >
              Filter
            </Button>
            {kind ? (
              <Button
                asChild
                size="sm"
                variant="ghost"
                className={`h-8 text-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
              >
                <Link href={buildHref({ vehicleCategory, ratePage })}>Reset</Link>
              </Button>
            ) : null}
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Zone</th>
                <th className="px-5 py-3.5 font-semibold">Type</th>
                <th className="px-5 py-3.5 font-semibold">IATA</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {data.zones.map((z) => (
                <tr key={z.id} className={ADMIN_TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-foreground">{z.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{z.slug}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge
                      variant={z.kind === "airport" ? "default" : "outline"}
                      className="capitalize"
                    >
                      {z.kind}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-muted-foreground">
                    {z.airportCode ?? "—"}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant={z.isActive ? "default" : "secondary"}>
                      {z.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <TransferZoneRowActions
                        zone={{
                          id: z.id,
                          slug: z.slug,
                          name: z.name,
                          kind: z.kind,
                          airportCode: z.airportCode,
                          isActive: z.isActive,
                          sortOrder: z.sortOrder,
                        }}
                      />
                      <form
                        action={async () => {
                          "use server";
                          await toggleTransferZoneAction(z.id, !z.isActive);
                        }}
                      >
                        <Button
                          type="submit"
                          size="sm"
                          variant="outline"
                          className={`h-8 bg-white text-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
                        >
                          {z.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          totalCount={data.zoneTotal}
          page={data.zonePage}
          pageSize={data.pageSize}
          totalPages={data.zoneTotalPages}
          prevHref={
            data.zonePage > 1
              ? buildHref({ vehicleCategory, kind, ratePage, zonePage: data.zonePage - 1 })
              : null
          }
          nextHref={
            data.zonePage < data.zoneTotalPages
              ? buildHref({ vehicleCategory, kind, ratePage, zonePage: data.zonePage + 1 })
              : null
          }
          itemLabel="zones"
        />
      </section>
    </div>
  );
}

export default function AdminTransfersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AdminPageSkeleton rows={2} />}>
      <TransfersAdminContent searchParams={searchParams} />
    </Suspense>
  );
}
