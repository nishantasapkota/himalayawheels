"use client";

import { Pencil } from "lucide-react";
import { useState, useTransition } from "react";
import {
  type ActionResult,
  deleteHolidayAction,
  saveHolidayAction,
  setHolidayActiveAction,
} from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { type AdminHolidayItem, HolidayFormFields } from "@/components/admin/holiday-form-fields";
import { Button } from "@/components/ui/button";

const BUTTON_CLASS = "h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100";

export function HolidayRowActions({ holiday }: { holiday: AdminHolidayItem }) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<ActionResult>) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <>
      {confirmingDelete ? (
        <div className="inline-flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="destructive"
            autoFocus
            disabled={isPending}
            onClick={() => run(() => deleteHolidayAction({ holidayId: holiday.id }))}
            className={BUTTON_CLASS}
          >
            {isPending ? "Deleting..." : `Delete ${holiday.name}`}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() => setConfirmingDelete(false)}
            className={BUTTON_CLASS}
          >
            Keep
          </Button>
        </div>
      ) : (
        <div className="inline-flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setIsEditing(true)}
            aria-label={`Edit ${holiday.name}`}
            className={BUTTON_CLASS}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() =>
              run(() =>
                setHolidayActiveAction({ holidayId: holiday.id, isActive: !holiday.isActive }),
              )
            }
            aria-label={`${holiday.isActive ? "Switch off" : "Switch on"} ${holiday.name}`}
            className={`${BUTTON_CLASS} min-w-20`}
          >
            {holiday.isActive ? "Switch off" : "Switch on"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() => setConfirmingDelete(true)}
            aria-label={`Delete ${holiday.name}`}
            className={`${BUTTON_CLASS} text-destructive hover:text-destructive`}
          >
            Delete
          </Button>
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <AdminDrawer
        open={isEditing}
        onClose={() => setIsEditing(false)}
        title={`Edit ${holiday.name}`}
        subtitle="Changes apply to new bookings only. Existing bookings keep their price."
      >
        <AdminActionForm
          action={saveHolidayAction}
          submitLabel="Save changes"
          successMessage="Saved."
        >
          <input type="hidden" name="id" value={holiday.id} />
          <HolidayFormFields idPrefix={`holiday-${holiday.id}`} holiday={holiday} />
        </AdminActionForm>
      </AdminDrawer>
    </>
  );
}
