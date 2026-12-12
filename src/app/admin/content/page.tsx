import { ChevronRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ADMIN_SURFACE_CLASS, AdminPageHeader, AdminPageSkeleton } from "@/components/admin/admin-ui";
import { Badge } from "@/components/ui/badge";
import { formatNepalDate } from "@/lib/formatters";
import {
  SECTION_GROUPS,
  SITE_SECTIONS,
  type SectionGroup,
} from "@/lib/site-content/sections";
import { cn } from "@/lib/utils";
import { requirePageRole } from "@/server/auth/session";
import { listSiteContentStatus } from "@/server/services/site-content.service";

const RELATED: { href: string; label: string; description: string }[] = [
  { href: "/admin/carousel", label: "Homepage carousel", description: "Vehicle slides on the homepage" },
  { href: "/admin/cms", label: "FAQ & travel guides", description: "Questions and articles" },
  { href: "/admin/settings", label: "Settings", description: "Email, phone, address, cancellation hours" },
];

async function SiteContentIndex() {
  await requirePageRole(["staff", "admin"]);
  const statuses = await listSiteContentStatus();
  const customizedCount = statuses.filter((s) => s.customized).length;

  const groups = (Object.keys(SECTION_GROUPS) as SectionGroup[]).map((group) => ({
    group,
    ...SECTION_GROUPS[group],
    items: statuses.filter((s) => SITE_SECTIONS[s.key].group === group),
  }));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Content"
        title="Site content"
        description="Edit the text, links and photos on every public page. Changes go live as soon as you save."
        actions={
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] tabular-nums">
            <strong className="font-semibold text-foreground">{customizedCount}</strong> of{" "}
            {statuses.length} sections edited
          </div>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_280px]">
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.group} className={cn(ADMIN_SURFACE_CLASS, "overflow-hidden")}>
              <div className="border-b border-black/[0.05] px-6 py-4">
                <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">{g.title}</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">{g.description}</p>
              </div>
              <ul className="divide-y divide-black/[0.05]">
                {g.items.map((item) => {
                  const def = SITE_SECTIONS[item.key];
                  return (
                    <li key={item.key} className="group relative flex items-center gap-4 px-6 py-3.5 transition-colors hover:bg-black/[0.02]">
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/admin/content/${item.key}`}
                          className="font-medium text-foreground after:absolute after:inset-0"
                        >
                          {def.title}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">{def.description}</p>
                      </div>
                      <div className="hidden shrink-0 text-right sm:block">
                        {item.customized ? (
                          <>
                            <Badge>Edited</Badge>
                            {item.updatedAt ? (
                              <p className="mt-1 text-[11px] text-muted-foreground">
                                {formatNepalDate(item.updatedAt)}
                                {item.updatedByName ? ` · ${item.updatedByName}` : ""}
                              </p>
                            ) : null}
                          </>
                        ) : (
                          <Badge variant="secondary">Original</Badge>
                        )}
                      </div>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <aside className="space-y-3 xl:sticky xl:top-6 xl:self-start">
          <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            Managed elsewhere
          </p>
          {RELATED.map((r) => (
            <Link
              key={r.href}
              href={r.href}
              className={cn(ADMIN_SURFACE_CLASS, "block px-4 py-3 transition-colors hover:bg-black/[0.02]")}
            >
              <span className="text-sm font-medium text-foreground">{r.label}</span>
              <span className="block text-xs text-muted-foreground">{r.description}</span>
            </Link>
          ))}
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-1 pt-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Open the live site
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </aside>
      </div>
    </div>
  );
}

export default function AdminSiteContentPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton rows={3} />}>
      <SiteContentIndex />
    </Suspense>
  );
}
