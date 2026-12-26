export interface UploadFileInput {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  folder: "avatars" | "banners" | "posts";
}

export interface UploadedFileResult {
  key: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface StorageService {
  upload(input: UploadFileInput): Promise<UploadedFileResult>;
  delete(key: string): Promise<void>;
}
