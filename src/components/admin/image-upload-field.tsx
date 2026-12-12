"use client";

import { Upload } from "lucide-react";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import type { UploadFolder } from "@/lib/constants";

export function ImageUploadField({
  folder,
  name = "imageUrl",
  defaultValue = "",
  label = "Cover image (JPEG, PNG or WebP, max 5 MB)",
}: {
  folder: UploadFolder;
  name?: string;
  defaultValue?: string;
  label?: string;
}) {
  const [url, setUrl] = useState(defaultValue);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);

  // form.reset() doesn't touch React state, so clear the chosen image when the form resets.
  useEffect(() => {
    const form = hiddenRef.current?.form;
    if (!form) return;
    const onReset = () => {
      setUrl(defaultValue);
      setError(null);
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [defaultValue]);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", folder);

      const res = await fetch("/api/admin/uploads", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as { ok?: boolean; url?: string; error?: string };
      if (!res.ok || !json.url) {
        setError(json.error ?? "Upload failed.");
        return;
      }
      setUrl(json.url);
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <input ref={hiddenRef} type="hidden" name={name} value={url} />
      <div className="flex items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-input bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary">
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          {uploading ? "Uploading..." : "Choose image"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              void handleFileChange(e);
              e.target.value = "";
            }}
            className="sr-only"
            disabled={uploading}
          />
        </label>
        {url ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of a just-uploaded file */}
            <img src={url} alt="" className="h-10 w-16 shrink-0 rounded-md border border-input object-cover" />
            <span className="min-w-0 truncate text-xs text-muted-foreground">{url}</span>
            <button
              type="button"
              onClick={() => setUrl("")}
              disabled={uploading}
              className="shrink-0 text-xs font-medium text-destructive hover:underline"
            >
              Remove
            </button>
          </>
        ) : null}
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
