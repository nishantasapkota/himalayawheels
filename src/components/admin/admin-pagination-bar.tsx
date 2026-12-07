import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function AdminPaginationBar({
  totalCount,
  page,
  pageSize,
  totalPages,
  prevHref,
  nextHref,
  itemLabel = "items",
}: {
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  prevHref: string | null;
  nextHref: string | null;
  itemLabel?: string;
}) {
  const start = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalCount);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.05] bg-[#f8f9fb] px-5 py-3 text-xs text-muted-foreground">
      <span className="tabular-nums">
        Showing{" "}
        <strong className="font-semibold text-foreground">
          {start}–{end}
        </strong>{" "}
        of <strong className="font-semibold text-foreground">{totalCount}</strong> {itemLabel}
      </span>
      <div className="flex items-center gap-1.5">
        {prevHref ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-8 gap-1 rounded-xl bg-white px-2.5 text-xs shadow-2xs active:scale-[0.97] motion-reduce:active:scale-100"
          >
            <Link href={prevHref}>
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </Link>
          </Button>
        ) : (
          <Button size="sm" variant="outline" disabled className="h-8 gap-1 rounded-xl bg-white/60 px-2.5 text-xs">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Prev
          </Button>
        )}
        <span className="px-2 font-medium text-foreground tabular-nums">
          Page {page} of {totalPages}
        </span>
        {nextHref ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-8 gap-1 rounded-xl bg-white px-2.5 text-xs shadow-2xs active:scale-[0.97] motion-reduce:active:scale-100"
          >
            <Link href={nextHref}>
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button size="sm" variant="outline" disabled className="h-8 gap-1 rounded-xl bg-white/60 px-2.5 text-xs">
            Next
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}
