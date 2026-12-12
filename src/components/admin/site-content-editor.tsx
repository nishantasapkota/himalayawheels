"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  ImageOff,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { type ChangeEvent, type ReactNode, useEffect, useId, useMemo, useState, useTransition } from "react";
import { resetSiteContentAction, saveSiteContentAction } from "@/app/admin/actions";
import {
  ADMIN_INPUT_CLASS,
  ADMIN_SURFACE_CLASS,
  ADMIN_TEXTAREA_CLASS,
} from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type {
  Field,
  ImageValue,
  LinkValue,
  ListField,
  ScalarField,
} from "@/lib/site-content/fields";
import {
  SITE_IMAGE_LIBRARY,
  SITE_SECTIONS,
  type SiteContentKey,
} from "@/lib/site-content/sections";
import { cn } from "@/lib/utils";

type Values = Record<string, unknown>;

function emptyScalar(field: ScalarField): unknown {
  switch (field.kind) {
    case "image":
      return { url: "", alt: "" };
    case "link":
      return { label: "", href: "" };
    case "lines":
      return [];
    default:
      return "";
  }
}

/** Drops blank lines (kept while typing) before the value is sent for validation. */
function normalize(fields: Record<string, Field>, values: Values): Values {
  const out: Values = {};
  for (const [key, field] of Object.entries(fields)) {
    const v = values[key];
    if (field.kind === "lines") {
      out[key] = (v as string[]).map((s) => s.trim()).filter(Boolean);
    } else if (field.kind === "list") {
      out[key] = (v as Values[]).map((item) => normalize(field.fields, item));
    } else {
      out[key] = v;
    }
  }
  return out;
}

export function SiteContentEditor({
  sectionKey,
  initialValue,
  customized,
}: {
  sectionKey: SiteContentKey;
  initialValue: Values;
  customized: boolean;
}) {
  const def = SITE_SECTIONS[sectionKey];
  const fields = def.fields as Record<string, Field>;
  const router = useRouter();
  const [values, setValues] = useState<Values>(initialValue);
  const [saved, setSaved] = useState<Values>(initialValue);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(saved), [values, saved]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function setField(key: string, value: unknown) {
    setFeedback(null);
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function save() {
    setFeedback(null);
    const payload = normalize(fields, values);
    startTransition(async () => {
      const res = await saveSiteContentAction(sectionKey, payload);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setValues(payload);
      setSaved(payload);
      setFeedback({ ok: true, text: "Saved. The live site is updated." });
      router.refresh();
    });
  }

  function reset() {
    if (
      !window.confirm(
        `Reset “${def.title}” to the original text and images? Your edits to this section will be lost.`,
      )
    ) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await resetSiteContentAction(sectionKey);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      const defaults = def.defaults as unknown as Values;
      setValues(defaults);
      setSaved(defaults);
      setFeedback({ ok: true, text: "Reset to the original content." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-5 pb-24">
      {def.tokens && def.tokens.length > 0 ? (
        <div className="rounded-xl bg-sky-500/[0.07] px-4 py-3 text-xs leading-relaxed text-sky-950 ring-1 ring-sky-500/15">
          <strong className="font-semibold">Live values:</strong> type{" "}
          {def.tokens.map((t, i) => (
            <span key={t}>
              {i > 0 ? ", " : ""}
              <code className="rounded bg-white/80 px-1 py-0.5 font-mono">{`{${t}}`}</code>
            </span>
          ))}{" "}
          in any text and the site fills in the current figure.
        </div>
      ) : null}

      <div className={cn(ADMIN_SURFACE_CLASS, "space-y-6 p-6")}>
        {Object.entries(fields).map(([key, field]) => (
          <FieldEditor
            key={key}
            field={field}
            value={values[key]}
            onChange={(v) => setField(key, v)}
          />
        ))}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.06] bg-white/90 backdrop-blur-md lg:left-[260px]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-6 py-3">
          <Button
            type="button"
            size="sm"
            onClick={save}
            disabled={!dirty || isPending}
            className="h-9 rounded-xl px-4 active:scale-[0.98] motion-reduce:active:scale-100"
          >
            {isPending ? "Saving…" : "Save changes"}
          </Button>
          {dirty ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setValues(saved);
                setFeedback(null);
              }}
              disabled={isPending}
              className="h-9 rounded-xl"
            >
              Discard
            </Button>
          ) : null}
          {feedback ? (
            <span
              role="status"
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium",
                feedback.ok ? "bg-emerald-500/10 text-emerald-700" : "bg-destructive/10 text-destructive",
              )}
            >
              {feedback.text}
            </span>
          ) : dirty ? (
            <span className="text-xs text-muted-foreground">Unsaved changes</span>
          ) : null}
          <div className="ml-auto flex items-center gap-2">
            {customized ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={reset}
                disabled={isPending}
                className="h-9 gap-1.5 rounded-xl text-xs text-muted-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset to original
              </Button>
            ) : null}
            <a
              href={def.previewHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-foreground ring-1 ring-black/[0.08] hover:bg-black/[0.03]"
            >
              View page
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function FieldHelp({ text }: { text?: string }) {
  return text ? <p className="text-xs text-muted-foreground">{text}</p> : null;
}

function FieldEditor({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  if (field.kind === "list") {
    return <ListEditor field={field} value={value as Values[]} onChange={onChange} />;
  }
  return <ScalarEditor field={field} value={value} onChange={onChange} />;
}

function ScalarEditor({
  field,
  value,
  onChange,
}: {
  field: ScalarField;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const id = useId();

  switch (field.kind) {
    case "text":
      return (
        <div className="space-y-1.5">
          <Label htmlFor={id}>
            {field.label}
            {field.optional ? <span className="font-normal text-muted-foreground"> (optional)</span> : null}
          </Label>
          <input
            id={id}
            value={value as string}
            maxLength={field.max}
            onChange={(e) => onChange(e.target.value)}
            className={`${ADMIN_INPUT_CLASS} w-full`}
          />
          <FieldHelp text={field.help} />
        </div>
      );
    case "textarea":
    case "markdown":
      return (
        <div className="space-y-1.5">
          <Label htmlFor={id}>
            {field.label}
            {field.kind === "textarea" && field.optional ? (
              <span className="font-normal text-muted-foreground"> (optional)</span>
            ) : null}
          </Label>
          <textarea
            id={id}
            value={value as string}
            maxLength={field.max}
            rows={field.rows}
            onChange={(e) => onChange(e.target.value)}
            className={cn(ADMIN_TEXTAREA_CLASS, field.kind === "markdown" && "font-mono text-[13px] leading-6")}
          />
          <FieldHelp text={field.help} />
        </div>
      );
    case "lines":
      return (
        <div className="space-y-1.5">
          <Label htmlFor={id}>{field.label}</Label>
          <textarea
            id={id}
            value={(value as string[]).join("\n")}
            rows={Math.min(Math.max((value as string[]).length + 1, 2), 10)}
            onChange={(e) => onChange(e.target.value.split("\n"))}
            className={ADMIN_TEXTAREA_CLASS}
          />
          <FieldHelp text={field.help ?? `One per line, up to ${field.maxItems}.`} />
        </div>
      );
    case "link": {
      const link = value as LinkValue;
      return (
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-foreground">{field.label}</legend>
          <div className="grid gap-2 sm:grid-cols-[1fr_1.2fr]">
            <input
              aria-label={`${field.label}: text`}
              placeholder="Button text"
              value={link.label}
              maxLength={60}
              onChange={(e) => onChange({ ...link, label: e.target.value })}
              className={`${ADMIN_INPUT_CLASS} w-full`}
            />
            <input
              aria-label={`${field.label}: link`}
              placeholder="/page or https://…"
              value={link.href}
              maxLength={300}
              onChange={(e) => onChange({ ...link, href: e.target.value })}
              className={`${ADMIN_INPUT_CLASS} w-full font-mono text-xs`}
            />
          </div>
          <FieldHelp text={field.help} />
        </fieldset>
      );
    }
    case "image":
      return <ImageEditor label={field.label} value={value as ImageValue} onChange={onChange} />;
  }
}

function ListEditor({
  field,
  value,
  onChange,
}: {
  field: ListField;
  value: Values[];
  onChange: (v: unknown) => void;
}) {
  const move = (from: number, to: number) => {
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };
  const add = () =>
    onChange([
      ...value,
      Object.fromEntries(Object.entries(field.fields).map(([k, f]) => [k, emptyScalar(f)])),
    ]);
  const fixed = field.minItems === field.maxItems;

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-foreground">{field.label}</legend>
      <FieldHelp text={field.help} />
      <ol className="space-y-3">
        {value.map((item, idx) => (
          <li key={idx} className="rounded-xl bg-[#f8f9fb] p-4 ring-1 ring-black/[0.05]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                {field.itemLabel} {idx + 1}
              </span>
              <div className="flex items-center gap-1">
                <IconButton label={`Move ${field.itemLabel} ${idx + 1} up`} disabled={idx === 0} onClick={() => move(idx, idx - 1)}>
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
                <IconButton
                  label={`Move ${field.itemLabel} ${idx + 1} down`}
                  disabled={idx === value.length - 1}
                  onClick={() => move(idx, idx + 1)}
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
                {!fixed ? (
                  <IconButton
                    label={`Remove ${field.itemLabel} ${idx + 1}`}
                    disabled={value.length <= field.minItems}
                    onClick={() => onChange(value.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </IconButton>
                ) : null}
              </div>
            </div>
            <div className="space-y-3">
              {Object.entries(field.fields).map(([key, sub]) => (
                <ScalarEditor
                  key={key}
                  field={sub}
                  value={item[key]}
                  onChange={(v) =>
                    onChange(value.map((it, i) => (i === idx ? { ...it, [key]: v } : it)))
                  }
                />
              ))}
            </div>
          </li>
        ))}
      </ol>
      {!fixed && value.length < field.maxItems ? (
        <Button type="button" size="sm" variant="outline" onClick={add} className="h-8 gap-1 rounded-xl text-xs">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add {field.itemLabel}
        </Button>
      ) : null}
    </fieldset>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
    >
      {children}
    </button>
  );
}

function ImageEditor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: ImageValue;
  onChange: (v: ImageValue) => void;
}) {
  const altId = useId();
  const [open, setOpen] = useState(!value.url);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "content");
      const res = await fetch("/api/admin/uploads", { method: "POST", body: formData });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setError(json.error ?? "Upload failed.");
        return;
      }
      // A new photo needs its own description.
      onChange({ url: json.url, alt: "" });
      setOpen(false);
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-foreground">{label}</legend>
      <div className="flex flex-wrap items-start gap-4">
        <span className="grid h-24 w-40 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#f3f4f6] ring-1 ring-black/[0.06]">
          {value.url ? (
            <img src={value.url} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImageOff className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-[200px] flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className="h-8 rounded-xl text-xs"
            >
              {open ? "Hide library" : "Choose from library"}
            </Button>
            <label
              className={cn(
                "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-input bg-white px-3 text-xs font-medium text-foreground hover:bg-black/[0.03]",
                uploading && "pointer-events-none opacity-60",
              )}
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {uploading ? "Uploading…" : "Upload"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUpload}
                className="sr-only"
                disabled={uploading}
              />
            </label>
          </div>
          <div className="space-y-1">
            <Label htmlFor={altId} className="text-xs">
              Image description (alt text)
            </Label>
            <input
              id={altId}
              value={value.alt}
              maxLength={200}
              placeholder="Describe the photo, or leave empty if decorative"
              onChange={(e) => onChange({ ...value, alt: e.target.value })}
              className={`${ADMIN_INPUT_CLASS} w-full`}
            />
          </div>
        </div>
      </div>
      {open ? (
        <div role="radiogroup" aria-label={`${label} library`} className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {SITE_IMAGE_LIBRARY.map((img) => {
            const selected = img.url === value.url;
            return (
              <button
                key={img.url}
                type="button"
                role="radio"
                aria-checked={selected}
                title={img.alt || img.url}
                onClick={() => {
                  onChange({ url: img.url, alt: img.alt });
                  setOpen(false);
                }}
                className={cn(
                  "relative aspect-[4/3] overflow-hidden rounded-lg bg-[#f3f4f6] ring-1 transition-shadow",
                  selected ? "ring-2 ring-primary" : "ring-black/[0.08] hover:ring-black/25",
                )}
              >
                <img src={img.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                {selected ? (
                  <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
      <p className="text-xs text-muted-foreground">JPEG, PNG or WebP up to 5 MB.</p>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
