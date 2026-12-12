"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteCarouselSlideAction } from "@/app/admin/actions";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import {
  CarouselSlideForm,
  type CarouselSlideFormValues,
  type CarouselVehicleOption,
} from "@/components/admin/carousel-slide-form";
import { Button } from "@/components/ui/button";

export function CarouselSlideRowActions({
  slide,
  label,
  vehicles,
}: {
  slide: CarouselSlideFormValues;
  label: string;
  vehicles: CarouselVehicleOption[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [isDeleting, startDelete] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleDelete() {
    if (!window.confirm(`Remove "${label}" from the homepage carousel?`)) return;
    setError(null);
    startDelete(async () => {
      const res = await deleteCarouselSlideAction({ id: slide.id });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setEditing(true)}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleDelete}
          disabled={isDeleting}
          aria-label={`Delete slide ${label}`}
          className="h-8 gap-1 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          {isDeleting ? "Deleting…" : "Delete"}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <AdminDrawer
        open={editing}
        onClose={() => setEditing(false)}
        title="Edit carousel slide"
        subtitle={label}
      >
        <CarouselSlideForm vehicles={vehicles} slide={slide} />
      </AdminDrawer>
    </>
  );
}
