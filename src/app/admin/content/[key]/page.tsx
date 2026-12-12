import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageHeader, AdminPageSkeleton } from "@/components/admin/admin-ui";
import { SiteContentEditor } from "@/components/admin/site-content-editor";
import { formatNepalDate } from "@/lib/formatters";
import { isSiteContentKey, SECTION_GROUPS, SITE_SECTIONS } from "@/lib/site-content/sections";
import { requirePageRole } from "@/server/auth/session";
import { getSiteSectionForEdit } from "@/server/services/site-content.service";

type Params = Promise<{ key: string }>;

async function SectionEditorContent({ params }: { params: Params }) {
  const [, { key }] = await Promise.all([requirePageRole(["staff", "admin"]), params]);
  const decoded = decodeURIComponent(key);
  if (!isSiteContentKey(decoded)) notFound();

  const def = SITE_SECTIONS[decoded];
  const { value, customized, updatedAt } = await getSiteSectionForEdit(decoded);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link
        href="/admin/content"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Site content
      </Link>
      <AdminPageHeader
        eyebrow={SECTION_GROUPS[def.group].title}
        title={def.title}
        description={
          customized && updatedAt
            ? `${def.description} Last edited ${formatNepalDate(updatedAt)}.`
            : def.description
        }
      />
      <SiteContentEditor
        key={decoded}
        sectionKey={decoded}
        initialValue={value as Record<string, unknown>}
        customized={customized}
      />
    </div>
  );
}

export default function AdminSiteContentSectionPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<AdminPageSkeleton rows={1} />}>
      <SectionEditorContent params={params} />
    </Suspense>
  );
}
