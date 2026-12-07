"use client";

import { SlidersHorizontal } from "lucide-react";
import { useState, useTransition } from "react";
import { updateTourAddonsAction } from "@/app/admin/actions";
import { TourAddonsField } from "@/components/admin/tour-addons-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatAud } from "@/lib/formatters";
import type { TourAddon } from "@/server/db/schema";

export function TourAddonsManager({
  tourId,
  initialAddons,
}: {
  tourId: string;
  initialAddons: readonly TourAddon[];
}) {
  const [open, setOpen] = useState(false);
  const [draftAddons, setDraftAddons] = useState<TourAddon[]>(() => [...initialAddons]);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  function handleSave() {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateTourAddonsAction({ tourId, addons: draftAddons });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: "Add-ons saved." });
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {initialAddons.length > 0 ? (
          initialAddons.map((addon) => (
            <Badge key={addon.name} variant="outline" className="text-[11px] font-normal">
              {addon.name} · {formatAud(addon.priceCents)}
            </Badge>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">None</span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setFeedback(null);
            setOpen((prev) => !prev);
          }}
          className="h-7 px-2 text-xs"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          {open ? "Close" : "Edit add-ons"}
        </Button>
      </div>

      {open ? (
        <div className="mt-2 space-y-2.5">
          <TourAddonsField initialAddons={draftAddons} onChange={setDraftAddons} />
          <div className="flex items-center gap-3">
            <Button type="button" size="sm" disabled={isPending} onClick={handleSave}>
              {isPending ? "Saving..." : "Save add-ons"}
            </Button>
            {feedback ? (
              <span className={`text-xs ${feedback.ok ? "text-primary" : "text-destructive"}`}>
                {feedback.text}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
