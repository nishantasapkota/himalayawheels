"use client";

import { type FormEvent, type ReactNode, useState, useTransition } from "react";
import type { ActionResult } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";

export function AdminActionForm({
  action,
  submitLabel,
  successMessage = "Saved.",
  resetOnSuccess = false,
  onSuccess,
  className,
  children,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  submitLabel: string;
  successMessage?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    setFeedback(null);

    startTransition(async () => {
      const res = await action(formData);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: successMessage });
      if (resetOnSuccess) form.reset();
      onSuccess?.();
    });
  }

  return (
    <form onSubmit={handleSubmit} className={className}>
      {children}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          size="sm"
          disabled={isPending}
          className="h-9 rounded-xl px-4 shadow-xs active:scale-[0.98] motion-reduce:active:scale-100"
        >
          {isPending ? "Saving..." : submitLabel}
        </Button>
        {feedback ? (
          <span
            role="status"
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
              feedback.ok
                ? "bg-emerald-500/10 text-emerald-700"
                : "bg-destructive/10 text-destructive"
            }`}
          >
            {feedback.text}
          </span>
        ) : null}
      </div>
    </form>
  );
}
