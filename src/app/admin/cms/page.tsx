import Link from "next/link";
import { Suspense } from "react";
import { upsertFaqAction, upsertGuideAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminPaginationBar } from "@/components/admin/admin-pagination-bar";
import {
  ADMIN_BUTTON_TACTILE_CLASS,
  ADMIN_FILTER_BAR_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_SELECT_CLASS,
  ADMIN_TABLE_BODY_CLASS,
  ADMIN_TABLE_HEAD_CLASS,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_SURFACE_CLASS,
  ADMIN_TEXTAREA_CLASS,
  AdminCollapsibleCreate,
  AdminPageHeader,
  AdminPageSkeleton,
} from "@/components/admin/admin-ui";
import { FaqRowActions, GuideRowActions } from "@/components/admin/cms-row-actions";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { GUIDE_POST_STATUSES, type GuidePostStatus } from "@/lib/constants";
import { requirePageRole } from "@/server/auth/session";
import { listAdminCmsPaginated } from "@/server/services/admin.service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function buildHref(params: {
  q?: string;
  status?: GuidePostStatus;
  faqPage?: number;
  guidePage?: number;
}) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.status) sp.set("status", params.status);
  if (params.faqPage && params.faqPage > 1) sp.set("faqPage", String(params.faqPage));
  if (params.guidePage && params.guidePage > 1) sp.set("guidePage", String(params.guidePage));
  const qs = sp.toString();
  return qs ? `/admin/cms?${qs}` : "/admin/cms";
}

async function CmsAdminContent({ searchParams }: { searchParams: SearchParams }) {
  const [, raw] = await Promise.all([requirePageRole(["staff", "admin"]), searchParams]);
  const q = str(raw.q)?.trim() || undefined;
  const rawStatus = str(raw.status);
  const status = GUIDE_POST_STATUSES.includes(rawStatus as GuidePostStatus)
    ? (rawStatus as GuidePostStatus)
    : undefined;
  const faqPage = Math.max(1, Number.parseInt(str(raw.faqPage) ?? "1", 10) || 1);
  const guidePage = Math.max(1, Number.parseInt(str(raw.guidePage) ?? "1", 10) || 1);

  const data = await listAdminCmsPaginated({ q, status, faqPage, guidePage, pageSize: 15 });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Catalog"
        title="FAQ & Travel Guide CMS"
        description="Plain Markdown content rendered safely without raw HTML injection."
        actions={
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] tabular-nums">
            <span>
              <strong className="font-semibold text-foreground">{data.faqTotal}</strong> FAQs
            </span>
            <span className="text-black/15">·</span>
            <span>
              <strong className="font-semibold text-foreground">{data.guideTotal}</strong> guides
            </span>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminCollapsibleCreate
          title="Add FAQ entry"
          description="Publish an answer to common traveler questions."
          triggerLabel="Add FAQ"
        >
          <AdminActionForm
            action={upsertFaqAction}
            submitLabel="Save FAQ"
            successMessage="FAQ saved."
            resetOnSuccess
          >
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="faq-q">Question</Label>
                <input id="faq-q" name="question" required className={`${ADMIN_INPUT_CLASS} w-full`} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="faq-a">Answer</Label>
                <textarea
                  id="faq-a"
                  name="answer"
                  rows={3}
                  required
                  className={ADMIN_TEXTAREA_CLASS}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="faq-cat">Category</Label>
                  <input
                    id="faq-cat"
                    name="category"
                    defaultValue="general"
                    className={`${ADMIN_INPUT_CLASS} w-full`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="faq-sort">Sort order</Label>
                  <input
                    id="faq-sort"
                    name="sortOrder"
                    type="number"
                    defaultValue={10}
                    className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  name="isPublished"
                  defaultChecked
                  className="h-4 w-4 accent-primary"
                />
                Published
              </label>
            </div>
          </AdminActionForm>
        </AdminCollapsibleCreate>

        <AdminCollapsibleCreate
          title="Add Travel Guide post"
          description="Write a Markdown article for the public travel guide."
          triggerLabel="Add guide"
        >
          <AdminActionForm
            action={upsertGuideAction}
            submitLabel="Save guide post"
            successMessage="Guide post saved."
            resetOnSuccess
          >
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="g-title">Title</Label>
                  <input id="g-title" name="title" required className={`${ADMIN_INPUT_CLASS} w-full`} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="g-slug">Slug</Label>
                  <input
                    id="g-slug"
                    name="slug"
                    required
                    placeholder="pokhara-road-guide"
                    className={`${ADMIN_INPUT_CLASS} w-full font-mono text-xs`}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="g-excerpt">Excerpt</Label>
                <input id="g-excerpt" name="excerpt" required className={`${ADMIN_INPUT_CLASS} w-full`} />
              </div>
              <ImageUploadField folder="guides" name="coverImageUrl" />
              <div className="space-y-1.5">
                <Label htmlFor="g-cover-alt">Cover image description (alt text)</Label>
                <input
                  id="g-cover-alt"
                  name="coverImageAlt"
                  maxLength={200}
                  placeholder="Defaults to the post title"
                  className={`${ADMIN_INPUT_CLASS} w-full`}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="g-body">Body (Markdown: ## headings, paragraphs, - lists)</Label>
                <textarea
                  id="g-body"
                  name="body"
                  rows={4}
                  required
                  className={ADMIN_TEXTAREA_CLASS}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="g-tags">Tags (comma-separated)</Label>
                  <input
                    id="g-tags"
                    name="tagsText"
                    placeholder="Planning, Routes"
                    className={`${ADMIN_INPUT_CLASS} w-full`}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="g-status">Status</Label>
                  <select id="g-status" name="status" className={`${ADMIN_SELECT_CLASS} w-full`}>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>
            </div>
          </AdminActionForm>
        </AdminCollapsibleCreate>
      </div>

      {/* Shared filter bar */}
      <form method="GET" action="/admin/cms" className={ADMIN_FILTER_BAR_CLASS}>
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search FAQs and travel guides..."
          className={`${ADMIN_INPUT_CLASS} min-w-[220px] flex-1 sm:max-w-xs`}
        />
        <select
          name="status"
          aria-label="Filter guides by status"
          defaultValue={status ?? ""}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="">All guide statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <Button type="submit" size="sm" className={`h-9 px-4 shadow-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}>
          Filter
        </Button>
        {q || status ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className={`h-9 bg-white ${ADMIN_BUTTON_TACTILE_CLASS}`}
          >
            <Link href="/admin/cms">Reset</Link>
          </Button>
        ) : null}
      </form>

      {/* FAQs Table */}
      <section className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="border-b border-black/[0.05] px-6 py-4">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            FAQ Entries
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {data.faqTotal} total entries
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Question</th>
                <th className="px-5 py-3.5 font-semibold">Category</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {data.faqs.map((f) => (
                <tr key={f.id} className={ADMIN_TABLE_ROW_CLASS}>
                  <td className="max-w-md px-5 py-3.5">
                    <p className="font-medium text-foreground">{f.question}</p>
                    <p className="truncate text-xs text-muted-foreground">{f.answer}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant="outline">{f.category}</Badge>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant={f.isPublished ? "default" : "secondary"}>
                      {f.isPublished ? "Published" : "Hidden"}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <FaqRowActions
                      faq={{
                        id: f.id,
                        question: f.question,
                        answer: f.answer,
                        category: f.category,
                        sortOrder: f.sortOrder,
                        isPublished: f.isPublished,
                      }}
                    />
                  </td>
                </tr>
              ))}
              {data.faqs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-muted-foreground">
                    No FAQs match the current filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          totalCount={data.faqTotal}
          page={data.faqPage}
          pageSize={data.pageSize}
          totalPages={data.faqTotalPages}
          prevHref={
            data.faqPage > 1
              ? buildHref({ q, status, faqPage: data.faqPage - 1, guidePage })
              : null
          }
          nextHref={
            data.faqPage < data.faqTotalPages
              ? buildHref({ q, status, faqPage: data.faqPage + 1, guidePage })
              : null
          }
          itemLabel="FAQs"
        />
      </section>

      {/* Guides Table */}
      <section className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="border-b border-black/[0.05] px-6 py-4">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Travel Guide Articles
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {data.guideTotal} total articles
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Article</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {data.guides.map((g) => (
                <tr key={g.id} className={ADMIN_TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-foreground">{g.title}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      /travel-guide/{g.slug}
                    </p>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant={g.status === "published" ? "default" : "secondary"}>
                      {g.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <GuideRowActions
                      guide={{
                        id: g.id,
                        slug: g.slug,
                        title: g.title,
                        excerpt: g.excerpt,
                        body: g.body,
                        tags: g.tags,
                        status: g.status,
                        coverImage: g.coverImage,
                      }}
                    />
                  </td>
                </tr>
              ))}
              {data.guides.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-10 text-center text-muted-foreground">
                    No travel guides match the current filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <AdminPaginationBar
          totalCount={data.guideTotal}
          page={data.guidePage}
          pageSize={data.pageSize}
          totalPages={data.guideTotalPages}
          prevHref={
            data.guidePage > 1
              ? buildHref({ q, status, faqPage, guidePage: data.guidePage - 1 })
              : null
          }
          nextHref={
            data.guidePage < data.guideTotalPages
              ? buildHref({ q, status, faqPage, guidePage: data.guidePage + 1 })
              : null
          }
          itemLabel="articles"
        />
      </section>
    </div>
  );
}

export default function AdminCmsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AdminPageSkeleton rows={2} />}>
      <CmsAdminContent searchParams={searchParams} />
    </Suspense>
  );
}
