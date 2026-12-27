"use client";

import { Pencil } from "lucide-react";
import { useState, useTransition } from "react";
import { saveHotelAddonAction, setHotelAddonActiveAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import {
  type AdminHotelAddonItem,
  HotelAddonFormFields,
  type HotelAreaOption,
} from "@/components/admin/hotel-addon-form-fields";
import { Button } from "@/components/ui/button";

export function HotelAddonRowActions({
  hotel,
  areas,
  areaNames,
}: {
  hotel: AdminHotelAddonItem;
  areas: readonly HotelAreaOption[];
  /** The areas these rooms are offered in, to tell one row's buttons from another's. */
  areaNames: string;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggleActive() {
    setError(null);
    startTransition(async () => {
      const res = await setHotelAddonActiveAction({ hotelId: hotel.id, isActive: !hotel.isActive });
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setIsEditing(true)}
          aria-label={`Edit hotel rooms for ${areaNames}`}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={isPending}
          onClick={toggleActive}
          aria-label={`${hotel.isActive ? "Switch off" : "Switch on"} hotel rooms for ${areaNames}`}
          className="h-8 min-w-20 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          {hotel.isActive ? "Switch off" : "Switch on"}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <AdminDrawer
        open={isEditing}
        onClose={() => setIsEditing(false)}
        title="Edit hotel rooms"
        subtitle="Changes apply to new bookings only. Existing bookings keep their price."
      >
        <AdminActionForm
          action={saveHotelAddonAction}
          submitLabel="Save changes"
          successMessage="Hotel rooms updated."
        >
          <input type="hidden" name="id" value={hotel.id} />
          <HotelAddonFormFields idPrefix={`hotel-${hotel.id}`} areas={areas} hotel={hotel} />
        </AdminActionForm>
      </AdminDrawer>
    </>
  );
}
