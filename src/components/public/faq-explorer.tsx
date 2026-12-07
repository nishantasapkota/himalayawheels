"use client";

import { Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

export type FaqExplorerItem = {
  id: string;
  question: string;
  answer: string;
};

export function FaqExplorer({ items }: { items: FaqExplorerItem[] }) {
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.question.toLowerCase().includes(q) || i.answer.toLowerCase().includes(q),
    );
  }, [items, query]);

  return (
    <div className="space-y-6">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search answers (e.g. Stripe, cancellation, driver, airport)..."
          aria-label="Search frequently asked questions"
          className="h-12 w-full rounded-full border border-black/[0.1] bg-[#f6f8fb] pl-11 pr-11 text-sm text-[#0b1526] placeholder:text-muted-foreground transition-colors focus:border-[#3d8fce] focus:bg-white focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-black/[0.06] hover:text-[#0b1526]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[24px] bg-[#f6f8fb] p-10 text-center">
          <p className="font-display text-xl text-[#0b1526]">No matching questions</p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Try another keyword or message our Kathmandu dispatch team directly.
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-4 min-h-[40px] rounded-full bg-[#0b1526] px-5 text-xs font-semibold text-white transition-all hover:bg-[#3d8fce] active:scale-[0.97]"
          >
            Reset search
          </button>
        </div>
      ) : (
        <div className="divide-y divide-black/[0.08] border-y border-black/[0.08]">
          {filtered.map((item, idx) => {
            const isOpen = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            const num = String(idx + 1).padStart(2, "0");
            return (
              <div key={item.id} className="py-1">
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenId((prev) => (prev === item.id ? null : item.id))}
                    className="group flex w-full items-center gap-4 py-5 text-left transition-colors active:opacity-80"
                  >
                    <span className="w-7 shrink-0 font-mono text-xs font-medium text-[#3d8fce] tabular-nums">
                      {num}
                    </span>
                    <span className="flex-1 text-base font-medium text-[#0b1526] transition-colors group-hover:text-[#3d8fce] sm:text-[17px]">
                      {item.question}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all duration-200 ease-[var(--ease-out)]",
                        isOpen
                          ? "rotate-45 border-[#0b1526] bg-[#0b1526] text-white"
                          : "border-black/10 bg-[#f6f8fb] text-[#0b1526] group-hover:border-[#3d8fce]/40",
                      )}
                    >
                      <Plus className="h-4 w-4" />
                    </span>
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  className={cn(
                    "grid transition-[grid-template-rows,opacity] duration-300 ease-[var(--ease-drawer)] motion-reduce:transition-none",
                    isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="pb-6 pl-11 pr-6 text-sm leading-7 text-muted-foreground sm:text-[15px]">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
