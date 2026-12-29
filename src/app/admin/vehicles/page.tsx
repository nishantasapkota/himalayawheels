import Link from "next/link";
import { Suspense } from "react";
import { upsertVehicleAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminPaginationBar } from "@/components/admin/admin-pagination-bar";
import {
  ADMIN_BUTTON_TACTILE_CLASS,
  ADMIN_FILTER_BAR_CLASS,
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
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { VehicleRowActions } from "@/components/admin/vehicle-row-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  FUEL_TYPES,
  TRANSMISSIONS,
  VEHICLE_CATEGORIES,
  VEHICLE_CATEGORY_LABELS,
  VEHICLE_DRIVER_MODE_ADMIN_LABELS,
  VEHICLE_DRIVER_MODE_LABELS,
  VEHICLE_DRIVER_MODES,
  type VehicleCategory,
  type VehicleDriverMode,
} from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import { requirePageRole } from "@/server/auth/session";
import { listAdminVehiclesPaginated } from "@/server/services/admin.service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function buildHref(params: {
  q?: string;
  category?: VehicleCategory;
  driverMode?: VehicleDriverMode;
  active?: "all" | "active" | "hidden";
  page?: number;
}) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.category) sp.set("category", params.category);
  if (params.driverMode) sp.set("driverMode", params.driverMode);
  if (params.active && params.active !== "all") sp.set("active", params.active);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/vehicles?${qs}` : "/admin/vehicles";
}

function driverModeBadgeClass(mode: VehicleDriverMode): string {
  if (mode === "self_drive") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (mode === "both") return "border-sky-200 bg-sky-50 text-sky-800";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

async function VehiclesAdminContent({ searchParams }: { searchParams: SearchParams }) {
  const [, raw] = await Promise.all([requirePageRole(["staff", "admin"]), searchParams]);
  const q = str(raw.q)?.trim() || undefined;
  const rawCategory = str(raw.category);
  const category = VEHICLE_CATEGORIES.includes(rawCategory as VehicleCategory)
    ? (rawCategory as VehicleCategory)
    : undefined;
  const rawDriverMode = str(raw.driverMode);
  const driverMode = VEHICLE_DRIVER_MODES.includes(rawDriverMode as VehicleDriverMode)
    ? (rawDriverMode as VehicleDriverMode)
    : undefined;
  const rawActive = str(raw.active);
  const active: "all" | "active" | "hidden" =
    rawActive === "active" || rawActive === "hidden" ? rawActive : "all";
  const page = Math.max(1, Number.parseInt(str(raw.page) ?? "1", 10) || 1);

  const result = await listAdminVehiclesPaginated({
    q,
    category,
    driverMode,
    active,
    page,
    pageSize: 20,
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Catalog"
        title="Fleet Management"
        description="Each row represents one bookable vehicle (driver included, self-drive only, or both). All changes are logged in the audit trail."
        actions={
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] tabular-nums">
            <strong className="font-semibold text-foreground">{result.totalCount}</strong> vehicles
          </div>
        }
      />

      <AdminCollapsibleCreate
        title="Add new vehicle"
        description="Create a physical vehicle listing with daily AUD pricing and specs."
        triggerLabel="Add vehicle"
      >
        <AdminActionForm
          action={upsertVehicleAction}
          submitLabel="Create vehicle"
          successMessage="Vehicle created."
          resetOnSuccess
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="v-name">Name</Label>
              <input
                id="v-name"
                name="name"
                required
                placeholder="e.g. Highland 4WD Prado"
                className={`${ADMIN_INPUT_CLASS} w-full`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-slug">Slug</Label>
              <input
                id="v-slug"
                name="slug"
                required
                placeholder="highland-4wd-prado"
                className={`${ADMIN_INPUT_CLASS} w-full font-mono text-xs`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-category">Category</Label>
              <select
                id="v-category"
                name="category"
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
              <Label htmlFor="v-price">Daily price (AUD $)</Label>
              <input
                id="v-price"
                name="dailyPriceAud"
                type="number"
                min={0}
                step="0.01"
                required
                placeholder="125"
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-holiday-price">Holiday price (AUD $, optional)</Label>
              <input
                id="v-holiday-price"
                name="holidayPriceAud"
                type="number"
                min={0}
                step="0.01"
                placeholder="Same as normal"
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-seats-min">Min seats</Label>
              <input
                id="v-seats-min"
                name="seatsMin"
                type="number"
                min={1}
                defaultValue={1}
                required
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-seats-max">Max seats</Label>
              <input
                id="v-seats-max"
                name="seatsMax"
                type="number"
                min={1}
                defaultValue={4}
                required
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-bags">Bags</Label>
              <input
                id="v-bags"
                name="bags"
                type="number"
                min={0}
                defaultValue={3}
                required
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-trans">Transmission</Label>
              <select
                id="v-trans"
                name="transmission"
                className={`${ADMIN_SELECT_CLASS} w-full`}
              >
                {TRANSMISSIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-fuel">Fuel</Label>
              <select
                id="v-fuel"
                name="fuelType"
                className={`${ADMIN_SELECT_CLASS} w-full`}
              >
                {FUEL_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-driver-mode">Driving option</Label>
              <select
                id="v-driver-mode"
                name="driverMode"
                defaultValue="with_driver"
                className={`${ADMIN_SELECT_CLASS} w-full`}
              >
                {VEHICLE_DRIVER_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {VEHICLE_DRIVER_MODE_ADMIN_LABELS[mode]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="v-desc">Description</Label>
              <input
                id="v-desc"
                name="description"
                placeholder="Short description of terrain & comfort..."
                className={`${ADMIN_INPUT_CLASS} w-full`}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <ImageUploadField folder="vehicles" />
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 sm:col-span-2 lg:col-span-3">
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  name="isActive"
                  defaultChecked
                  className="h-4 w-4 accent-primary"
                />
                Active in public catalog
              </label>
            </div>
          </div>
        </AdminActionForm>
      </AdminCollapsibleCreate>

      <form method="GET" action="/admin/vehicles" className={ADMIN_FILTER_BAR_CLASS}>
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search vehicle name or slug..."
          className={`${ADMIN_INPUT_CLASS} min-w-[220px] flex-1 sm:max-w-xs`}
        />
        <select
          name="category"
          aria-label="Filter by category"
          defaultValue={category ?? ""}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="">All categories</option>
          {VEHICLE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {VEHICLE_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <select
          name="driverMode"
          aria-label="Filter by driving option"
          defaultValue={driverMode ?? ""}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="">All driving options</option>
          {VEHICLE_DRIVER_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {VEHICLE_DRIVER_MODE_ADMIN_LABELS[mode]}
            </option>
          ))}
        </select>
        <select
          name="active"
          aria-label="Filter by visibility"
          defaultValue={active}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="hidden">Hidden</option>
        </select>
        <Button type="submit" size="sm" className={`h-9 px-4 shadow-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}>
          Filter
        </Button>
        {q || category || driverMode || active !== "all" ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className={`h-9 bg-white ${ADMIN_BUTTON_TACTILE_CLASS}`}
          >
            <Link href="/admin/vehicles">Reset</Link>
          </Button>
        ) : null}
      </form>

      <div className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Vehicle</th>
                <th className="px-5 py-3.5 font-semibold">Category</th>
                <th className="px-5 py-3.5 font-semibold">Seats / Bags</th>
                <th className="px-5 py-3.5 font-semibold">Daily Rate</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {result.items.map((v) => (
                <tr key={v.id} className={ADMIN_TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-foreground">{v.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{v.slug}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant="outline">{VEHICLE_CATEGORY_LABELS[v.category]}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-muted-foreground tabular-nums">
                    {v.seatsMin}–{v.seatsMax} seats · {v.bags} bags
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-foreground tabular-nums">
                    {formatAud(v.dailyPriceCents)}
                    {v.holidayPriceCents !== null ? (
                      <p className="mt-0.5 text-xs font-normal text-muted-foreground">
                        Holiday {formatAud(v.holidayPriceCents)}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={v.isActive ? "default" : "secondary"}>
                        {v.isActive ? "Active" : "Hidden"}
                      </Badge>
                      <Badge variant="outline" className={driverModeBadgeClass(v.driverMode)}>
                        {VEHICLE_DRIVER_MODE_LABELS[v.driverMode]}
                      </Badge>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <VehicleRowActions
                      vehicle={{
                        id: v.id,
                        slug: v.slug,
                        name: v.name,
                        category: v.category,
                        description: v.description,
                        seatsMin: v.seatsMin,
                        seatsMax: v.seatsMax,
                        bags: v.bags,
                        transmission: v.transmission,
                        fuelType: v.fuelType,
                        dailyPriceCents: v.dailyPriceCents,
                        holidayPriceCents: v.holidayPriceCents,
                        imageUrl: v.images[0]?.url ?? null,
                        features: v.features,
                        driverMode: v.driverMode,
                        isActive: v.isActive,
                        sortOrder: v.sortOrder,
                      }}
                    />
                  </td>
                </tr>
              ))}
              {result.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-muted-foreground">
                    No vehicles match the current filter.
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
          prevHref={
            result.page > 1
              ? buildHref({ q, category, driverMode, active, page: result.page - 1 })
              : null
          }
          nextHref={
            result.page < result.totalPages
              ? buildHref({ q, category, driverMode, active, page: result.page + 1 })
              : null
          }
          itemLabel="vehicles"
        />
      </div>
    </div>
  );
}

export default function AdminVehiclesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <VehiclesAdminContent searchParams={searchParams} />
    </Suspense>
  );
}
