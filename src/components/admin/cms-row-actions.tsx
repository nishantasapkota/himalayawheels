"use client";

import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { upsertFaqAction, upsertGuideAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isGuideCoverPhoto } from "@/lib/catalog-images";
import type { GuidePostStatus } from "@/lib/constants";

export type AdminFaqItem = {
  id: string;
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
  isPublished: boolean;
};

export type AdminGuideItem = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  tags: string[];
  status: GuidePostStatus;
  coverImage: { url: string; alt: string } | null;
};

export function FaqRowActions({ faq }: { faq: AdminFaqItem }) {
  const [mode, setMode] = useState<"closed" | "view" | "edit">("closed");

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setMode("view")}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          View
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setMode("edit")}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </Button>
      </div>

      <AdminDrawer
        open={mode === "view"}
        onClose={() => setMode("closed")}
        title={faq.question}
        subtitle={`Category: ${faq.category} · Sort ${faq.sortOrder}`}
      >
        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-2">
            <Badge variant="outline">{faq.category}</Badge>
            <Badge variant={faq.isPublished ? "default" : "secondary"}>
              {faq.isPublished ? "Published" : "Hidden"}
            </Badge>
          </div>
          <p className="whitespace-pre-line leading-relaxed text-foreground/90">{faq.answer}</p>
          <Button type="button" size="sm" onClick={() => setMode("edit")}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Edit FAQ
          </Button>
        </div>
      </AdminDrawer>

      <AdminDrawer
        open={mode === "edit"}
        onClose={() => setMode("closed")}
        title="Edit FAQ Entry"
        subtitle={faq.category}
      >
        <AdminActionForm
          action={upsertFaqAction}
          submitLabel="Save changes"
          successMessage="FAQ updated."
        >
          <input type="hidden" name="id" value={faq.id} />
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor={`ef-q-${faq.id}`}>Question</Label>
              <Input id={`ef-q-${faq.id}`} name="question" required defaultValue={faq.question} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ef-a-${faq.id}`}>Answer</Label>
              <textarea
                id={`ef-a-${faq.id}`}
                name="answer"
                rows={5}
                required
                defaultValue={faq.answer}
                className="w-full rounded-lg border border-input bg-card p-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor={`ef-cat-${faq.id}`}>Category</Label>
                <Input id={`ef-cat-${faq.id}`} name="category" defaultValue={faq.category} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`ef-sort-${faq.id}`}>Sort order</Label>
                <Input
                  id={`ef-sort-${faq.id}`}
                  name="sortOrder"
                  type="number"
                  defaultValue={faq.sortOrder}
                  className="tabular-nums"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="isPublished"
                defaultChecked={faq.isPublished}
                className="h-4 w-4 accent-primary"
              />
              Published
            </label>
          </div>
        </AdminActionForm>
      </AdminDrawer>
    </>
  );
}

export function GuideRowActions({ guide }: { guide: AdminGuideItem }) {
  const cover = guide.coverImage && isGuideCoverPhoto(guide.coverImage.url) ? guide.coverImage : null;
  const [mode, setMode] = useState<"closed" | "view" | "edit">("closed");

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setMode("view")}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          View
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setMode("edit")}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </Button>
      </div>

      <AdminDrawer
        open={mode === "view"}
        onClose={() => setMode("closed")}
        title={guide.title}
        subtitle={`/travel-guide/${guide.slug}`}
      >
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={guide.status === "published" ? "default" : "secondary"}>
              {guide.status}
            </Badge>
            {guide.tags.map((t) => (
              <Badge key={t} variant="outline" className="text-xs font-normal">
                {t}
              </Badge>
            ))}
          </div>
          <p className="text-sm font-medium text-foreground">{guide.excerpt}</p>
          <pre className="whitespace-pre-wrap rounded-xl border border-border bg-secondary/25 p-4 font-sans text-xs leading-relaxed text-foreground/90">
            {guide.body}
          </pre>
          <Button type="button" size="sm" onClick={() => setMode("edit")}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Edit article
          </Button>
        </div>
      </AdminDrawer>

      <AdminDrawer
        open={mode === "edit"}
        onClose={() => setMode("closed")}
        title={`Edit ${guide.title}`}
        subtitle={`/travel-guide/${guide.slug}`}
      >
        <AdminActionForm
          action={upsertGuideAction}
          submitLabel="Save changes"
          successMessage="Guide article updated."
        >
          <input type="hidden" name="id" value={guide.id} />
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`eg-title-${guide.id}`}>Title</Label>
                <Input id={`eg-title-${guide.id}`} name="title" required defaultValue={guide.title} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`eg-slug-${guide.id}`}>Slug</Label>
                <Input id={`eg-slug-${guide.id}`} name="slug" required defaultValue={guide.slug} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`eg-excerpt-${guide.id}`}>Excerpt</Label>
              <Input
                id={`eg-excerpt-${guide.id}`}
                name="excerpt"
                required
                defaultValue={guide.excerpt}
              />
            </div>
            <ImageUploadField
              folder="guides"
              name="coverImageUrl"
              defaultValue={cover?.url ?? ""}
            />
            <div className="space-y-1.5">
              <Label htmlFor={`eg-cover-alt-${guide.id}`}>Cover image description (alt text)</Label>
              <Input
                id={`eg-cover-alt-${guide.id}`}
                name="coverImageAlt"
                maxLength={200}
                placeholder="Defaults to the post title"
                defaultValue={cover?.alt ?? ""}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`eg-body-${guide.id}`}>Body (Markdown)</Label>
              <textarea
                id={`eg-body-${guide.id}`}
                name="body"
                rows={8}
                required
                defaultValue={guide.body}
                className="w-full rounded-lg border border-input bg-card p-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor={`eg-tags-${guide.id}`}>Tags (comma-separated)</Label>
                <Input
                  id={`eg-tags-${guide.id}`}
                  name="tagsText"
                  defaultValue={guide.tags.join(", ")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`eg-status-${guide.id}`}>Status</Label>
                <select
                  id={`eg-status-${guide.id}`}
                  name="status"
                  defaultValue={guide.status}
                  className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>
          </div>
        </AdminActionForm>
      </AdminDrawer>
    </>
  );
}
