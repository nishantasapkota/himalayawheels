import { ADMIN_INPUT_CLASS, ADMIN_SELECT_CLASS } from "@/components/admin/admin-ui";
import { Label } from "@/components/ui/label";
import { COUPON_TARGET_LABELS, COUPON_TARGETS, type CouponRules } from "@/lib/coupons";

export type AdminCouponItem = CouponRules & {
  id: string;
  description: string | null;
  useCount: number;
};

const dollars = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));

/** Fields shared by the create form and the edit drawer. Money is entered in AUD dollars. */
export function CouponFormFields({
  idPrefix,
  coupon,
}: {
  idPrefix: string;
  coupon?: AdminCouponItem;
}) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const inputClass = `${ADMIN_INPUT_CLASS} w-full`;
  const discountValue = coupon
    ? coupon.discountType === "fixed"
      ? dollars(coupon.discountValue)
      : String(coupon.discountValue)
    : undefined;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor={id("code")}>Code</Label>
        <input
          id={id("code")}
          name="code"
          required
          minLength={3}
          maxLength={30}
          autoComplete="off"
          spellCheck={false}
          placeholder="DASHAIN10"
          defaultValue={coupon?.code}
          className={`${inputClass} uppercase placeholder:normal-case`}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("value")}>Discount</Label>
        <div className="flex gap-2">
          <input
            id={id("value")}
            name="discountValue"
            type="number"
            required
            min="0.01"
            step="0.01"
            inputMode="decimal"
            placeholder="10"
            defaultValue={discountValue}
            className={`${inputClass} min-w-0 tabular-nums`}
          />
          <select
            name="discountType"
            aria-label="Discount type"
            defaultValue={coupon?.discountType ?? "percent"}
            className={`${ADMIN_SELECT_CLASS} shrink-0`}
          >
            <option value="percent">% off</option>
            <option value="fixed">AUD off</option>
          </select>
        </div>
      </div>

      <fieldset className="space-y-1.5 sm:col-span-2">
        <legend className="text-sm font-medium">Works on</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
          {COUPON_TARGETS.map((target) => (
            <label key={target} className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="appliesTo"
                value={target}
                defaultChecked={coupon ? coupon.appliesTo.includes(target) : true}
                className="h-4 w-4 accent-primary"
              />
              {COUPON_TARGET_LABELS[target]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor={id("starts")}>First day (optional)</Label>
        <input
          id={id("starts")}
          name="startsOn"
          type="date"
          defaultValue={coupon?.startsOn ?? undefined}
          className={`${inputClass} tabular-nums`}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("ends")}>Last day (optional)</Label>
        <input
          id={id("ends")}
          name="endsOn"
          type="date"
          defaultValue={coupon?.endsOn ?? undefined}
          className={`${inputClass} tabular-nums`}
        />
      </div>
      <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
        Nepal dates, checked on the day the customer pays, not the travel date.
      </p>

      <div className="space-y-1.5">
        <Label htmlFor={id("min")}>Minimum spend in AUD (optional)</Label>
        <input
          id={id("min")}
          name="minSpend"
          type="number"
          min="0.01"
          step="0.01"
          inputMode="decimal"
          placeholder="No minimum"
          defaultValue={coupon?.minSpendCents ? dollars(coupon.minSpendCents) : undefined}
          className={`${inputClass} tabular-nums`}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("max")}>Total uses (optional)</Label>
        <input
          id={id("max")}
          name="maxUses"
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          placeholder="No limit"
          defaultValue={coupon?.maxUses ?? undefined}
          className={`${inputClass} tabular-nums`}
        />
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={id("note")}>Note for your team (optional)</Label>
        <input
          id={id("note")}
          name="description"
          maxLength={200}
          placeholder="Instagram campaign, October"
          defaultValue={coupon?.description ?? undefined}
          className={inputClass}
        />
      </div>
    </div>
  );
}
