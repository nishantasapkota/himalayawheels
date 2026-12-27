"use client";

import { Plus, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ADMIN_INPUT_CLASS } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { HOTEL_ROOM_CAPACITY, type HotelAddon } from "@/lib/hotel-addons";

export type AdminHotelAddonItem = HotelAddon & {
  zoneIds: string[];
  isActive: boolean;
};

export type HotelAreaOption = { id: string; name: string; isActive: boolean };

type Row = { key: number; name: string; price: string; group: string };

let nextKey = 0;
const blankRow = (): Row => ({ key: nextKey++, name: "", price: "", group: "" });

const toRow = (item: { name: string; priceCents: number; group?: string | null }): Row => ({
  key: nextKey++,
  name: item.name,
  price: item.priceCents % 100 === 0 ? String(item.priceCents / 100) : (item.priceCents / 100).toFixed(2),
  group: item.group ?? "",
});

/** Blank rows are skipped. A missing price becomes -1, which the server refuses. */
function serializeRows(rows: readonly Row[]) {
  return rows
    .filter((row) => row.name.trim() || row.price.trim() || row.group.trim())
    .map((row) => ({
      name: row.name,
      priceCents:
        row.price.trim() !== "" && Number(row.price) >= 0 ? Math.round(Number(row.price) * 100) : -1,
      group: row.group,
    }));
}

/** Fields shared by the create form and the edit drawer. Money is entered in AUD dollars. */
export function HotelAddonFormFields({
  idPrefix,
  areas,
  hotel,
}: {
  idPrefix: string;
  areas: readonly HotelAreaOption[];
  hotel?: AdminHotelAddonItem;
}) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const roomsInputRef = useRef<HTMLInputElement>(null);
  const [rooms, setRooms] = useState<Row[]>(() => hotel?.roomTypes.map(toRow) ?? [blankRow()]);
  const [extras, setExtras] = useState<Row[]>(() => hotel?.extras.map(toRow) ?? []);

  // The create form resets itself after saving; the rows live in state, so clear them too.
  useEffect(() => {
    const form = roomsInputRef.current?.form;
    if (!form) return;
    const handleReset = () => {
      setRooms([blankRow()]);
      setExtras([]);
    };
    form.addEventListener("reset", handleReset);
    return () => form.removeEventListener("reset", handleReset);
  }, []);

  const groups = [...new Set(extras.map((row) => row.group.trim()).filter(Boolean))];

  return (
    <div className="space-y-5">
      <input
        ref={roomsInputRef}
        type="hidden"
        name="roomTypesJson"
        value={JSON.stringify(serializeRows(rooms))}
      />
      <input type="hidden" name="extrasJson" value={JSON.stringify(serializeRows(extras))} />

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Destination areas</legend>
        <p className="text-xs text-muted-foreground">
          Customers can add a room when their airport transfer goes to one of these areas.
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
          {areas.map((area) => (
            <label key={area.id} className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="zoneIds"
                value={area.id}
                defaultChecked={hotel?.zoneIds.includes(area.id)}
                className="h-4 w-4 accent-primary"
              />
              {area.name}
              {area.isActive ? "" : " (off)"}
            </label>
          ))}
        </div>
      </fieldset>

      <RowSection
        title="Room types"
        hint={`Price per room per night. Each room holds up to ${HOTEL_ROOM_CAPACITY} people.`}
        addLabel="Add room type"
        onAdd={() => setRooms((prev) => [...prev, blankRow()])}
      >
        {rooms.map((row, idx) => (
          <RowFields
            key={row.key}
            row={row}
            label={`Room type ${idx + 1}`}
            namePlaceholder={idx === 0 ? "Normal" : "Deluxe"}
            priceLabel="AUD per night"
            onChange={(next) => setRooms((prev) => prev.map((r) => (r.key === row.key ? next : r)))}
            onRemove={() => setRooms((prev) => prev.filter((r) => r.key !== row.key))}
          />
        ))}
      </RowSection>

      <RowSection
        title="Extras (optional)"
        hint="Charged once per booking. Use 0 for free. Give extras the same group name when customers may pick only one of them."
        addLabel="Add extra"
        onAdd={() => setExtras((prev) => [...prev, blankRow()])}
      >
        <datalist id={id("groups")}>
          {groups.map((group) => (
            <option key={group} value={group} />
          ))}
        </datalist>
        {extras.map((row, idx) => (
          <RowFields
            key={row.key}
            row={row}
            label={`Extra ${idx + 1}`}
            namePlaceholder="Breakfast"
            priceLabel="AUD"
            groupListId={id("groups")}
            onChange={(next) =>
              setExtras((prev) => prev.map((r) => (r.key === row.key ? next : r)))
            }
            onRemove={() => setExtras((prev) => prev.filter((r) => r.key !== row.key))}
          />
        ))}
      </RowSection>
    </div>
  );
}

function RowSection({
  title,
  hint,
  addLabel,
  onAdd,
  children,
}: {
  title: string;
  hint: string;
  addLabel: string;
  onAdd: () => void;
  children: ReactNode;
}) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-border bg-secondary/25 p-4">
      <legend className="sr-only">{title}</legend>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onAdd}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {addLabel}
        </Button>
      </div>
      {children}
    </fieldset>
  );
}

function RowFields({
  row,
  label,
  namePlaceholder,
  priceLabel,
  groupListId,
  onChange,
  onRemove,
}: {
  row: Row;
  label: string;
  namePlaceholder: string;
  priceLabel: string;
  /** Set for extras, which can belong to a group. */
  groupListId?: string;
  onChange: (row: Row) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        aria-label={`${label} name`}
        maxLength={80}
        placeholder={namePlaceholder}
        value={row.name}
        onChange={(e) => onChange({ ...row, name: e.target.value })}
        className={`${ADMIN_INPUT_CLASS} min-w-32 flex-[2]`}
      />
      <input
        aria-label={`${label} price in ${priceLabel}`}
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        placeholder={priceLabel}
        value={row.price}
        onChange={(e) => onChange({ ...row, price: e.target.value })}
        className={`${ADMIN_INPUT_CLASS} w-32 tabular-nums`}
      />
      {groupListId ? (
        <input
          aria-label={`${label} group`}
          maxLength={60}
          list={groupListId}
          placeholder="Group (optional)"
          value={row.group}
          onChange={(e) => onChange({ ...row, group: e.target.value })}
          className={`${ADMIN_INPUT_CLASS} min-w-32 flex-1`}
        />
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onRemove}
        aria-label={`Remove ${row.name.trim() || label.toLowerCase()}`}
        className="text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
