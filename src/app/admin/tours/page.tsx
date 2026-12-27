import Link from "next/link";
import { Suspense } from "react";
import { upsertTourAction } from "@/app/admin/actions";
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
  ADMIN_TEXTAREA_CLASS,
  AdminCollapsibleCreate,
  AdminPageHeader,
  AdminPageSkeleton,
} from "@/components/admin/admin-ui";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { TourAddonsField } from "@/components/admin/tour-addons-field";
import { TourAddonsManager } from "@/components/admin/tour-addons-manager";
import { TourRowActions } from "@/components/admin/tour-row-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  VEHICLE_CATEGORIES,
  VEHICLE_CATEGORY_LABELS,
  type VehicleCategory,
} from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import { requirePageRole } from "@/server/auth/session";
import { listAdminToursPaginated } from "@/server/services/admin.service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function buildHref(params: {
  q?: string;
  vehicleType?: VehicleCategory;
  mode?: "all" | "instant" | "quote";
  page?: number;
}) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.vehicleType) sp.set("vehicleType", params.vehicleType);
  if (params.mode && params.mode !== "all") sp.set("mode", params.mode);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/tours?${qs}` : "/admin/tours";
}

async function ToursAdminContent({ searchParams }: { searchParams: SearchParams }) {
  const [, raw] = await Promise.all([requirePageRole(["staff", "admin"]), searchParams]);
  const q = str(raw.q)?.trim() || undefined;
  const rawVeh = str(raw.vehicleType);
  const vehicleType = VEHICLE_CATEGORIES.includes(rawVeh as VehicleCategory)
    ? (rawVeh as VehicleCategory)
    : undefined;
  const rawMode = str(raw.mode);
  const mode: "all" | "instant" | "quote" =
    rawMode === "instant" || rawMode === "quote" ? rawMode : "all";
  const page = Math.max(1, Number.parseInt(str(raw.page) ?? "1", 10) || 1);

  const result = await listAdminToursPaginated({ q, vehicleType, mode, page, pageSize: 20 });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Catalog"
        title="Tour Packages"
        description="Manage multi-day private vehicle tours. Prices are flat per private group in AUD."
        actions={
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] tabular-nums">
            <strong className="font-semibold text-foreground">{result.totalCount}</strong> tours
          </div>
        }
      />

      <AdminCollapsibleCreate
        title="Add new tour"
        description="Publish a multi-day itinerary with optional add-ons and Stripe or Quote checkout."
        triggerLabel="Add tour"
      >
        <AdminActionForm
          action={upsertTourAction}
          submitLabel="Create tour"
          successMessage="Tour created."
          resetOnSuccess
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="t-title">Title</Label>
              <input
                id="t-title"
                name="title"
                required
                placeholder="Langtang Valley 4-Day Drive"
                className={`${ADMIN_INPUT_CLASS} w-full`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-slug">Slug</Label>
              <input
                id="t-slug"
                name="slug"
                required
                placeholder="langtang-valley-4-day-drive"
                className={`${ADMIN_INPUT_CLASS} w-full font-mono text-xs`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-veh">Vehicle category</Label>
              <select id="t-veh" name="vehicleType" className={`${ADMIN_SELECT_CLASS} w-full`}>
                {VEHICLE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {VEHICLE_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-days">Duration (days)</Label>
              <input
                id="t-days"
                name="durationDays"
                type="number"
                min={1}
                defaultValue={5}
                required
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-max">Max passengers</Label>
              <input
                id="t-max"
                name="maxPassengers"
                type="number"
                min={1}
                defaultValue={6}
                required
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-price">Base price (AUD $)</Label>
              <input
                id="t-price"
                name="basePriceAud"
                type="number"
                min={0}
                step="0.01"
                required
                placeholder="1250"
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-holiday-price">Holiday price (AUD $, optional)</Label>
              <input
                id="t-holiday-price"
                name="holidayPriceAud"
                type="number"
                min={0}
                step="0.01"
                placeholder="Same as normal"
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="t-summary">Summary</Label>
              <input
                id="t-summary"
                name="summary"
                required
                placeholder="One-sentence overview for cards and SEO..."
                className={`${ADMIN_INPUT_CLASS} w-full`}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="t-desc">Description</Label>
              <textarea
                id="t-desc"
                name="description"
                rows={3}
                required
                className={ADMIN_TEXTAREA_CLASS}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-tags">Tags (comma-separated)</Label>
              <input
                id="t-tags"
                name="tagsText"
                placeholder="Scenic, Highland 4WD"
                className={`${ADMIN_INPUT_CLASS} w-full`}
              />
            </div>
            <div className="sm:col-span-2">
              <ImageUploadField folder="tours" />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <TourAddonsField />
            </div>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" name="requiresQuote" className="h-4 w-4 accent-primary" />
              Requires custom quote (permit route)
            </label>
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
        </AdminActionForm>
      </AdminCollapsibleCreate>

      <form method="GET" action="/admin/tours" className={ADMIN_FILTER_BAR_CLASS}>
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search tour title or slug..."
          className={`${ADMIN_INPUT_CLASS} min-w-[220px] flex-1 sm:max-w-xs`}
        />
        <select
          name="vehicleType"
          aria-label="Filter by vehicle class"
          defaultValue={vehicleType ?? ""}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="">All vehicle classes</option>
          {VEHICLE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {VEHICLE_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <select
          name="mode"
          aria-label="Filter by checkout mode"
          defaultValue={mode}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="all">All checkout modes</option>
          <option value="instant">Instant Stripe</option>
          <option value="quote">Quote Only</option>
        </select>
        <Button type="submit" size="sm" className={`h-9 px-4 shadow-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}>
          Filter
        </Button>
        {q || vehicleType || mode !== "all" ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className={`h-9 bg-white ${ADMIN_BUTTON_TACTILE_CLASS}`}
          >
            <Link href="/admin/tours">Reset</Link>
          </Button>
        ) : null}
      </form>

      <div className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Tour</th>
                <th className="px-5 py-3.5 font-semibold">Duration</th>
                <th className="px-5 py-3.5 font-semibold">Vehicle Class</th>
                <th className="px-5 py-3.5 font-semibold">Group Rate</th>
                <th className="px-5 py-3.5 font-semibold">Add-ons</th>
                <th className="px-5 py-3.5 font-semibold">Checkout Mode</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {result.items.map((t) => (
                <tr key={t.id} className={ADMIN_TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-foreground">{t.title}</p>
                    <p className="font-mono text-xs text-muted-foreground">{t.slug}</p>
                  </td>
                  <td className="px-5 py-3.5 text-muted-foreground tabular-nums">
                    {t.durationDays} days
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant="outline">{VEHICLE_CATEGORY_LABELS[t.vehicleType]}</Badge>
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-foreground tabular-nums">
                    {formatAud(t.basePriceCents)}
                    {t.holidayPriceCents !== null ? (
                      <p className="mt-0.5 text-xs font-normal text-muted-foreground">
                        Holiday {formatAud(t.holidayPriceCents)}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-5 py-3.5">
                    <TourAddonsManager tourId={t.id} initialAddons={t.addons ?? []} />
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant={t.requiresQuote ? "warm" : "default"}>
                      {t.requiresQuote ? "Quote Only" : "Instant Stripe"}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <TourRowActions
                      tour={{
                        id: t.id,
                        slug: t.slug,
                        title: t.title,
                        summary: t.summary,
                        description: t.description,
                        durationDays: t.durationDays,
                        vehicleType: t.vehicleType,
                        maxPassengers: t.maxPassengers,
                        basePriceCents: t.basePriceCents,
                        holidayPriceCents: t.holidayPriceCents,
                        imageUrl: t.images[0]?.url ?? null,
                        tags: t.tags,
                        addons: t.addons ?? [],
                        requiresQuote: t.requiresQuote,
                        isActive: t.isActive,
                        sortOrder: t.sortOrder,
                      }}
                    />
                  </td>
                </tr>
              ))}
              {result.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-muted-foreground">
                    No tours match the current filter.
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
            result.page > 1 ? buildHref({ q, vehicleType, mode, page: result.page - 1 }) : null
          }
          nextHref={
            result.page < result.totalPages
              ? buildHref({ q, vehicleType, mode, page: result.page + 1 })
              : null
          }
          itemLabel="tours"
        />
      </div>
    </div>
  );
}

export default function AdminToursPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <ToursAdminContent searchParams={searchParams} />
    </Suspense>
  );
}
