import "server-only";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { UploadFolder } from "@/lib/constants";
import type { StorageProvider, UploadedImageResult } from "./types";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

type DetectedImageType = {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  ext: ".jpg" | ".png" | ".webp";
};

/**
 * Inspects file magic bytes instead of trusting client filenames or MIME headers.
 */
function detectImageType(buffer: Buffer): DetectedImageType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: "image/jpeg", ext: ".jpg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: "image/png", ext: ".png" };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mimeType: "image/webp", ext: ".webp" };
  }

  return null;
}

/**
 * Zero-cost local disk storage adapter behind StorageProvider.
 * Writes validated images under public/uploads/ with random UUID names.
 * Can be swapped for Cloudflare R2 / S3 without changing callers.
 */
export class LocalDiskStorageProvider implements StorageProvider {
  private readonly baseDir = path.join(process.cwd(), "public", "uploads");

  async saveImage(params: {
    folder: UploadFolder;
    buffer: Buffer;
    declaredMimeType: string;
  }): Promise<UploadedImageResult> {
    if (params.buffer.length === 0) {
      throw new Error("Uploaded file is empty.");
    }
    if (params.buffer.length > MAX_IMAGE_BYTES) {
      throw new Error("Image exceeds the 5 MB limit.");
    }

    const detected = detectImageType(params.buffer);
    if (!detected) {
      throw new Error("Only valid JPEG, PNG, and WebP images are allowed.");
    }

    const filename = `${crypto.randomUUID()}${detected.ext}`;
    const targetDir = path.join(/*turbopackIgnore: true*/ this.baseDir, params.folder);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(/*turbopackIgnore: true*/ targetDir, filename), params.buffer);

    const key = `${params.folder}/${filename}`;
    return {
      url: `/uploads/${key}`,
      key,
      mimeType: detected.mimeType,
      sizeBytes: params.buffer.length,
    };
  }

  async deleteImage(key: string): Promise<void> {
    // Prevent path traversal outside baseDir
    const resolved = path.resolve(this.baseDir, key);
    if (!resolved.startsWith(this.baseDir + path.sep)) {
      throw new Error("Invalid storage key.");
    }
    await fs.rm(resolved, { force: true });
  }
}
