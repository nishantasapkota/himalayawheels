import { ADMIN_INPUT_CLASS, ADMIN_SELECT_CLASS } from "@/components/admin/admin-ui";
import { Label } from "@/components/ui/label";
import { HOLIDAY_KIND_LABELS, HOLIDAY_KINDS, type HolidayPeriod } from "@/lib/holidays";

export type AdminHolidayItem = HolidayPeriod & { id: string; isActive: boolean };

/** Fields shared by the create form and the edit drawer. */
export function HolidayFormFields({
  idPrefix,
  holiday,
}: {
  idPrefix: string;
  holiday?: AdminHolidayItem;
}) {
  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor={id("name")}>Name</Label>
        <input
          id={id("name")}
          name="name"
          required
          minLength={2}
          maxLength={80}
          placeholder="Dashain"
          defaultValue={holiday?.name}
          className={`${ADMIN_INPUT_CLASS} w-full`}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("kind")}>Type</Label>
        <select
          id={id("kind")}
          name="kind"
          defaultValue={holiday?.kind ?? "holiday"}
          className={`${ADMIN_SELECT_CLASS} w-full`}
        >
          {HOLIDAY_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {HOLIDAY_KIND_LABELS[kind]}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("starts")}>First day</Label>
        <input
          id={id("starts")}
          name="startsOn"
          type="date"
          required
          max="9999-12-31"
          defaultValue={holiday?.startsOn}
          className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("ends")}>Last day</Label>
        <input
          id={id("ends")}
          name="endsOn"
          type="date"
          required
          max="9999-12-31"
          defaultValue={holiday?.endsOn}
          className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
        />
      </div>
      <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
        Nepal dates, both days included. Customers see the name next to the holiday price.
      </p>
    </div>
  );
}
