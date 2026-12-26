import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type {
  StorageService,
  UploadFileInput,
  UploadedFileResult,
} from "./storage.interface.js";

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

export class LocalStorageService implements StorageService {
  private readonly baseDir: string;
  private readonly publicBaseUrl: string;

  constructor(baseDir: string, publicBaseUrl: string) {
    this.baseDir = path.resolve(baseDir);
    this.publicBaseUrl = publicBaseUrl.replace(/\/+$/, "");
  }

  async upload(input: UploadFileInput): Promise<UploadedFileResult> {
    const ext =
      MIME_TO_EXT[input.mimeType] ??
      (path.extname(input.originalName).toLowerCase() || ".bin");
    const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    const key = `${input.folder}/${filename}`;
    const fullPath = path.join(this.baseDir, input.folder, filename);

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, input.buffer);

    return {
      key,
      url: `${this.publicBaseUrl}/uploads/${key}`,
      mimeType: input.mimeType,
      size: input.buffer.byteLength,
    };
  }

  async delete(key: string): Promise<void> {
    const normalized = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, "");
    const fullPath = path.join(this.baseDir, normalized);

    if (!fullPath.startsWith(this.baseDir)) {
      throw new Error("Invalid storage key");
    }

    await fs.rm(fullPath, { force: true });
  }
}
