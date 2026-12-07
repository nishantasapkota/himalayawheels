import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const ADMIN_SURFACE_CLASS =
  "rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06]";

export const ADMIN_TABLE_SURFACE_CLASS =
  "overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06]";

export const ADMIN_TABLE_HEAD_CLASS =
  "border-b border-black/[0.05] bg-[#f8f9fb] text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground";

export const ADMIN_TABLE_BODY_CLASS = "divide-y divide-black/[0.05]";

export const ADMIN_TABLE_ROW_CLASS = "transition-colors hover:bg-black/[0.02]";

export const ADMIN_FILTER_BAR_CLASS =
  "flex flex-wrap items-center gap-2.5 rounded-2xl bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06]";

export const ADMIN_INPUT_CLASS =
  "h-9 rounded-xl border border-black/[0.1] bg-white px-3 text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export const ADMIN_SELECT_CLASS =
  "h-9 rounded-xl border border-black/[0.1] bg-white px-3 text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export const ADMIN_TEXTAREA_CLASS =
  "w-full rounded-xl border border-black/[0.1] bg-white px-3 py-2 text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export const ADMIN_BUTTON_TACTILE_CLASS =
  "rounded-xl active:scale-[0.98] motion-reduce:active:scale-100";

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? (
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06]">
            <span className="h-1.5 w-1.5 rounded-full bg-primary/70" />
            <span>{eyebrow}</span>
          </div>
        ) : null}
        <h1
          className={cn(
            "text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-[28px]",
            eyebrow ? "mt-2.5" : undefined,
          )}
        >
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function AdminSectionCard({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <section className={cn(ADMIN_SURFACE_CLASS, "overflow-hidden", className)}>
      {title || description || action ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.05] px-6 py-4">
          <div>
            {title ? (
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {action ? <div className="flex items-center gap-2">{action}</div> : null}
        </div>
      ) : null}
      <div className={cn("p-6", contentClassName)}>{children}</div>
    </section>
  );
}

export function AdminCollapsibleCreate({
  title,
  description,
  triggerLabel,
  defaultOpen = false,
  children,
}: {
  title: string;
  description?: string;
  triggerLabel: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      open={defaultOpen}
      className={cn(ADMIN_SURFACE_CLASS, "group overflow-hidden")}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-black/[0.015] [&::-webkit-details-marker]:hidden">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            {title}
          </h2>
          {description ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
        <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-medium text-primary-foreground shadow-xs transition-transform duration-150 group-open:bg-secondary group-open:text-foreground">
          <Plus
            className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-45"
            aria-hidden="true"
          />
          <span className="group-open:hidden">{triggerLabel}</span>
          <span className="hidden group-open:inline">Close</span>
        </span>
      </summary>
      <div className="border-t border-black/[0.05] p-6">{children}</div>
    </details>
  );
}

export function AdminPageSkeleton({ rows = 1 }: { rows?: number }) {
  return (
    <div className="space-y-6">
      <div className="h-20 animate-pulse rounded-2xl bg-secondary/50" />
      <div className="h-16 animate-pulse rounded-2xl bg-secondary/50" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-80 animate-pulse rounded-2xl bg-secondary/50" />
      ))}
    </div>
  );
}
