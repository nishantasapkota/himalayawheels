import { Suspense } from "react";
import { updateSiteSettingsAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import {
  ADMIN_INPUT_CLASS,
  ADMIN_SELECT_CLASS,
  AdminPageHeader,
  AdminPageSkeleton,
  AdminSectionCard,
} from "@/components/admin/admin-ui";
import { Label } from "@/components/ui/label";
import { requirePageRole } from "@/server/auth/session";
import { getSiteSettings } from "@/server/services/cms.service";

async function SettingsAdminContent() {
  await requirePageRole("admin");
  const settings = await getSiteSettings();

  return (
    <div className="max-w-3xl space-y-6">
      <AdminPageHeader
        eyebrow="Administration · Admin Only"
        title="Platform Settings"
        description="Configure payment mode (full vs. deposit), cancellation window, surcharges, and public contact channels."
      />

      <AdminSectionCard
        title="Checkout, policy & contact configuration"
        description="Changes take effect immediately and revalidate cached public pages."
      >
        <AdminActionForm
          action={updateSiteSettingsAction}
          submitLabel="Save settings"
          successMessage="Settings updated and cached pages refreshed."
        >
          <div className="space-y-6">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Checkout &amp; Policies
              </h3>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="s-mode">Payment mode</Label>
                  <select
                    id="s-mode"
                    name="paymentMode"
                    defaultValue={settings.paymentMode}
                    className={`${ADMIN_SELECT_CLASS} w-full`}
                  >
                    <option value="full">Full payment at checkout (default)</option>
                    <option value="deposit">Deposit at checkout + balance link later</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-dep">Deposit percentage (%)</Label>
                  <input
                    id="s-dep"
                    name="depositPercent"
                    type="number"
                    min={1}
                    max={100}
                    defaultValue={settings.depositPercent}
                    required
                    className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-cancel">Free cancellation window (hours)</Label>
                  <input
                    id="s-cancel"
                    name="freeCancellationHours"
                    type="number"
                    min={0}
                    max={720}
                    defaultValue={settings.freeCancellationHours}
                    required
                    className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-checkout-expiry">Checkout expiry (minutes, 30–1440)</Label>
                  <input
                    id="s-checkout-expiry"
                    name="holdMinutes"
                    type="number"
                    min={30}
                    max={1440}
                    defaultValue={settings.holdMinutes}
                    required
                    className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-ov">Outside-valley rental surcharge (%)</Label>
                  <input
                    id="s-ov"
                    name="outsideValleySurchargePercent"
                    type="number"
                    min={0}
                    max={200}
                    defaultValue={settings.outsideValleySurchargePercent}
                    required
                    className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-rt">Round-trip transfer discount (%)</Label>
                  <input
                    id="s-rt"
                    name="roundTripDiscountPercent"
                    type="number"
                    min={0}
                    max={50}
                    defaultValue={settings.roundTripDiscountPercent}
                    required
                    className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-black/[0.05] pt-6">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Public Contact Channels
              </h3>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="s-email">Public contact email</Label>
                  <input
                    id="s-email"
                    name="contactEmail"
                    type="email"
                    defaultValue={settings.contactEmail}
                    required
                    className={`${ADMIN_INPUT_CLASS} w-full`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-phone">Public phone</Label>
                  <input
                    id="s-phone"
                    name="contactPhone"
                    defaultValue={settings.contactPhone}
                    required
                    className={`${ADMIN_INPUT_CLASS} w-full`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-wa">WhatsApp number (digits / +61...)</Label>
                  <input
                    id="s-wa"
                    name="whatsappNumber"
                    defaultValue={settings.whatsappNumber}
                    required
                    className={`${ADMIN_INPUT_CLASS} w-full`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-addr">Business address</Label>
                  <input
                    id="s-addr"
                    name="businessAddress"
                    defaultValue={settings.businessAddress}
                    required
                    className={`${ADMIN_INPUT_CLASS} w-full`}
                  />
                </div>
              </div>
            </div>
          </div>
        </AdminActionForm>
      </AdminSectionCard>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <SettingsAdminContent />
    </Suspense>
  );
}
