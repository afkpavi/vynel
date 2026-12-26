import path from "node:path";
import { env } from "../../config/env.js";
import { LocalStorageService } from "./local-storage.service.js";
import type { StorageService } from "./storage.interface.js";

export const uploadDirectory = path.resolve(process.cwd(), env.UPLOAD_DIR);

export const storageService: StorageService = new LocalStorageService(
  uploadDirectory,
  env.SERVER_URL,
);

export type { StorageService, UploadFileInput, UploadedFileResult } from "./storage.interface.js";
