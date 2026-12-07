import "server-only";
import { LocalDiskStorageProvider } from "./local";
import type { StorageProvider } from "./types";

let cachedStorage: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (!cachedStorage) {
    cachedStorage = new LocalDiskStorageProvider();
  }
  return cachedStorage;
}

export type { StorageProvider, UploadedImageResult } from "./types";
