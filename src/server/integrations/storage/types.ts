import type { UploadFolder } from "@/lib/constants";

export type UploadedImageResult = {
  url: string;
  key: string;
  mimeType: string;
  sizeBytes: number;
};

export interface StorageProvider {
  saveImage(params: {
    folder: UploadFolder;
    buffer: Buffer;
    declaredMimeType: string;
  }): Promise<UploadedImageResult>;
  deleteImage(key: string): Promise<void>;
}
