"use client";

import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { createPricingRuleAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  PRICING_ADJUSTMENT_TYPES,
  PRICING_RULE_SCOPES,
  SERVICE_TYPES,
  VEHICLE_CATEGORIES,
  type PricingAdjustmentType,
  type PricingRuleScope,
  type ServiceType,
  type VehicleCategory,
} from "@/lib/constants";
import { centsToAudInput, formatAud } from "@/lib/formatters";

export type AdminPricingRuleItem = {
  id: string;
  name: string;
  scope: PricingRuleScope;
  serviceType: ServiceType | null;
  vehicleCategory: VehicleCategory | null;
  startsOn: string;
  endsOn: string;
  adjustmentType: PricingAdjustmentType;
  adjustmentValue: number;
  priority: number;
};

export function PricingRuleRowActions({ rule }: { rule: AdminPricingRuleItem }) {
  const [mode, setMode] = useState<"closed" | "view" | "edit">("closed");

  const formattedAdjustment =
    rule.adjustmentType === "percent"
      ? `${rule.adjustmentValue >= 0 ? "+" : ""}${(rule.adjustmentValue / 100).toFixed(1)}%`
      : `${rule.adjustmentValue >= 0 ? "+" : ""}${formatAud(rule.adjustmentValue)}`;

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setMode("view")}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          View
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setMode("edit")}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </Button>
      </div>

      <AdminDrawer
        open={mode === "view"}
        onClose={() => setMode("closed")}
        title={rule.name}
        subtitle={`Priority ${rule.priority} · ${rule.startsOn} → ${rule.endsOn}`}
      >
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">
              {rule.scope}
              {rule.serviceType ? `: ${rule.serviceType}` : ""}
              {rule.vehicleCategory ? `: ${rule.vehicleCategory}` : ""}
            </Badge>
            <span className="ml-auto text-base font-semibold text-foreground tabular-nums">
              {formattedAdjustment}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-secondary/25 p-4 text-xs">
            <div>
              <dt className="text-muted-foreground">Starts On (NPT)</dt>
              <dd className="mt-0.5 font-mono font-medium text-foreground">{rule.startsOn}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Ends On (NPT)</dt>
              <dd className="mt-0.5 font-mono font-medium text-foreground">{rule.endsOn}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Adjustment Type</dt>
              <dd className="mt-0.5 font-medium capitalize text-foreground">
                {rule.adjustmentType}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Priority</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">{rule.priority}</dd>
            </div>
          </dl>
          <Button type="button" size="sm" onClick={() => setMode("edit")}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Edit rule
          </Button>
        </div>
      </AdminDrawer>

      <AdminDrawer
        open={mode === "edit"}
        onClose={() => setMode("closed")}
        title={`Edit ${rule.name}`}
        subtitle="Update dates, scope, or adjustment value."
      >
        <AdminActionForm
          action={createPricingRuleAction}
          submitLabel="Save changes"
          successMessage="Pricing rule updated."
        >
          <input type="hidden" name="id" value={rule.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`ep-name-${rule.id}`}>Rule name</Label>
              <Input id={`ep-name-${rule.id}`} name="name" required defaultValue={rule.name} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ep-scope-${rule.id}`}>Scope</Label>
              <select
                id={`ep-scope-${rule.id}`}
                name="scope"
                defaultValue={rule.scope}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                {PRICING_RULE_SCOPES.filter((s) => s !== "vehicle" && s !== "tour").map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ep-svc-${rule.id}`}>Service type (if scope=service_type)</Label>
              <select
                id={`ep-svc-${rule.id}`}
                name="serviceType"
                defaultValue={rule.serviceType ?? ""}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                <option value="">—</option>
                {SERVICE_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`ep-cat-${rule.id}`}>Category (if scope=vehicle_category)</Label>
              <select
                id={`ep-cat-${rule.id}`}
                name="vehicleCategory"
                defaultValue={rule.vehicleCategory ?? ""}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                <option value="">—</option>
                {VEHICLE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ep-start-${rule.id}`}>Starts on (NPT)</Label>
              <Input
                id={`ep-start-${rule.id}`}
                name="startsOn"
                type="date"
                required
                defaultValue={rule.startsOn}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ep-end-${rule.id}`}>Ends on (NPT)</Label>
              <Input
                id={`ep-end-${rule.id}`}
                name="endsOn"
                type="date"
                required
                defaultValue={rule.endsOn}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ep-type-${rule.id}`}>Adjustment type</Label>
              <select
                id={`ep-type-${rule.id}`}
                name="adjustmentType"
                defaultValue={rule.adjustmentType}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                {PRICING_ADJUSTMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ep-val-${rule.id}`}>Value (% or AUD $)</Label>
              <Input
                id={`ep-val-${rule.id}`}
                name="adjustmentAmount"
                type="number"
                step="0.01"
                required
                defaultValue={centsToAudInput(rule.adjustmentValue)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`ep-prio-${rule.id}`}>Priority</Label>
              <Input
                id={`ep-prio-${rule.id}`}
                name="priority"
                type="number"
                required
                defaultValue={rule.priority}
                className="tabular-nums"
              />
            </div>
          </div>
        </AdminActionForm>
      </AdminDrawer>
    </>
  );
}
