import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createPricingRuleAction, deletePricingRuleAction } from "@/app/admin/actions";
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
import { PricingRuleRowActions } from "@/components/admin/pricing-rule-row-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  PRICING_ADJUSTMENT_TYPES,
  PRICING_RULE_SCOPES,
  PRICING_RULES_ENABLED,
  SERVICE_TYPES,
  VEHICLE_CATEGORIES,
  type PricingRuleScope,
} from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import { requirePageRole } from "@/server/auth/session";
import { listAdminPricingRulesPaginated } from "@/server/services/admin.service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function buildHref(params: { q?: string; scope?: PricingRuleScope; page?: number }) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.scope) sp.set("scope", params.scope);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/pricing?${qs}` : "/admin/pricing";
}

async function PricingAdminContent({ searchParams }: { searchParams: SearchParams }) {
  const [, raw] = await Promise.all([requirePageRole("admin"), searchParams]);
  const q = str(raw.q)?.trim() || undefined;
  const rawScope = str(raw.scope);
  const scope = PRICING_RULE_SCOPES.includes(rawScope as PricingRuleScope)
    ? (rawScope as PricingRuleScope)
    : undefined;
  const page = Math.max(1, Number.parseInt(str(raw.page) ?? "1", 10) || 1);

  const result = await listAdminPricingRulesPaginated({ q, scope, page, pageSize: 20 });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Catalog · Admin Only"
        title="Seasonal Pricing Rules"
        description="The single highest-priority active rule matching Nepal travel dates applies (ties broken by most specific scope). Enter percent rules as a percentage (15 = +15%, -10 = -10%) and fixed rules in AUD."
        actions={
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] tabular-nums">
            <strong className="font-semibold text-foreground">{result.totalCount}</strong> rules
          </div>
        }
      />

      <AdminCollapsibleCreate
        title="Add seasonal / promotional rule"
        description="Apply percentage or fixed AUD adjustments across Nepal travel date windows."
        triggerLabel="Add rule"
      >
        <AdminActionForm
          action={createPricingRuleAction}
          submitLabel="Create rule"
          successMessage="Pricing rule created."
          resetOnSuccess
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="pr-name">Rule name</Label>
              <input
                id="pr-name"
                name="name"
                required
                placeholder="Autumn Peak Season"
                className={`${ADMIN_INPUT_CLASS} w-full`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-scope">Scope</Label>
              <select id="pr-scope" name="scope" className={`${ADMIN_SELECT_CLASS} w-full`}>
                {PRICING_RULE_SCOPES.filter((s) => s !== "vehicle" && s !== "tour").map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-svc">Service type (if service_type)</Label>
              <select id="pr-svc" name="serviceType" className={`${ADMIN_SELECT_CLASS} w-full`}>
                <option value="">—</option>
                {SERVICE_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-cat">Category (if vehicle_category)</Label>
              <select id="pr-cat" name="vehicleCategory" className={`${ADMIN_SELECT_CLASS} w-full`}>
                <option value="">—</option>
                {VEHICLE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-start">Starts on (NPT)</Label>
              <input
                id="pr-start"
                name="startsOn"
                type="date"
                required
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-end">Ends on (NPT)</Label>
              <input
                id="pr-end"
                name="endsOn"
                type="date"
                required
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-type">Adjustment type</Label>
              <select
                id="pr-type"
                name="adjustmentType"
                className={`${ADMIN_SELECT_CLASS} w-full`}
              >
                {PRICING_ADJUSTMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pr-val">Value (% or AUD $)</Label>
                <input
                  id="pr-val"
                  name="adjustmentAmount"
                  type="number"
                  step="0.01"
                  required
                  placeholder="15"
                  className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pr-prio">Priority</Label>
                <input
                  id="pr-prio"
                  name="priority"
                  type="number"
                  defaultValue={10}
                  required
                  className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
                />
              </div>
            </div>
          </div>
        </AdminActionForm>
      </AdminCollapsibleCreate>

      <form method="GET" action="/admin/pricing" className={ADMIN_FILTER_BAR_CLASS}>
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search rule name..."
          className={`${ADMIN_INPUT_CLASS} min-w-[220px] flex-1 sm:max-w-xs`}
        />
        <select
          name="scope"
          aria-label="Filter by scope"
          defaultValue={scope ?? ""}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="">All scopes</option>
          {PRICING_RULE_SCOPES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <Button type="submit" size="sm" className={`h-9 px-4 shadow-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}>
          Filter
        </Button>
        {q || scope ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className={`h-9 bg-white ${ADMIN_BUTTON_TACTILE_CLASS}`}
          >
            <Link href="/admin/pricing">Reset</Link>
          </Button>
        ) : null}
      </form>

      <div className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Rule</th>
                <th className="px-5 py-3.5 font-semibold">Scope</th>
                <th className="px-5 py-3.5 font-semibold">Dates (NPT)</th>
                <th className="px-5 py-3.5 font-semibold">Adjustment</th>
                <th className="px-5 py-3.5 font-semibold">Priority</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {result.items.map((r) => (
                <tr key={r.id} className={ADMIN_TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5 font-medium text-foreground">{r.name}</td>
                  <td className="px-5 py-3.5">
                    <Badge variant="outline">
                      {r.scope}
                      {r.serviceType ? `: ${r.serviceType}` : ""}
                      {r.vehicleCategory ? `: ${r.vehicleCategory}` : ""}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-muted-foreground tabular-nums">
                    {r.startsOn} → {r.endsOn}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-foreground tabular-nums">
                    {r.adjustmentType === "percent"
                      ? `${r.adjustmentValue >= 0 ? "+" : ""}${(r.adjustmentValue / 100).toFixed(1)}%`
                      : `${r.adjustmentValue >= 0 ? "+" : ""}${formatAud(r.adjustmentValue)}`}
                  </td>
                  <td className="px-5 py-3.5 text-muted-foreground tabular-nums">{r.priority}</td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <PricingRuleRowActions
                        rule={{
                          id: r.id,
                          name: r.name,
                          scope: r.scope,
                          serviceType: r.serviceType,
                          vehicleCategory: r.vehicleCategory,
                          startsOn: r.startsOn,
                          endsOn: r.endsOn,
                          adjustmentType: r.adjustmentType,
                          adjustmentValue: r.adjustmentValue,
                          priority: r.priority,
                        }}
                      />
                      <form
                        action={async () => {
                          "use server";
                          await deletePricingRuleAction(r.id);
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
                  </td>
                </tr>
              ))}
              {result.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-muted-foreground">
                    No seasonal pricing rules match the current filter.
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
          prevHref={result.page > 1 ? buildHref({ q, scope, page: result.page - 1 }) : null}
          nextHref={
            result.page < result.totalPages ? buildHref({ q, scope, page: result.page + 1 }) : null
          }
          itemLabel="rules"
        />
      </div>
    </div>
  );
}

export default function AdminPricingPage({ searchParams }: { searchParams: SearchParams }) {
  if (!PRICING_RULES_ENABLED) notFound();
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <PricingAdminContent searchParams={searchParams} />
    </Suspense>
  );
}
