import { API_BASE_URL } from "./auth-client";

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.name = "ApiError";
  }
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  handle: string | null;
  bio: string | null;
  bannerUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const isFormData = init.body instanceof FormData;
  const headers = new Headers(init.headers);

  if (!isFormData && init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    let payload: ApiErrorPayload | null = null;
    try {
      payload = (await res.json()) as ApiErrorPayload;
    } catch {
      // Non-JSON error response
    }

    throw new ApiError(
      res.status,
      payload?.error?.code ?? "REQUEST_FAILED",
      payload?.error?.message ?? `Request failed with status ${res.status}`,
      payload?.error?.details,
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export const meApi = {
  get: () => apiFetch<{ user: UserProfile }>("/api/me"),

  update: (data: { name?: string; handle?: string; bio?: string }) =>
    apiFetch<{ user: UserProfile }>("/api/me", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  checkHandle: (handle: string) =>
    apiFetch<{ available: boolean; reason?: string }>(
      `/api/me/handle-available?handle=${encodeURIComponent(handle)}`,
    ),

  uploadAvatar: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiFetch<{ user: UserProfile }>("/api/me/avatar", {
      method: "POST",
      body: formData,
    });
  },
};
