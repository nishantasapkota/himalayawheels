"use client";

import { BedDouble, Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatAud } from "@/lib/formatters";
import {
  HOTEL_ROOM_CAPACITY,
  type HotelAddon,
  type HotelExtra,
  type HotelStay,
  MAX_HOTEL_NIGHTS,
  MAX_HOTEL_ROOMS,
  minRoomsFor,
  priceHotelStay,
  toggleHotelExtra,
} from "@/lib/hotel-addons";
import { cn } from "@/lib/utils";

export type WizardHotel = HotelAddon & {
  /** Destination areas the rooms are offered in. */
  areaSlugs: readonly string[];
};

const extraPrice = (extra: HotelExtra) =>
  extra.priceCents === 0 ? "Free" : `+${formatAud(extra.priceCents)}`;

/** Optional hotel stay on an airport transfer: one room type, rooms, nights, extras. */
export function HotelStayFields({
  hotel,
  passengers,
  value,
  onChange,
}: {
  hotel: WizardHotel;
  passengers: number;
  value: HotelStay | null;
  onChange: (value: HotelStay | null) => void;
}) {
  const minRooms = minRoomsFor(passengers);
  const priced = value ? priceHotelStay(hotel, value) : null;

  function chooseRoom(roomType: string) {
    onChange({
      hotelId: hotel.id,
      roomType,
      rooms: value?.rooms ?? minRooms,
      nights: value?.nights ?? 1,
      extras: value?.extras ?? [],
    });
  }

  const groups = [...new Set(hotel.extras.flatMap((e) => e.group ?? []))];
  const ungrouped = hotel.extras.filter((e) => e.group === null);

  return (
    <Card className="rounded-2xl border-border/80 shadow-xs">
      <CardContent className="space-y-5 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground">
                Add a hotel stay (optional)
              </h2>
              <p className="text-xs text-muted-foreground">
                Check in on your travel date. Up to {HOTEL_ROOM_CAPACITY} people per room.
              </p>
            </div>
          </div>
          {value ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
              Remove
            </Button>
          ) : null}
        </div>

        <fieldset className="min-w-0 space-y-2">
          <legend className="text-[13px] font-medium text-foreground/90">Room type</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {hotel.roomTypes.map((room) => (
              <OptionTile
                key={room.name}
                type="radio"
                name="hotel-room"
                checked={value?.roomType === room.name}
                onChange={() => chooseRoom(room.name)}
                label={room.name}
                price={
                  <>
                    {formatAud(room.priceCents)}
                    <span className="font-normal text-muted-foreground"> / night</span>
                  </>
                }
              />
            ))}
          </div>
        </fieldset>

        {value ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Stepper
                label="Rooms"
                hint={
                  minRooms > 1
                    ? `${passengers} passengers need at least ${minRooms}.`
                    : undefined
                }
                value={value.rooms}
                min={minRooms}
                max={MAX_HOTEL_ROOMS}
                onChange={(rooms) => onChange({ ...value, rooms })}
              />
              <Stepper
                label="Nights"
                value={value.nights}
                min={1}
                max={MAX_HOTEL_NIGHTS}
                onChange={(nights) => onChange({ ...value, nights })}
              />
            </div>

            {groups.map((group) => {
              const options = hotel.extras.filter((e) => e.group === group);
              const chosen = options.find((e) => value.extras.includes(e.name));
              return (
                <fieldset key={group} className="min-w-0 space-y-2">
                  <legend className="text-[13px] font-medium text-foreground/90">
                    {group} <span className="font-normal text-muted-foreground">(choose one)</span>
                  </legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {options.map((extra) => (
                      <OptionTile
                        key={extra.name}
                        type="radio"
                        name={`hotel-extra-${group}`}
                        checked={chosen === extra}
                        onChange={() =>
                          onChange({
                            ...value,
                            extras: toggleHotelExtra(hotel.extras, value.extras, extra.name),
                          })
                        }
                        label={extra.name}
                        price={extraPrice(extra)}
                      />
                    ))}
                    <OptionTile
                      type="radio"
                      name={`hotel-extra-${group}`}
                      checked={!chosen}
                      onChange={() =>
                        onChange({
                          ...value,
                          extras: value.extras.filter((name) => name !== chosen?.name),
                        })
                      }
                      label="None"
                    />
                  </div>
                </fieldset>
              );
            })}

            {ungrouped.length > 0 ? (
              <fieldset className="min-w-0 space-y-2">
                <legend className="text-[13px] font-medium text-foreground/90">Extras</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ungrouped.map((extra) => (
                    <OptionTile
                      key={extra.name}
                      type="checkbox"
                      checked={value.extras.includes(extra.name)}
                      onChange={() =>
                        onChange({
                          ...value,
                          extras: toggleHotelExtra(hotel.extras, value.extras, extra.name),
                        })
                      }
                      label={extra.name}
                      price={extraPrice(extra)}
                    />
                  ))}
                </div>
              </fieldset>
            ) : null}

            {priced?.ok ? (
              <p
                aria-live="polite"
                className="flex justify-between gap-3 rounded-xl bg-secondary/60 px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                Hotel stay
                <span className="tabular-nums">{formatAud(priced.totalCents)}</span>
              </p>
            ) : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

function OptionTile({
  type,
  name,
  checked,
  onChange,
  label,
  price,
}: {
  type: "radio" | "checkbox";
  name?: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  price?: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-sm transition-[border-color,background-color,box-shadow] duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring",
        checked
          ? "border-primary bg-primary/[0.06] ring-1 ring-primary/30"
          : "border-input bg-card hover:border-foreground/30",
      )}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <input
          type={type}
          name={name}
          checked={checked}
          onChange={onChange}
          className="h-4 w-4 shrink-0 accent-primary"
        />
        <span className="min-w-0 break-words font-medium text-foreground">{label}</span>
      </span>
      {price ? (
        <span className="shrink-0 font-semibold text-foreground tabular-nums">{price}</span>
      ) : null}
    </label>
  );
}

function Stepper({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <p className="text-[13px] font-medium text-foreground/90">{label}</p>
      <div className="flex h-11 items-center justify-between rounded-xl border border-input bg-card px-1.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Fewer ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </Button>
        <span aria-live="polite" className="text-sm font-semibold tabular-nums">
          {value}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`More ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
