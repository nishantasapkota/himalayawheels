"use client";

import { Pencil } from "lucide-react";
import { useState, useTransition } from "react";
import { saveCouponAction, setCouponActiveAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { type AdminCouponItem, CouponFormFields } from "@/components/admin/coupon-form-fields";
import { Button } from "@/components/ui/button";

export function CouponRowActions({ coupon }: { coupon: AdminCouponItem }) {
  const [isEditing, setIsEditing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggleActive() {
    setError(null);
    startTransition(async () => {
      const res = await setCouponActiveAction({
        couponId: coupon.id,
        isActive: !coupon.isActive,
      });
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
          aria-label={`Edit ${coupon.code}`}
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
          aria-label={`${coupon.isActive ? "Switch off" : "Switch on"} ${coupon.code}`}
          className="h-8 min-w-20 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          {coupon.isActive ? "Switch off" : "Switch on"}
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
        title={`Edit ${coupon.code}`}
        subtitle="Changes apply to new checkouts only. Existing bookings keep their price."
      >
        <AdminActionForm
          action={saveCouponAction}
          submitLabel="Save changes"
          successMessage="Coupon updated."
        >
          <input type="hidden" name="id" value={coupon.id} />
          <CouponFormFields idPrefix={`coupon-${coupon.id}`} coupon={coupon} />
        </AdminActionForm>
      </AdminDrawer>
    </>
  );
}
